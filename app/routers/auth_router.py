# app/routers/auth_router.py
from typing import List, Annotated
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm, OAuth2PasswordBearer
from sqlalchemy.orm import Session
from pydantic import BaseModel

# Harmonized Imports
from app.dependencies.auth import (
    get_current_user,
    get_current_admin,
    get_db,
    verify_password,
    get_password_hash
)
from app.utils.jwt import create_access_token, decode_access_token
from app.models.user import User
from app.models.token_blacklist import TokenBlacklist
from app.schemas.user import UserCreateSchema, UserReadSchema, TokenSchema, PasswordResetSchema

router = APIRouter(tags=["Auth"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/login")

# --- SCHEMAS ---


class PasswordChangeSchema(BaseModel):
    old_password: str
    new_password: str

# --- ENDPOINTS ---


@router.post("/signup", response_model=UserReadSchema, status_code=status.HTTP_201_CREATED)
def signup(user_in: UserCreateSchema, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(
        User.username == user_in.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")

    user_count = db.query(User).count()
    assigned_role = "admin" if user_count == 0 else "staff"

    new_user = User(
        username=user_in.username,
        full_name=user_in.full_name,
        role=assigned_role,
        hashed_password=get_password_hash(user_in.password),
        recovery_pin_hash=get_password_hash(user_in.recovery_pin),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=TokenSchema)
def login(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.username == form_data.username).first()

    if not user or not user.is_active or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(data={"sub": user.username})

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role,
        "username": user.username
    }


@router.post("/change-password", summary="Change current user's password")
def change_password(
    data: PasswordChangeSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Verifies the current password and updates it to a new one.
    Used in the Account Settings page.
    """
    # Verify current password
    if not verify_password(data.old_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect current password"
        )

    # Update password
    current_user.hashed_password = get_password_hash(data.new_password)
    db.commit()

    return {"message": "Password updated successfully"}


@router.post("/logout", summary="Invalidate the current session")
def logout(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Blacklists the current JWT until its natural expiry time.
    """
    payload = decode_access_token(token)
    exp_timestamp = payload.get("exp")

    if not exp_timestamp:
        raise HTTPException(
            status_code=400, detail="Invalid token payload: no expiry")

    # Convert Unix timestamp to aware datetime
    expires_at = datetime.fromtimestamp(exp_timestamp, tz=timezone.utc)

    # Check if already blacklisted to prevent duplicates
    already_blacklisted = db.query(TokenBlacklist).filter(
        TokenBlacklist.token == token).first()

    if not already_blacklisted:
        new_blacklist_entry = TokenBlacklist(
            token=token,
            expires_at=expires_at
        )
        db.add(new_blacklist_entry)
        db.commit()

    return {"message": "Successfully logged out and session invalidated"}


@router.delete("/cleanup-tokens", summary="Admin only: Purge expired blacklisted tokens")
def cleanup_tokens(
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Deletes entries from the blacklist that are past their expiry date."""
    now = datetime.now(timezone.utc)
    deleted_count = db.query(TokenBlacklist).filter(
        TokenBlacklist.expires_at < now).delete()
    db.commit()
    return {"message": f"Cleaned up {deleted_count} expired tokens"}


@router.get("/users", response_model=List[UserReadSchema])
def get_all_users(db: Session = Depends(get_db), current_admin: User = Depends(get_current_admin)):
    return db.query(User).all()


@router.post("/reset-password-sync")
def reset_password_sync(
    data: PasswordResetSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "admin" and current_user.username != data.username:
        raise HTTPException(status_code=403, detail="Not authorized")

    user = db.query(User).filter(User.username == data.username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.hashed_password = get_password_hash(data.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
