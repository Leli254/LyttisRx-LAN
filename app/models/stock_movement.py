# app/models/stock_movement.py
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.db import Base


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)

    # 1. Foreign Key with specific deletion behavior
    # We use 'CASCADE' here because if a drug batch is totally purged,
    # its movement history usually goes with it, or remains as a ghost record.
    drug_id = Column(Integer, ForeignKey(
        "drugs.id", ondelete="CASCADE"), nullable=False)

    # 2. Movement Metadata
    # Restricting movement_type helps prevent "typo" data in the DB
    # SALE, RECEIVE, RECONCILE, EXPIRED, RETURN
    movement_type = Column(String(20), nullable=False, index=True)
    quantity_changed = Column(Integer, nullable=False)
    reason = Column(String(255), nullable=True)

    # 3. Timekeeping
    # server_default=func.now() ensures the DATABASE sets the time,
    # preventing issues if different pharmacy PCs have different clock settings.
    created_at = Column(DateTime(timezone=True),
                        server_default=func.now(), index=True)

    # 4. Accountability
    user_id = Column(Integer, ForeignKey(
        "users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    drug = relationship("Drug")
    user = relationship("User")

    # 5. Database Index for Performance
    # As this table grows to thousands of rows, searching by drug_id + date needs to be fast.
    __table_args__ = (
        Index('idx_movement_drug_date', 'drug_id', 'created_at'),
    )
