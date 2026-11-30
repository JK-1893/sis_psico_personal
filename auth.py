import os
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from database import get_db
import models.models as models

# Configuración del algoritmo de encriptación de contraseñas
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Clave para firmar los tokens. En Docker se toma de docker-compose.yml
SECRET_KEY = os.getenv("SECRET_KEY", "tu_clave_secreta_super_segura_para_el_sistema_psicologico")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

ROLES_PERSONAL = ("ORIENTADOR", "ADMIN")

bearer = HTTPBearer(auto_error=False)


# Función para encriptar una contraseña recibida
def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

# Función para verificar si la contraseña ingresada coincide con el hash guardado
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

# Función para crear un token JWT codificado con tiempo de expiración
def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


# Obtiene el usuario que hace la petición a partir del token "Bearer"
def usuario_actual(cred: HTTPAuthorizationCredentials = Depends(bearer),
                   db: Session = Depends(get_db)) -> models.Usuario:
    error = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                          detail="Tu sesión expiró. Inicia sesión de nuevo.")
    if cred is None:
        raise error
    try:
        datos = jwt.decode(cred.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        usuario_id = int(datos.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise error
    usuario = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if usuario is None:
        raise error
    return usuario


# Solo deja pasar al personal (psicólogo / tutor / admin)
def solo_personal(usuario: models.Usuario = Depends(usuario_actual)) -> models.Usuario:
    if usuario.rol not in ROLES_PERSONAL:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No tienes permiso para ver esto")
    return usuario


# Solo el administrador (por ejemplo, para crear cuentas del personal)
def solo_admin(usuario: models.Usuario = Depends(usuario_actual)) -> models.Usuario:
    if usuario.rol != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Solo el administrador puede hacer esto")
    return usuario
