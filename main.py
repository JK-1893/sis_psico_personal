import json
import os
from datetime import date, datetime, timedelta
from typing import List, Optional
from zoneinfo import ZoneInfo

from fastapi import FastAPI, Depends, HTTPException, Query, status
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from database import engine, Base, get_db, SessionLocal
import models.models as models
import schemas.schemas as schemas
import auth
import scoring

# Crear tablas en caso de que no existan
Base.metadata.create_all(bind=engine)

ZONA = ZoneInfo(os.getenv("ZONA_HORARIA", "America/Mexico_City"))
HORAS_CITA = [9, 10, 11, 12, 13, 16, 17]  # horarios de atención, lunes a viernes
CUPO_POR_HORARIO = int(os.getenv("CUPO_POR_HORARIO", "1"))  # citas al mismo tiempo (psicólogos disponibles)


def ahora() -> datetime:
    """Hora local de la escuela, sin zona (así se guardan las citas)."""
    return datetime.now(ZONA).replace(tzinfo=None)


# ---------- Arranque: columnas nuevas y cuenta del administrador ----------

def actualizar_tablas():
    """Si la base ya existía de una versión anterior, le agrega las columnas nuevas."""
    nuevas = {
        "usuarios": {"email": "VARCHAR(150)", "telefono": "VARCHAR(30)",
                     "tutor_id": "INTEGER", "fecha_registro": "DATETIME"},
        "resultados_encuesta": {"detalle": "TEXT"},
        "citas": {"motivo": "TEXT"},
    }
    insp = inspect(engine)
    with engine.begin() as conn:
        for tabla, columnas in nuevas.items():
            existentes = {c["name"] for c in insp.get_columns(tabla)}
            for col, tipo in columnas.items():
                if col not in existentes:
                    conn.execute(text(f"ALTER TABLE {tabla} ADD COLUMN {col} {tipo}"))
        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_usuarios_email ON usuarios (email)"))


def crear_cuenta_admin():
    """Crea la cuenta del administrador la primera vez (datos de docker-compose.yml)."""
    email = os.getenv("ADMIN_EMAIL", "psicologia@tecnm.mx").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "Psico#2026")
    with SessionLocal() as db:
        usuario = db.query(models.Usuario).filter(models.Usuario.email == email).first()
        hay_admin = db.query(models.Usuario).filter(models.Usuario.rol == "ADMIN").first()
        if usuario is None:
            db.add(models.Usuario(
                no_control=f"PERSONAL-{email}", email=email,
                password_hash=auth.get_password_hash(password),
                nombre="Departamento de Psicología", rol="ADMIN",
            ))
        elif hay_admin is None:
            usuario.rol = "ADMIN"  # la cuenta de una versión anterior pasa a ser administrador
        db.commit()


actualizar_tablas()
crear_cuenta_admin()

# La página llama a la API como /api/...; nginx (Docker) o Vite (desarrollo) le quitan el /api
app = FastAPI(title="Sistema Psicológico Personal", version="2.0.0")


# ---------- Funciones de apoyo ----------

def token_para(usuario: models.Usuario) -> dict:
    token = auth.create_access_token(data={"sub": str(usuario.id), "rol": usuario.rol})
    return {"access_token": token, "token_type": "bearer", "usuario": usuario}


def resultado_a_dict(r: models.ResultadoEncuesta) -> dict:
    detalle = {}
    if r.detalle:
        try:
            detalle = json.loads(r.detalle)
        except ValueError:
            detalle = {}
    return {
        "id": r.id,
        "puntaje_total": r.puntaje_total,
        "puntaje_maximo": detalle.get("puntaje_maximo", 81),
        "nivel_riesgo": r.nivel_riesgo_detectado,
        "requiere_cita_obligatoria": bool(r.requiere_cita_obligatoria),
        "pide_apoyo": detalle.get("pide_apoyo", False),
        "alertas": detalle.get("alertas", []),
        "bloques": detalle.get("bloques", []),
        "fecha_evaluacion": r.fecha_evaluacion,
    }


def ultimo_resultado(db: Session, usuario_id: int) -> Optional[models.ResultadoEncuesta]:
    return (db.query(models.ResultadoEncuesta)
            .filter(models.ResultadoEncuesta.usuario_id == usuario_id)
            .order_by(models.ResultadoEncuesta.id.desc()).first())


def cita_a_dict(c: models.Cita, nombres: dict, nivel: Optional[str] = None) -> dict:
    est = c.estudiante
    return {
        "id": c.id, "fecha_hora": c.fecha_hora, "estado": c.estado, "origen_cita": c.origen_cita,
        "motivo": c.motivo, "notas_confirmacion": c.notas_confirmacion,
        "estudiante_id": c.estudiante_id,
        "estudiante_nombre": est.nombre if est else None,
        "estudiante_no_control": est.no_control if est else None,
        "estudiante_carrera": est.carrera if est else None,
        "estudiante_telefono": est.telefono if est else None,
        "orientador_id": c.orientador_id,
        "orientador_nombre": nombres.get(c.orientador_id),
        "nivel_riesgo": nivel,
    }


def nombres_personal(db: Session) -> dict:
    filas = db.query(models.Usuario.id, models.Usuario.nombre).filter(
        models.Usuario.rol.in_(auth.ROLES_PERSONAL)).all()
    return {i: n for i, n in filas}


def validar_horario(db: Session, fecha_hora: datetime, excluir_cita: Optional[int] = None):
    fecha_hora = fecha_hora.replace(tzinfo=None, minute=0, second=0, microsecond=0)
    if fecha_hora <= ahora():
        raise HTTPException(status_code=400, detail="Elige una fecha y hora futuras")
    if fecha_hora.weekday() >= 5 or fecha_hora.hour not in HORAS_CITA:
        raise HTTPException(status_code=400, detail="Ese horario no es de atención")
    q = db.query(models.Cita).filter(models.Cita.fecha_hora == fecha_hora,
                                     models.Cita.estado.in_(["PENDIENTE", "ATENDIDA"]))
    if excluir_cita:
        q = q.filter(models.Cita.id != excluir_cita)
    if q.count() >= CUPO_POR_HORARIO:
        raise HTTPException(status_code=400, detail="Ese horario ya está ocupado, elige otro")
    return fecha_hora


def resumen_alumnos(db: Session, solo_id: Optional[int] = None) -> List[dict]:
    """Alumnos con su último resultado, tutor y próxima cita."""
    q = db.query(models.Usuario).filter(models.Usuario.rol == "ESTUDIANTE")
    if solo_id is not None:
        q = q.filter(models.Usuario.id == solo_id)
    alumnos = q.order_by(models.Usuario.nombre).all()
    if not alumnos:
        return []
    ids = [a.id for a in alumnos]

    ultimos = {}
    for r in (db.query(models.ResultadoEncuesta)
              .filter(models.ResultadoEncuesta.usuario_id.in_(ids))
              .order_by(models.ResultadoEncuesta.id).all()):
        ultimos[r.usuario_id] = r  # queda el más reciente

    proximas = {}
    for c in (db.query(models.Cita)
              .filter(models.Cita.estudiante_id.in_(ids), models.Cita.estado == "PENDIENTE",
                      models.Cita.fecha_hora >= ahora())
              .order_by(models.Cita.fecha_hora.desc()).all()):
        proximas[c.estudiante_id] = c.fecha_hora  # queda la más cercana

    nombres = nombres_personal(db)
    salida = []
    for a in alumnos:
        r = ultimos.get(a.id)
        d = resultado_a_dict(r) if r else None
        salida.append({
            "id": a.id, "nombre": a.nombre, "no_control": a.no_control, "email": a.email,
            "telefono": a.telefono, "carrera": a.carrera, "semestre": a.semestre,
            "tutor_id": a.tutor_id, "tutor_nombre": nombres.get(a.tutor_id),
            "nivel_riesgo": d["nivel_riesgo"] if d else None,
            "puntaje_total": d["puntaje_total"] if d else None,
            "pide_apoyo": d["pide_apoyo"] if d else False,
            "alertas": d["alertas"] if d else [],
            "fecha_evaluacion": d["fecha_evaluacion"] if d else None,
            "cita_pendiente": proximas.get(a.id),
        })
    return salida


def obtener_alumno(db: Session, alumno_id: int) -> models.Usuario:
    alumno = db.query(models.Usuario).filter(models.Usuario.id == alumno_id,
                                             models.Usuario.rol == "ESTUDIANTE").first()
    if not alumno:
        raise HTTPException(status_code=404, detail="Alumno no encontrado")
    return alumno


# =====================================================================
#  CUENTAS
# =====================================================================

# Registro de alumnos (las cuentas del personal las crea el administrador)
@app.post("/usuarios/registro", response_model=schemas.Token, status_code=status.HTTP_201_CREATED)
def registrar_usuario(datos: schemas.RegistroAlumno, db: Session = Depends(get_db)):
    if db.query(models.Usuario).filter(models.Usuario.no_control == datos.no_control.strip()).first():
        raise HTTPException(status_code=400, detail="El número de control/matrícula ya está registrado")
    if db.query(models.Usuario).filter(models.Usuario.email == datos.email).first():
        raise HTTPException(status_code=400, detail="Ese correo ya está registrado")

    nuevo = models.Usuario(
        no_control=datos.no_control.strip(), email=datos.email, telefono=datos.telefono.strip(),
        password_hash=auth.get_password_hash(datos.password), nombre=datos.nombre.strip(),
        rol="ESTUDIANTE", carrera=datos.carrera, semestre=datos.semestre, fecha_registro=ahora(),
    )
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return token_para(nuevo)  # queda con la sesión iniciada


@app.post("/auth/login", response_model=schemas.Token)
def login(credenciales: schemas.LoginRequest, db: Session = Depends(get_db)):
    usuario = db.query(models.Usuario).filter(
        models.Usuario.email == credenciales.email.strip().lower()).first()
    if not usuario or not auth.verify_password(credenciales.password, usuario.password_hash):
        raise HTTPException(status_code=400, detail="Correo o contraseña incorrectos")
    return token_para(usuario)


@app.get("/usuarios/me", response_model=schemas.UsuarioRespuesta)
def mis_datos(usuario: models.Usuario = Depends(auth.usuario_actual)):
    return usuario


@app.put("/usuarios/me", response_model=schemas.UsuarioRespuesta)
def actualizar_mis_datos(datos: schemas.ActualizarPerfil,
                         usuario: models.Usuario = Depends(auth.usuario_actual),
                         db: Session = Depends(get_db)):
    if datos.telefono is not None:
        usuario.telefono = datos.telefono.strip()
    if datos.semestre is not None and usuario.rol == "ESTUDIANTE":
        usuario.semestre = datos.semestre
    db.commit()
    db.refresh(usuario)
    return usuario


# =====================================================================
#  EVALUACIÓN (alumno)
# =====================================================================

@app.post("/encuesta/responder", response_model=schemas.Resultado, status_code=status.HTTP_201_CREATED)
def responder_encuesta(envio: schemas.EnvioEncuestaCreate,
                       usuario: models.Usuario = Depends(auth.usuario_actual),
                       db: Session = Depends(get_db)):
    if usuario.rol != "ESTUDIANTE":
        raise HTTPException(status_code=403, detail="Solo los alumnos contestan la evaluación")
    valores = {r.pregunta_id: r.respuesta for r in envio.respuestas}
    if len(valores) != 28:
        raise HTTPException(status_code=400, detail="Faltan respuestas")

    for r in envio.respuestas:
        db.add(models.RespuestaUsuario(usuario_id=usuario.id, pregunta_id=r.pregunta_id,
                                       respuesta=str(r.respuesta), tiempo_segundos=r.tiempo_segundos))

    calc = scoring.calcular(valores)
    resultado = models.ResultadoEncuesta(
        usuario_id=usuario.id,
        puntaje_total=calc["puntaje_total"],
        nivel_riesgo_detectado=calc["nivel_riesgo"],
        requiere_cita_obligatoria=calc["requiere_cita_obligatoria"],
        fecha_evaluacion=ahora(),  # hora local (SQLite guardaría la hora UTC)
        detalle=json.dumps({k: calc[k] for k in ("puntaje_maximo", "pide_apoyo", "alertas", "bloques")},
                           ensure_ascii=False),
    )
    db.add(resultado)
    db.commit()
    db.refresh(resultado)
    return resultado_a_dict(resultado)


@app.get("/encuesta/mi-resultado", response_model=Optional[schemas.Resultado])
def mi_resultado(usuario: models.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    r = ultimo_resultado(db, usuario.id)
    return resultado_a_dict(r) if r else None


@app.get("/encuesta/mi-historial", response_model=List[schemas.Resultado])
def mi_historial(usuario: models.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    filas = (db.query(models.ResultadoEncuesta)
             .filter(models.ResultadoEncuesta.usuario_id == usuario.id)
             .order_by(models.ResultadoEncuesta.id.desc()).all())
    return [resultado_a_dict(r) for r in filas]


# =====================================================================
#  CITAS (alumno)
# =====================================================================

@app.get("/citas/horarios", response_model=List[str])
def horarios_disponibles(fecha: date, _: models.Usuario = Depends(auth.usuario_actual),
                         db: Session = Depends(get_db)):
    """Horas libres de un día, por ejemplo ["09:00", "10:00"]."""
    if fecha.weekday() >= 5:
        return []
    inicio = datetime(fecha.year, fecha.month, fecha.day)
    ocupadas = {}
    for (fh,) in db.query(models.Cita.fecha_hora).filter(
            models.Cita.fecha_hora >= inicio, models.Cita.fecha_hora < inicio + timedelta(days=1),
            models.Cita.estado.in_(["PENDIENTE", "ATENDIDA"])).all():
        ocupadas[fh.hour] = ocupadas.get(fh.hour, 0) + 1
    limite = ahora()
    return [f"{h:02d}:00" for h in HORAS_CITA
            if ocupadas.get(h, 0) < CUPO_POR_HORARIO and inicio.replace(hour=h) > limite]


@app.post("/citas", response_model=schemas.CitaRespuesta, status_code=status.HTTP_201_CREATED)
def agendar_cita(datos: schemas.CitaAlumnoCreate,
                 usuario: models.Usuario = Depends(auth.usuario_actual),
                 db: Session = Depends(get_db)):
    if usuario.rol != "ESTUDIANTE":
        raise HTTPException(status_code=403, detail="Usa el expediente del alumno para agendarle una cita")
    pendiente = db.query(models.Cita).filter(models.Cita.estudiante_id == usuario.id,
                                             models.Cita.estado == "PENDIENTE",
                                             models.Cita.fecha_hora >= ahora()).first()
    if pendiente:
        raise HTTPException(status_code=400, detail="Ya tienes una cita pendiente. Cancélala si quieres cambiarla.")
    fecha_hora = validar_horario(db, datos.fecha_hora)

    r = ultimo_resultado(db, usuario.id)
    cita = models.Cita(
        estudiante_id=usuario.id, orientador_id=usuario.tutor_id, fecha_hora=fecha_hora,
        origen_cita="RIGUROSA_RIESGO" if r and r.requiere_cita_obligatoria else "OPCIONAL_BURBUJA",
        estado="PENDIENTE", motivo=(datos.motivo or "").strip() or None,
    )
    db.add(cita)
    db.commit()
    db.refresh(cita)
    return cita_a_dict(cita, nombres_personal(db))


@app.get("/citas/mias", response_model=List[schemas.CitaRespuesta])
def mis_citas(usuario: models.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    citas = (db.query(models.Cita).filter(models.Cita.estudiante_id == usuario.id)
             .order_by(models.Cita.fecha_hora.desc()).all())
    nombres = nombres_personal(db)
    return [cita_a_dict(c, nombres) for c in citas]


@app.patch("/citas/{cita_id}/cancelar", response_model=schemas.CitaRespuesta)
def cancelar_mi_cita(cita_id: int, usuario: models.Usuario = Depends(auth.usuario_actual),
                     db: Session = Depends(get_db)):
    cita = db.query(models.Cita).filter(models.Cita.id == cita_id,
                                        models.Cita.estudiante_id == usuario.id).first()
    if not cita:
        raise HTTPException(status_code=404, detail="Cita no encontrada")
    if cita.estado != "PENDIENTE":
        raise HTTPException(status_code=400, detail="Solo se pueden cancelar citas pendientes")
    cita.estado = "CANCELADA"
    db.commit()
    db.refresh(cita)
    return cita_a_dict(cita, nombres_personal(db))


# =====================================================================
#  PANEL (psicólogo / tutor / administrador)
# =====================================================================

@app.get("/panel/expedientes", response_model=List[schemas.ExpedienteResumen])
def listar_expedientes(_: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    return resumen_alumnos(db)


@app.get("/panel/resumen", response_model=schemas.Resumen)
def resumen_panel(_: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    alumnos = resumen_alumnos(db)
    por_nivel = {"BAJO": 0, "MEDIO": 0, "CRITICO": 0}
    carreras = {}
    for a in alumnos:
        c = carreras.setdefault(a["carrera"] or "Sin carrera",
                                {"carrera": a["carrera"] or "Sin carrera", "alumnos": 0, "evaluados": 0,
                                 "BAJO": 0, "MEDIO": 0, "CRITICO": 0})
        c["alumnos"] += 1
        if a["nivel_riesgo"]:
            por_nivel[a["nivel_riesgo"]] += 1
            c["evaluados"] += 1
            c[a["nivel_riesgo"]] += 1

    # Alumnos en riesgo alto (o con alertas) que no tienen una cita pendiente
    alertas = [a for a in alumnos
               if (a["nivel_riesgo"] == "CRITICO" or a["alertas"]) and not a["cita_pendiente"]]

    hoy = ahora().replace(hour=0, minute=0, second=0, microsecond=0)
    citas_hoy = db.query(models.Cita).filter(models.Cita.fecha_hora >= hoy,
                                             models.Cita.fecha_hora < hoy + timedelta(days=1),
                                             models.Cita.estado != "CANCELADA").count()
    pendientes = db.query(models.Cita).filter(models.Cita.estado == "PENDIENTE",
                                              models.Cita.fecha_hora >= ahora()).count()
    return {
        "total_alumnos": len(alumnos),
        "evaluados": sum(por_nivel.values()),
        "por_nivel": por_nivel,
        "citas_hoy": citas_hoy,
        "citas_pendientes": pendientes,
        "alertas_sin_atender": alertas,
        "por_carrera": sorted(carreras.values(), key=lambda c: -c["CRITICO"]),
    }


@app.get("/panel/alumno/{alumno_id}", response_model=schemas.ExpedienteCompleto)
def expediente_alumno(alumno_id: int, _: models.Usuario = Depends(auth.solo_personal),
                      db: Session = Depends(get_db)):
    obtener_alumno(db, alumno_id)
    resultados = (db.query(models.ResultadoEncuesta)
                  .filter(models.ResultadoEncuesta.usuario_id == alumno_id)
                  .order_by(models.ResultadoEncuesta.id.desc()).all())

    # Respuestas de la evaluación más reciente (las últimas 28 guardadas)
    ultimas = (db.query(models.RespuestaUsuario)
               .filter(models.RespuestaUsuario.usuario_id == alumno_id)
               .order_by(models.RespuestaUsuario.id.desc()).limit(28).all())
    respuestas = []
    for r in sorted(ultimas, key=lambda x: x.pregunta_id):
        try:
            valor = int(r.respuesta)
        except ValueError:
            continue
        respuestas.append({"pregunta_id": r.pregunta_id, "respuesta": valor,
                           "tiempo_segundos": r.tiempo_segundos})

    nombres = nombres_personal(db)
    citas = (db.query(models.Cita).filter(models.Cita.estudiante_id == alumno_id)
             .order_by(models.Cita.fecha_hora.desc()).all())
    notas = (db.query(models.NotaEvolucion).filter(models.NotaEvolucion.estudiante_id == alumno_id)
             .order_by(models.NotaEvolucion.id.desc()).all())
    return {
        "alumno": resumen_alumnos(db, alumno_id)[0],
        "resultados": [resultado_a_dict(r) for r in resultados],
        "ultimas_respuestas": respuestas,
        "citas": [cita_a_dict(c, nombres) for c in citas],
        "notas": [{"id": n.id, "nota_clinica": n.nota_clinica, "nivel_riesgo_actual": n.nivel_riesgo_actual,
                   "fecha_registro": n.fecha_registro, "orientador_nombre": nombres.get(n.orientador_id)}
                  for n in notas],
    }


@app.post("/panel/alumno/{alumno_id}/notas", response_model=schemas.NotaRespuesta,
          status_code=status.HTTP_201_CREATED)
def crear_nota(alumno_id: int, nota: schemas.NotaCreate,
               personal: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    obtener_alumno(db, alumno_id)
    nueva = models.NotaEvolucion(estudiante_id=alumno_id, orientador_id=personal.id,
                                 nota_clinica=nota.nota_clinica.strip(),
                                 nivel_riesgo_actual=nota.nivel_riesgo_actual, fecha_registro=ahora())
    db.add(nueva)
    db.commit()
    db.refresh(nueva)
    return {"id": nueva.id, "nota_clinica": nueva.nota_clinica, "nivel_riesgo_actual": nueva.nivel_riesgo_actual,
            "fecha_registro": nueva.fecha_registro, "orientador_nombre": personal.nombre}


@app.put("/panel/alumno/{alumno_id}/tutor", response_model=schemas.ExpedienteResumen)
def asignar_tutor(alumno_id: int, datos: schemas.AsignarTutor,
                  _: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    alumno = obtener_alumno(db, alumno_id)
    if datos.tutor_id is not None:
        tutor = db.query(models.Usuario).filter(models.Usuario.id == datos.tutor_id,
                                                models.Usuario.rol.in_(auth.ROLES_PERSONAL)).first()
        if not tutor:
            raise HTTPException(status_code=404, detail="Tutor no encontrado")
    alumno.tutor_id = datos.tutor_id
    db.commit()
    return resumen_alumnos(db, alumno_id)[0]


@app.post("/panel/alumno/{alumno_id}/citas", response_model=schemas.CitaRespuesta,
          status_code=status.HTTP_201_CREATED)
def agendar_cita_a_alumno(alumno_id: int, datos: schemas.CitaAlumnoCreate,
                          personal: models.Usuario = Depends(auth.solo_personal),
                          db: Session = Depends(get_db)):
    alumno = obtener_alumno(db, alumno_id)
    fecha_hora = validar_horario(db, datos.fecha_hora)
    cita = models.Cita(estudiante_id=alumno.id, orientador_id=alumno.tutor_id or personal.id,
                       fecha_hora=fecha_hora, origen_cita="ASIGNADA_PERSONAL", estado="PENDIENTE",
                       motivo=(datos.motivo or "").strip() or None)
    db.add(cita)
    db.commit()
    db.refresh(cita)
    return cita_a_dict(cita, nombres_personal(db))


@app.get("/panel/citas", response_model=List[schemas.CitaRespuesta])
def agenda(desde: Optional[date] = None, hasta: Optional[date] = None, estado: Optional[str] = None,
           _: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    q = db.query(models.Cita)
    if desde:
        q = q.filter(models.Cita.fecha_hora >= datetime(desde.year, desde.month, desde.day))
    if hasta:
        q = q.filter(models.Cita.fecha_hora < datetime(hasta.year, hasta.month, hasta.day) + timedelta(days=1))
    if estado:
        q = q.filter(models.Cita.estado == estado)
    citas = q.order_by(models.Cita.fecha_hora).all()
    niveles = {a["id"]: a["nivel_riesgo"] for a in resumen_alumnos(db)}
    nombres = nombres_personal(db)
    return [cita_a_dict(c, nombres, niveles.get(c.estudiante_id)) for c in citas]


@app.patch("/panel/citas/{cita_id}", response_model=schemas.CitaRespuesta)
def actualizar_cita(cita_id: int, datos: schemas.ActualizarCita,
                    _: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    cita = db.query(models.Cita).filter(models.Cita.id == cita_id).first()
    if not cita:
        raise HTTPException(status_code=404, detail="Cita no encontrada")
    if datos.estado is not None:
        cita.estado = datos.estado
    if datos.orientador_id is not None:
        cita.orientador_id = datos.orientador_id
    if datos.notas_confirmacion is not None:
        cita.notas_confirmacion = datos.notas_confirmacion.strip() or None
    db.commit()
    db.refresh(cita)
    return cita_a_dict(cita, nombres_personal(db))


# ---------- Personal (tutores, psicólogos y administradores) ----------

@app.get("/panel/personal", response_model=List[schemas.PersonalRespuesta])
def listar_personal(_: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    personal = (db.query(models.Usuario).filter(models.Usuario.rol.in_(auth.ROLES_PERSONAL))
                .order_by(models.Usuario.nombre).all())
    conteo = {}
    for (tid,) in db.query(models.Usuario.tutor_id).filter(models.Usuario.tutor_id.isnot(None)).all():
        conteo[tid] = conteo.get(tid, 0) + 1
    return [{"id": p.id, "nombre": p.nombre, "email": p.email, "rol": p.rol,
             "alumnos_asignados": conteo.get(p.id, 0)} for p in personal]


@app.post("/panel/personal", response_model=schemas.PersonalRespuesta, status_code=status.HTTP_201_CREATED)
def crear_personal(datos: schemas.CrearPersonal, _: models.Usuario = Depends(auth.solo_admin),
                   db: Session = Depends(get_db)):
    if db.query(models.Usuario).filter(models.Usuario.email == datos.email).first():
        raise HTTPException(status_code=400, detail="Ese correo ya está registrado")
    nuevo = models.Usuario(no_control=f"PERSONAL-{datos.email}", email=datos.email,
                           password_hash=auth.get_password_hash(datos.password),
                           nombre=datos.nombre.strip(), rol=datos.rol)
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return {"id": nuevo.id, "nombre": nuevo.nombre, "email": nuevo.email, "rol": nuevo.rol}


@app.delete("/panel/personal/{personal_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_personal(personal_id: int, admin: models.Usuario = Depends(auth.solo_admin),
                      db: Session = Depends(get_db)):
    if personal_id == admin.id:
        raise HTTPException(status_code=400, detail="No puedes eliminar tu propia cuenta")
    p = db.query(models.Usuario).filter(models.Usuario.id == personal_id,
                                        models.Usuario.rol.in_(auth.ROLES_PERSONAL)).first()
    if not p:
        raise HTTPException(status_code=404, detail="Cuenta no encontrada")
    # Sus alumnos quedan sin tutor asignado
    db.query(models.Usuario).filter(models.Usuario.tutor_id == p.id).update({"tutor_id": None})
    db.delete(p)
    db.commit()
