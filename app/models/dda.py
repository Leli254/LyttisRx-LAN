# app/models/dda.py  
from sqlalchemy import (
    Column, Integer, String, DateTime,
    ForeignKey, Index, CheckConstraint
    )
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.db import Base
from app.models.dda_audit import DDAAuditLog


class DDARegister(Base):
    __tablename__ = "dda_register"

    id = Column(Integer, primary_key=True, index=True)

    # 1. Links with Strict Deletion Logic
    # We use 'RESTRICT' or 'CASCADE' carefully here.
    # Usually, a DDA entry should never be deleted even if a drug record is archived.
    drug_id = Column(Integer, ForeignKey(
        "drugs.id", ondelete="RESTRICT"), nullable=False)
    user_id = Column(Integer, ForeignKey(
        "users.id", ondelete="SET NULL"), nullable=True)

    # 2. Transaction Details
    # Restricted length for performance and indexing
    entry_type = Column(String(10), nullable=False)  # "IN" or "OUT"

    # 3. Server-Side Timekeeping
    # Essential for legal audits to prevent manual PC clock tampering
    timestamp = Column(DateTime(timezone=True),
                       server_default=func.now(), index=True)

    # 4. Party Details
    person_entity_name = Column(String(150), nullable=False)
    prescription_invoice_ref = Column(String(100), nullable=True, index=True)

    # 5. Quantity Accounting
    quantity_in = Column(Integer, default=0, nullable=False)
    quantity_out = Column(Integer, default=0, nullable=False)

    # Running total at time of entry - This is the 'Legal Balance'
    balance_after = Column(Integer, nullable=False)

    # 6. Metadata
    batch_number = Column(String(50), nullable=False)
    remarks = Column(String(255), nullable=True)

    # Relationships
    drug = relationship("Drug")
    user = relationship("User")

    # Ensure quantities are never negative
    __table_args__ = (
        CheckConstraint('quantity_in >= 0', name='check_dda_in_positive'),
        CheckConstraint('quantity_out >= 0', name='check_dda_out_positive'),
        CheckConstraint('balance_after >= 0',
                        name='check_dda_balance_positive'),
        Index('idx_dda_drug_time', 'drug_id', 'timestamp'),
    )

    dda_audit_logs = relationship(
        "DDAAuditLog", back_populates="dda_register",
        cascade="all, delete-orphan"
        )
