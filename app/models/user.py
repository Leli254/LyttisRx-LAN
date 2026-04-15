# app/models/user.py
from sqlalchemy import Boolean, Column, Integer, String, Index
from app.database.db import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    # Unique username is indexed for fast login lookups
    username = Column(String(50), unique=True, index=True, nullable=False)

    # Roles: 'admin', 'pharmacist', 'staff'
    # Setting a length here is good practice for Postgres performance
    role = Column(String(20), default="staff", nullable=False, index=True)

    full_name = Column(String(100), nullable=True)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    # Simple Recovery Field
    # Ensure this length accommodates Bcrypt/Argon2 hashes (usually 60-128 chars)
    recovery_pin_hash = Column(String(255), nullable=False)

    # Database-level index to quickly find active users
    __table_args__ = (
        Index('idx_user_active_status', 'username', 'is_active'),
    )
