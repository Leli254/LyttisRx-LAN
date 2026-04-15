# app/dependencies/auth.py
from fastapi import Depends, HTTPException, status, Request
from fastapi import Request
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from app.database.db import get_db
from app.models.user import User
from app.utils.jwt import decode_access_token

# Initialize Passlib with Argon2
# Argon2 is the winner of the Password Hashing Competition (PHC)
# and provides better security and flexibility than Bcrypt.
pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")

# --- PASSWORD & PIN HELPERS ---


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain password against the Argon2 hash."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Generates an Argon2 hash from a plain string."""
    return pwd_context.hash(password)


def verify_recovery_pin(plain_pin: str, hashed_pin: str) -> bool:
    """Verifies the recovery PIN against its Argon2 hash."""
    return pwd_context.verify(plain_pin, hashed_pin)

# --- USER AUTHENTICATION DEPENDENCIES ---


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    """
    Validates the JWT, checks if the user exists, 
    and ensures the account hasn't been deactivated.
    """
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    username: str = payload.get("sub")
    if username is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

    user = db.query(User).filter(User.username == username).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Inactive user account")

    return user


def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    """Requirement for admin-only endpoints."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrative privileges required"
        )
    return current_user


oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="api/auth/login", auto_error=False)


def get_current_user_flexible(
    request: Request,
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    # 1. Try Header, if empty, try Query Parameter
    actual_token = token or request.query_params.get("token")

    if not actual_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # 2. Decode and Validate
    payload = decode_access_token(actual_token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")

    username: str = payload.get("sub")
    user = db.query(User).filter(User.username == username).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User unauthorized")

    return user
