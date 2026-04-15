# app/models/token_blacklist.py
from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime, timezone
from app.database.db import Base


class TokenBlacklist(Base):
    __tablename__ = "token_blacklist"

    id = Column(Integer, primary_key=True, index=True)
    # Storing the full token or JTI
    token = Column(String, unique=True, index=True, nullable=False)
    # Use timezone-aware UTC for accuracy
    blacklisted_at = Column(DateTime(timezone=True),
                            default=lambda: datetime.now(timezone.utc))
    # Expiry time from the JWT itself
    expires_at = Column(DateTime(timezone=True), nullable=False)
