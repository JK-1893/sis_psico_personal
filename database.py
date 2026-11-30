import os
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Base de datos SQLite guardada localmente en un archivo
# En Docker se define DATABASE_URL para guardar la base en un volumen; sin Docker usa el archivo local
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./sistema_psicologico.db")

engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

# Función para obtener la sesión de base de datos en los endpoints
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()