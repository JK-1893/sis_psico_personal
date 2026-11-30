from pydantic import AfterValidator, BaseModel, Field
from typing import Annotated, Optional, List
from datetime import datetime


def _limpiar_correo(v: str) -> str:
    v = v.strip().lower()
    if "@" not in v or "." not in v.split("@")[-1]:
        raise ValueError("Correo no válido")
    return v


Correo = Annotated[str, Field(max_length=150), AfterValidator(_limpiar_correo)]


# --- USUARIOS ---

# Datos que el alumno llena en el formulario de registro
class RegistroAlumno(BaseModel):
    nombre: str = Field(min_length=3, max_length=150)
    no_control: str = Field(min_length=4, max_length=50)
    email: Correo
    telefono: str = Field(min_length=7, max_length=30)
    carrera: str = Field(max_length=100)
    semestre: int = Field(ge=1, le=9)  # 1 = 1er semestre ... 9 = 9no semestre +
    password: str = Field(min_length=8, max_length=72)


# Lo que el alumno puede actualizar de su perfil
class ActualizarPerfil(BaseModel):
    telefono: Optional[str] = Field(default=None, min_length=7, max_length=30)
    semestre: Optional[int] = Field(default=None, ge=1, le=9)


# Cuenta del personal (la crea el administrador)
class CrearPersonal(BaseModel):
    nombre: str = Field(min_length=3, max_length=150)
    email: Correo
    password: str = Field(min_length=8, max_length=72)
    rol: str = Field(pattern="^(ORIENTADOR|ADMIN)$")


# Lo que se devuelve de un usuario (NUNCA la contraseña)
class UsuarioRespuesta(BaseModel):
    id: int
    no_control: str
    nombre: str
    rol: str  # 'ESTUDIANTE', 'ORIENTADOR', 'ADMIN'
    email: Optional[str] = None
    telefono: Optional[str] = None
    carrera: Optional[str] = None
    semestre: Optional[int] = None
    grupo: Optional[str] = None

    class Config:
        from_attributes = True


# --- AUTENTICACIÓN ---

class LoginRequest(BaseModel):
    email: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    usuario: UsuarioRespuesta


# --- EVALUACIÓN ---

class RespuestaPreguntaCreate(BaseModel):
    pregunta_id: int = Field(ge=1, le=28)
    respuesta: int = Field(ge=0, le=3)  # Nunca 0, A veces 1, Frecuentemente 2, Siempre 3
    tiempo_segundos: int = Field(ge=0)  # tiempo que tardó en esa pregunta

class EnvioEncuestaCreate(BaseModel):
    respuestas: List[RespuestaPreguntaCreate] = Field(min_length=28, max_length=28)

class Bloque(BaseModel):
    clave: str
    nombre: str
    puntaje: int
    maximo: int
    nivel: str

class Resultado(BaseModel):
    id: int
    puntaje_total: int
    puntaje_maximo: int = 81
    nivel_riesgo: str  # 'BAJO', 'MEDIO', 'CRITICO'
    requiere_cita_obligatoria: bool
    pide_apoyo: bool = False
    alertas: List[str] = []
    bloques: List[Bloque] = []
    fecha_evaluacion: Optional[datetime] = None


# --- CITAS ---

class CitaAlumnoCreate(BaseModel):
    fecha_hora: datetime  # hora local, por ejemplo 2026-12-03T10:00
    motivo: Optional[str] = Field(default=None, max_length=500)

class ActualizarCita(BaseModel):
    estado: Optional[str] = Field(default=None, pattern="^(PENDIENTE|ATENDIDA|NO_ASISTIO|CANCELADA)$")
    orientador_id: Optional[int] = None
    notas_confirmacion: Optional[str] = Field(default=None, max_length=1000)

class CitaRespuesta(BaseModel):
    id: int
    fecha_hora: datetime
    estado: str
    origen_cita: str
    motivo: Optional[str] = None
    notas_confirmacion: Optional[str] = None
    estudiante_id: int
    estudiante_nombre: Optional[str] = None
    estudiante_no_control: Optional[str] = None
    estudiante_carrera: Optional[str] = None
    estudiante_telefono: Optional[str] = None
    orientador_id: Optional[int] = None
    orientador_nombre: Optional[str] = None
    nivel_riesgo: Optional[str] = None


# --- PANEL ---

class ExpedienteResumen(BaseModel):
    id: int
    nombre: str
    no_control: str
    email: Optional[str] = None
    telefono: Optional[str] = None
    carrera: Optional[str] = None
    semestre: Optional[int] = None
    tutor_id: Optional[int] = None
    tutor_nombre: Optional[str] = None
    nivel_riesgo: Optional[str] = None  # None = aún no contesta la evaluación
    puntaje_total: Optional[int] = None
    pide_apoyo: bool = False
    alertas: List[str] = []
    fecha_evaluacion: Optional[datetime] = None
    cita_pendiente: Optional[datetime] = None

class NotaCreate(BaseModel):
    nota_clinica: str = Field(min_length=3, max_length=5000)
    nivel_riesgo_actual: str = Field(pattern="^(BAJO|MEDIO|CRITICO)$")

class NotaRespuesta(BaseModel):
    id: int
    nota_clinica: str
    nivel_riesgo_actual: str
    fecha_registro: Optional[datetime] = None
    orientador_nombre: Optional[str] = None

class AsignarTutor(BaseModel):
    tutor_id: Optional[int] = None

class RespuestaDetalle(BaseModel):
    pregunta_id: int
    respuesta: int
    tiempo_segundos: int

class ExpedienteCompleto(BaseModel):
    alumno: ExpedienteResumen
    resultados: List[Resultado]
    ultimas_respuestas: List[RespuestaDetalle]
    citas: List[CitaRespuesta]
    notas: List[NotaRespuesta]

class Resumen(BaseModel):
    total_alumnos: int
    evaluados: int
    por_nivel: dict
    citas_hoy: int
    citas_pendientes: int
    alertas_sin_atender: List[ExpedienteResumen]
    por_carrera: List[dict]

class PersonalRespuesta(BaseModel):
    id: int
    nombre: str
    email: Optional[str] = None
    rol: str
    alumnos_asignados: int = 0
