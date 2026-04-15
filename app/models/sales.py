# app/models/sales.py
from sqlalchemy import (
    Column, Integer, String, DateTime,
    Numeric, ForeignKey, Text, CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.db import Base


class SalesTransaction(Base):
    __tablename__ = "sales_transactions"

    id = Column(Integer, primary_key=True, index=True)
    # e.g., RCPT-2026-001
    receipt_number = Column(String(50), unique=True,
                            index=True, nullable=False)
    patient_name = Column(String(100), nullable=True)

    # Financial precision: Numeric prevents rounding errors in multi-item totals
    total_amount = Column(Numeric(12, 2), nullable=False, default=0.00)

    # Use server-side time for multi-user synchronization
    timestamp = Column(DateTime(timezone=True),
                       server_default=func.now(), index=True)

    user_id = Column(Integer, ForeignKey(
        "users.id", ondelete="SET NULL"), nullable=True)
    user = relationship("User")

    items = relationship(
        "SaleItem", back_populates="transaction", cascade="all, delete-orphan")
    prescription_info = relationship(
        "PrescriptionDetail", back_populates="transaction", uselist=False, cascade="all, delete-orphan"
    )


class SaleItem(Base):
    __tablename__ = "sale_items"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(Integer, ForeignKey(
        "sales_transactions.id", ondelete="CASCADE"), nullable=False)
    drug_id = Column(Integer, ForeignKey(
        "drugs.id", ondelete="SET NULL"), nullable=True)

    quantity = Column(Integer, nullable=False)
    # Price locked at the time of sale
    unit_price = Column(Numeric(10, 2), nullable=False)
    subtotal = Column(Numeric(12, 2), nullable=False)

    transaction = relationship("SalesTransaction", back_populates="items")
    drug = relationship("Drug")

    # Constraint to ensure no negative sales
    __table_args__ = (CheckConstraint(
        'quantity > 0', name='check_sale_quantity_positive'),)


class PrescriptionDetail(Base):
    __tablename__ = "prescription_details"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(Integer, ForeignKey(
        "sales_transactions.id", ondelete="CASCADE"), nullable=False)

    patient_age = Column(String(20), nullable=True)
    patient_sex = Column(String(20), nullable=True)
    prescriber_name = Column(String(100), nullable=True)
    medical_institution = Column(String(150), nullable=True)
    dosage_instructions = Column(Text, nullable=True)

    transaction = relationship(
        "SalesTransaction", back_populates="prescription_info")
