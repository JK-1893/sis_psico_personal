from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime

# --- SCHEMAS DE USUARIO ---

# 1. Datos que el alumno llena en el formulario de registro
class RegistroAlumno(BaseModel):
    nombre: str = Field(min_length=3, max_length=150)
    no_control: str = Field(min_length=4, max_length=50)
    email: str = Field(max_length=150)
    telefono: str = Field(min_length=7, max_length=30)
    carrera: str = Field(max_length=100)
    semestre: int = Field(ge=1, le=9)  # 1 = 1er semestre ... 9 = 9no semestre +
    password: str = Field(min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def email_valido(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Correo no válido")
        return v

# 2. Esquema para responder al cliente (NUNCA devolvemos la contraseña hash)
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
        from_attributes = True  # Permite que Pydantic lea modelos de SQLAlchemy


# --- SCHEMAS DE AUTENTICACIÓN (LOGIN) ---

# Se inicia sesión con el correo institucional
class LoginRequest(BaseModel):
    email: str
    password: str

# Token JWT + datos del usuario, para que la página sepa a qué pantalla ir
class Token(BaseModel):
    access_token: str
    token_type: str
    usuario: UsuarioRespuesta


# --- SCHEMAS DE ENCUESTA Y RESPUESTAS ---

# Cada respuesta individual con su cronómetro
class RespuestaPreguntaCreate(BaseModel):
    pregunta_id: int = Field(ge=1)
    respuesta: str
    tiempo_segundos: int = Field(ge=0)  # Tiempo que tardó en esa pregunta

# El bloque completo de respuestas (el alumno sale del token, no se envía)
class EnvioEncuestaCreate(BaseModel):
    respuestas: List[RespuestaPreguntaCreate]

class ResultadoRespuesta(BaseModel):
    puntaje_total: int
    nivel_riesgo: str
    requiere_cita_obligatoria: bool
    fecha_evaluacion: Optional[datetime] = None


# --- SCHEMAS DEL PANEL (PSICÓLOGO / TUTOR) ---

class ExpedienteResumen(BaseModel):
    id: int
    nombre: str
    no_control: str
    email: Optional[str] = None
    telefono: Optional[str] = None
    carrera: Optional[str] = None
    semestre: Optional[int] = None
    nivel_riesgo: Optional[str] = None  # None = aún no contesta la evaluación
    puntaje_total: Optional[int] = None
    fecha_evaluacion: Optional[datetime] = None


# --- SCHEMAS DE CITAS Y EXPEDIENTE ---

class CitaCreate(BaseModel):
    estudiante_id: int
    orientador_id: Optional[int] = None
    fecha_hora: datetime
    origen_cita: str  # 'OPCIONAL_BURBUJA' o 'RIGUROSA_RIESGO'

class NotaEvolucionCreate(BaseModel):
    estudiante_id: int
    orientador_id: Optional[int] = None
    nota_clinica: str
    nivel_riesgo_actual: str  # 'BAJO', 'MEDIO', 'CRITICO'
