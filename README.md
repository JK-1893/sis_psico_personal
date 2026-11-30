# Portal SanaMente · Sistema psicológico

Evaluación de bienestar para alumnos (28 reactivos en 4 bloques), citas con el departamento de
psicología y panel para tutores y psicólogos.

## Cómo correrlo (Docker)

```
docker compose up -d --build
```

- Página: http://localhost:5173
- API y documentación: http://localhost:8000/docs
- Apagar: `docker compose down` (los datos se conservan en el volumen `datos`)
- Borrar también los datos: `docker compose down -v`

**Cuenta inicial del administrador:** `psicologia@tecnm.mx` / `Psico#2026`
(se cambia en `docker-compose.yml` antes del primer arranque). Desde la pestaña **Personal** el
administrador crea las cuentas de tutores y psicólogos. Los alumnos se registran solos.

## Sin Docker (desarrollo)

Terminal 1 (backend):
```
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Terminal 2 (página):
```
cd frontend
npm install
npm run dev
```
Abrir http://localhost:5173 (Vite manda `/api` al backend).

## Qué incluye

**Alumno:** registro e inicio de sesión · aviso de privacidad · evaluación con cronómetro por
pregunta, botón "Anterior" y micro-pausa · pantalla de resultado con semáforo por bloque y teléfono
de crisis cuando el riesgo es alto · agendar y cancelar citas en horarios libres · historial de
evaluaciones · respiración guiada y consejos · editar teléfono y semestre.

**Personal:** resumen con indicadores y alumnos en riesgo sin cita · monitoreo por carrera con barras
reales por semestre y filtro por nivel · expediente individual (resultados por bloque, respuestas con
tiempos, notas de evolución, citas, tutor asignado) · agenda de citas (atendida / no asistió /
cancelada) · reportes en PDF por carrera y por alumno · gestión de cuentas del personal.

## Archivos

```
main.py            API (todas las rutas)
scoring.py         cálculo del resultado por bloque  ← revisar con el área de psicología
auth.py            contraseñas, tokens y permisos
database.py        conexión a la base de datos
models/models.py   tablas
schemas/schemas.py validación de datos
frontend/src/
  App.jsx          pantallas principales y navegación
  api.js           conexión con el backend
  datos.js         preguntas, carreras, semestres, niveles
  styles.js        estilos
  reportes.js      reportes imprimibles (PDF)
  components/      resultado, citas, recursos, perfil, resumen, carreras,
                   expediente, agenda, personal
```

## Importante antes de usarlo con alumnos reales

1. Los cortes de `scoring.py` son provisionales: el área de psicología debe validarlos.
2. Cambia `SECRET_KEY` y `ADMIN_PASSWORD` en `docker-compose.yml`.
3. Confirma que el teléfono de crisis en `frontend/src/datos.js` siga vigente.
4. Revisa el aviso de privacidad con el área jurídica de la institución.
