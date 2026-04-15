# app/models/dda_audit.py
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.db import Base


class DDAAuditLog(Base):
    """
    Tracks any manual corrections or edits made to the DDA Register.
    This provides the 'Paper Trail' required for legal compliance.
    """
    __tablename__ = "dda_audit_logs"

    id = Column(Integer, primary_key=True, index=True)

    # Link to the specific DDA entry being audited
    dda_id = Column(Integer, ForeignKey("dda_register.id",
                    ondelete="CASCADE"), nullable=False)

    # Who performed the edit?
    user_id = Column(Integer, ForeignKey(
        "users.id", ondelete="SET NULL"), nullable=True)

    # What was changed? (e.g., "Quantity", "Batch Number", "Patient Name")
    field_changed = Column(String(50), nullable=False)
    old_value = Column(Text, nullable=True)
    new_value = Column(Text, nullable=True)

    # Legal requirement: Why was this edited?
    reason_for_edit = Column(Text, nullable=False)

    # Server-side timestamp
    changed_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    dda_register = relationship("DDARegister", back_populates="dda_audit_logs")
    user = relationship("User")
