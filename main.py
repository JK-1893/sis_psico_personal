import os
from typing import List

from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy import inspect, text, func
from sqlalchemy.orm import Session

from database import engine, Base, get_db, SessionLocal
import models.models as models
import schemas.schemas as schemas
import auth

# Crear tablas en caso de que no existan
Base.metadata.create_all(bind=engine)


# Si la base ya existía de antes, le agrega las columnas nuevas (correo y teléfono)
def actualizar_tablas():
    columnas = {c["name"] for c in inspect(engine).get_columns("usuarios")}
    with engine.begin() as conn:
        if "email" not in columnas:
            conn.execute(text("ALTER TABLE usuarios ADD COLUMN email VARCHAR(150)"))
            conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_usuarios_email ON usuarios (email)"))
        if "telefono" not in columnas:
            conn.execute(text("ALTER TABLE usuarios ADD COLUMN telefono VARCHAR(30)"))


# Crea la cuenta del personal (psicólogo) la primera vez, con los datos de docker-compose.yml
def crear_cuenta_personal():
    email = os.getenv("PERSONAL_EMAIL", "psicologia@tecnm.mx").strip().lower()
    password = os.getenv("PERSONAL_PASSWORD", "Psico#2026")
    with SessionLocal() as db:
        if db.query(models.Usuario).filter(models.Usuario.email == email).first():
            return
        db.add(models.Usuario(
            no_control=f"PERSONAL-{email}",
            email=email,
            password_hash=auth.get_password_hash(password),
            nombre="Departamento de Psicología",
            rol="ORIENTADOR",
        ))
        db.commit()


actualizar_tablas()
crear_cuenta_personal()

# La página llama a la API como /api/...; nginx (Docker) o Vite (desarrollo) le quitan el /api
app = FastAPI(title="Sistema Psicológico Personal", version="1.1.0")


def token_para(usuario: models.Usuario) -> dict:
    token = auth.create_access_token(data={"sub": str(usuario.id), "rol": usuario.rol})
    return {"access_token": token, "token_type": "bearer", "usuario": usuario}


# 1. Registro de alumnos (las cuentas del personal no se crean desde la página)
@app.post("/usuarios/registro", response_model=schemas.Token, status_code=status.HTTP_201_CREATED)
def registrar_usuario(datos: schemas.RegistroAlumno, db: Session = Depends(get_db)):
    if db.query(models.Usuario).filter(models.Usuario.no_control == datos.no_control.strip()).first():
        raise HTTPException(status_code=400, detail="El número de control/matrícula ya está registrado")
    if db.query(models.Usuario).filter(models.Usuario.email == datos.email).first():
        raise HTTPException(status_code=400, detail="Ese correo ya está registrado")

    nuevo_usuario = models.Usuario(
        no_control=datos.no_control.strip(),
        email=datos.email,
        telefono=datos.telefono.strip(),
        password_hash=auth.get_password_hash(datos.password),
        nombre=datos.nombre.strip(),
        rol="ESTUDIANTE",
        carrera=datos.carrera,
        semestre=datos.semestre,
    )
    db.add(nuevo_usuario)
    db.commit()
    db.refresh(nuevo_usuario)

    # Al registrarse queda con la sesión iniciada
    return token_para(nuevo_usuario)


# 2. Iniciar sesión con correo y contraseña
@app.post("/auth/login", response_model=schemas.Token)
def login(credenciales: schemas.LoginRequest, db: Session = Depends(get_db)):
    usuario = db.query(models.Usuario).filter(
        models.Usuario.email == credenciales.email.strip().lower()).first()
    if not usuario or not auth.verify_password(credenciales.password, usuario.password_hash):
        raise HTTPException(status_code=400, detail="Correo o contraseña incorrectos")
    return token_para(usuario)


# 3. Datos del usuario con sesión iniciada (para no perder la sesión al recargar)
@app.get("/usuarios/me", response_model=schemas.UsuarioRespuesta)
def mis_datos(usuario: models.Usuario = Depends(auth.usuario_actual)):
    return usuario


# 4. Enviar la encuesta completa con los tiempos del cronómetro
@app.post("/encuesta/responder", response_model=schemas.ResultadoRespuesta, status_code=status.HTTP_201_CREATED)
def responder_encuesta(envio: schemas.EnvioEncuestaCreate,
                       usuario: models.Usuario = Depends(auth.usuario_actual),
                       db: Session = Depends(get_db)):
    if usuario.rol != "ESTUDIANTE":
        raise HTTPException(status_code=403, detail="Solo los alumnos contestan la evaluación")

    puntaje_total = 0

    # Guardar cada respuesta individual y sumar el puntaje
    for resp in envio.respuestas:
        db.add(models.RespuestaUsuario(
            usuario_id=usuario.id,
            pregunta_id=resp.pregunta_id,
            respuesta=resp.respuesta,
            tiempo_segundos=resp.tiempo_segundos,  # Tiempo del cronómetro
        ))
        # Escala 0-3 (Nunca, A veces, Frecuentemente, Siempre)
        try:
            puntaje_total += int(resp.respuesta)
        except ValueError:
            if resp.respuesta.upper() in ["SI", "SÍ", "SIEMPRE"]:
                puntaje_total += 3

    # Determinar el nivel de riesgo y la cita obligatoria
    # (pendiente: puntaje por bloque con cortes validados por psicología)
    if puntaje_total >= 10:
        nivel_riesgo, cita_obligatoria = "CRITICO", True
    elif puntaje_total >= 5:
        nivel_riesgo, cita_obligatoria = "MEDIO", False
    else:
        nivel_riesgo, cita_obligatoria = "BAJO", False

    resultado = models.ResultadoEncuesta(
        usuario_id=usuario.id,
        puntaje_total=puntaje_total,
        nivel_riesgo_detectado=nivel_riesgo,
        requiere_cita_obligatoria=cita_obligatoria,
    )
    db.add(resultado)
    db.commit()
    db.refresh(resultado)

    return {
        "puntaje_total": puntaje_total,
        "nivel_riesgo": nivel_riesgo,
        "requiere_cita_obligatoria": cita_obligatoria,
        "fecha_evaluacion": resultado.fecha_evaluacion,
    }


# 5. Último resultado del alumno (para saber si ya contestó)
@app.get("/encuesta/mi-resultado", response_model=schemas.ResultadoRespuesta | None)
def mi_resultado(usuario: models.Usuario = Depends(auth.usuario_actual), db: Session = Depends(get_db)):
    r = (db.query(models.ResultadoEncuesta)
         .filter(models.ResultadoEncuesta.usuario_id == usuario.id)
         .order_by(models.ResultadoEncuesta.id.desc()).first())
    if r is None:
        return None
    return {"puntaje_total": r.puntaje_total, "nivel_riesgo": r.nivel_riesgo_detectado,
            "requiere_cita_obligatoria": r.requiere_cita_obligatoria, "fecha_evaluacion": r.fecha_evaluacion}


# 6. Panel: todos los alumnos con su resultado más reciente (solo personal)
@app.get("/panel/expedientes", response_model=List[schemas.ExpedienteResumen])
def listar_expedientes(_: models.Usuario = Depends(auth.solo_personal), db: Session = Depends(get_db)):
    ultimo = (db.query(models.ResultadoEncuesta.usuario_id,
                       func.max(models.ResultadoEncuesta.id).label("rid"))
              .group_by(models.ResultadoEncuesta.usuario_id).subquery())
    filas = (db.query(models.Usuario, models.ResultadoEncuesta)
             .outerjoin(ultimo, ultimo.c.usuario_id == models.Usuario.id)
             .outerjoin(models.ResultadoEncuesta, models.ResultadoEncuesta.id == ultimo.c.rid)
             .filter(models.Usuario.rol == "ESTUDIANTE")
             .order_by(models.Usuario.nombre).all())
    return [{
        "id": u.id, "nombre": u.nombre, "no_control": u.no_control, "email": u.email,
        "telefono": u.telefono, "carrera": u.carrera, "semestre": u.semestre,
        "nivel_riesgo": r.nivel_riesgo_detectado if r else None,
        "puntaje_total": r.puntaje_total if r else None,
        "fecha_evaluacion": r.fecha_evaluacion if r else None,
    } for u, r in filas]


# 7. Agendar citas (Opcional o por Riesgo)
@app.post("/citas/agendar", status_code=status.HTTP_201_CREATED)
def agendar_cita(cita: schemas.CitaCreate,
                 usuario: models.Usuario = Depends(auth.usuario_actual),
                 db: Session = Depends(get_db)):
    # Un alumno solo puede agendar para sí mismo
    if usuario.rol == "ESTUDIANTE" and cita.estudiante_id != usuario.id:
        raise HTTPException(status_code=403, detail="Solo puedes agendar tus propias citas")
    estudiante = db.query(models.Usuario).filter(models.Usuario.id == cita.estudiante_id).first()
    if not estudiante:
        raise HTTPException(status_code=404, detail="Estudiante no encontrado")

    nueva_cita = models.Cita(
        estudiante_id=cita.estudiante_id,
        orientador_id=cita.orientador_id,
        fecha_hora=cita.fecha_hora,
        origen_cita=cita.origen_cita,
        estado="PENDIENTE",
    )
    db.add(nueva_cita)
    db.commit()
    db.refresh(nueva_cita)

    return {
        "mensaje": "Cita agendada correctamente",
        "cita_id": nueva_cita.id,
        "origen": nueva_cita.origen_cita,
        "estado": nueva_cita.estado,
    }


# 8. Notas de evolución en el expediente del estudiante (solo personal)
@app.post("/expediente/nota", status_code=status.HTTP_201_CREATED)
def crear_nota_evolucion(nota: schemas.NotaEvolucionCreate,
                         personal: models.Usuario = Depends(auth.solo_personal),
                         db: Session = Depends(get_db)):
    estudiante = db.query(models.Usuario).filter(models.Usuario.id == nota.estudiante_id).first()
    if not estudiante:
        raise HTTPException(status_code=404, detail="Estudiante no encontrado")

    nueva_nota = models.NotaEvolucion(
        estudiante_id=nota.estudiante_id,
        orientador_id=nota.orientador_id or personal.id,
        nota_clinica=nota.nota_clinica,
        nivel_riesgo_actual=nota.nivel_riesgo_actual,
    )
    db.add(nueva_nota)
    db.commit()
    db.refresh(nueva_nota)

    return {
        "mensaje": "Nota de evolución guardada exitosamente en el expediente",
        "nota_id": nueva_nota.id,
        "nivel_riesgo_actual": nueva_nota.nivel_riesgo_actual,
    }
