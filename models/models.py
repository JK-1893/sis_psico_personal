from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    no_control = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(150), unique=True, nullable=True, index=True)  # se usa para iniciar sesión
    telefono = Column(String(30), nullable=True)
    password_hash = Column(String(255), nullable=False)
    nombre = Column(String(150), nullable=False)
    rol = Column(String(30), nullable=False)  # 'ESTUDIANTE', 'ORIENTADOR', 'ADMIN'
    carrera = Column(String(100), nullable=True)
    semestre = Column(Integer, nullable=True)
    grupo = Column(String(10), nullable=True)
    tutor_id = Column(Integer, ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)  # tutor/psicólogo asignado
    fecha_registro = Column(DateTime(timezone=True), server_default=func.now())

    respuestas = relationship("RespuestaUsuario", back_populates="usuario", cascade="all, delete-orphan")
    resultados_encuestas = relationship("ResultadoEncuesta", back_populates="usuario", cascade="all, delete-orphan")
    citas_como_estudiante = relationship("Cita", foreign_keys="[Cita.estudiante_id]", back_populates="estudiante")
    citas_como_orientador = relationship("Cita", foreign_keys="[Cita.orientador_id]", back_populates="orientador")
    notas_clinicas = relationship("NotaEvolucion", foreign_keys="[NotaEvolucion.estudiante_id]", back_populates="estudiante")


class Pregunta(Base):
    __tablename__ = "preguntas"

    id = Column(Integer, primary_key=True, index=True)
    texto_pregunta = Column(Text, nullable=False)
    orden = Column(Integer, nullable=False)
    tiempo_limite_segundos = Column(Integer, default=30)

    respuestas = relationship("RespuestaUsuario", back_populates="pregunta")


class RespuestaUsuario(Base):
    __tablename__ = "respuestas_usuario"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    pregunta_id = Column(Integer, ForeignKey("preguntas.id", ondelete="CASCADE"), nullable=False)
    respuesta = Column(Text, nullable=False)
    tiempo_segundos = Column(Integer, nullable=False)
    fecha_respuesta = Column(DateTime(timezone=True), server_default=func.now())

    usuario = relationship("Usuario", back_populates="respuestas")
    pregunta = relationship("Pregunta", back_populates="respuestas")


class ResultadoEncuesta(Base):
    __tablename__ = "resultados_encuesta"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    puntaje_total = Column(Integer, nullable=False)
    nivel_riesgo_detectado = Column(String(30), nullable=False)
    requiere_cita_obligatoria = Column(Boolean, default=False)
    detalle = Column(Text, nullable=True)  # JSON con el puntaje y nivel de cada bloque, y alertas
    fecha_evaluacion = Column(DateTime(timezone=True), server_default=func.now())

    usuario = relationship("Usuario", back_populates="resultados_encuestas")


class Cita(Base):
    __tablename__ = "citas"

    id = Column(Integer, primary_key=True, index=True)
    estudiante_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    orientador_id = Column(Integer, ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    fecha_hora = Column(DateTime, nullable=False)
    estado = Column(String(30), default="PENDIENTE")
    origen_cita = Column(String(50), nullable=False)
    notas_confirmacion = Column(Text, nullable=True)
    motivo = Column(Text, nullable=True)  # lo que escribe el alumno al agendar

    estudiante = relationship("Usuario", foreign_keys=[estudiante_id], back_populates="citas_como_estudiante")
    orientador = relationship("Usuario", foreign_keys=[orientador_id], back_populates="citas_como_orientador")


class NotaEvolucion(Base):
    __tablename__ = "notas_evolucion"

    id = Column(Integer, primary_key=True, index=True)
    estudiante_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    orientador_id = Column(Integer, ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    nota_clinica = Column(Text, nullable=False)
    nivel_riesgo_actual = Column(String(20), default="BAJO")
    fecha_registro = Column(DateTime(timezone=True), server_default=func.now())

    estudiante = relationship("Usuario", foreign_keys=[estudiante_id], back_populates="notas_clinicas")