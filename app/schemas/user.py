# app/schemas/user.py
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, Literal


class UserCreateSchema(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    full_name: Optional[str] = Field(None, max_length=100)
    # Increased to 8 for professional security
    password: str = Field(..., min_length=8)

    # Using Literal ensures only valid roles can be sent to the database
    role: Literal["admin", "pharmacist", "staff"] = "staff"

    # Strict 4-digit PIN for quick recovery
    recovery_pin: str = Field(
        ...,
        min_length=4,
        max_length=4,
        pattern=r"^\d{4}$",
        description="A 4-digit PIN for emergency account recovery"
    )


class UserReadSchema(BaseModel):
    id: int
    username: str
    full_name: Optional[str]
    role: str
    is_active: bool

    # Pydantic V2 style config
    model_config = ConfigDict(from_attributes=True)


class TokenSchema(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str  # Useful for the frontend to hide/show admin menus instantly
    username: str


class PasswordResetSchema(BaseModel):
    old_password: str
    new_password: str
