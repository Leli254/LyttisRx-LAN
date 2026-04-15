# app/models/stock.py

from sqlalchemy import (
    Column, Integer, String, Date, Numeric, Boolean, ForeignKey, CheckConstraint
)
from sqlalchemy.orm import relationship
from app.database.db import Base


class Supplier(Base):
    __tablename__ = "suppliers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    contact_person = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    email = Column(String, nullable=True)

    batches = relationship("Drug", back_populates="supplier_rel")


class GenericDrug(Base):
    __tablename__ = "generic_drugs"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(String, nullable=True)

    products = relationship("Product", back_populates="generic")


class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    brand_name = Column(String, unique=True, index=True, nullable=False)

    generic_id = Column(Integer, ForeignKey(
        "generic_drugs.id", ondelete="SET NULL"), nullable=True)

    # Hierarchy Logic:
    # 1. is_pom = True: Prescription is required (POM)
    # 2. is_controlled = True: Prescription is required + DDA Ledger entry (Controlled)
    # 3. Both False: Drug is OTC
    is_pom = Column(Boolean, default=False)  # Prescription Only Medicine
    is_controlled = Column(Boolean, default=False)  # Dangerous Drug (DDA)

    reorder_level = Column(Integer, default=1)

    generic = relationship("GenericDrug", back_populates="products")
    # Using 'cascade' here ensures that if we deliberately clean up a product,
    # we don't leave orphaned batches unless we specifically want SET NULL.
    batches = relationship("Drug", back_populates="product")


class Drug(Base):
    """Represents a specific physical Batch of a Product"""
    __tablename__ = "drugs"
    id = Column(Integer, primary_key=True, index=True)

    product_id = Column(Integer, ForeignKey(
        "products.id", ondelete="SET NULL"), nullable=True)
    supplier_id = Column(Integer, ForeignKey(
        "suppliers.id", ondelete="SET NULL"), nullable=True)

    batch_number = Column(String, index=True, nullable=False)
    expiry_date = Column(Date, nullable=False)

    # 1. Use CheckConstraint to prevent negative stock (vital for multi-user)
    quantity = Column(Integer, default=0)
    __table_args__ = (CheckConstraint(
        'quantity >= 0', name='check_quantity_positive'),)

    # 2. Switch Float to Numeric for Money
    # Floats have rounding errors (0.1 + 0.2 != 0.3). Numeric is exact.
    buying_price = Column(Numeric(10, 2), nullable=False, default=0.00)
    unit_price = Column(Numeric(10, 2), nullable=False)  # Selling Price

    expiry_alert_days = Column(Integer, default=60)

    product = relationship("Product", back_populates="batches")
    supplier_rel = relationship("Supplier", back_populates="batches")
