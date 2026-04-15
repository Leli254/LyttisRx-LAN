# app/routers/audit_router.py
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_
from typing import List, Optional
from datetime import date, datetime, time
from pydantic import BaseModel, ConfigDict
import structlog

# Harmonized Imports
from app.database.db import get_db
from app.models.stock import Drug, Product
from app.models.stock_movement import StockMovement
from app.models.sales import SalesTransaction, SaleItem
from app.models.user import User
from app.dependencies.auth import get_current_admin, get_current_user
from app.utils.receipt_pdf import generate_receipt_pdf

logger = structlog.get_logger()
router = APIRouter(tags=["Audit"])

# --- SCHEMAS ---


class StockMovementSchema(BaseModel):
    drug_name: str
    batch_number: str
    movement_type: str
    quantity_changed: int
    reason: str
    date: date
    username: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class SaleItemSchema(BaseModel):
    drug_name: str
    quantity: int
    unit_price: float
    subtotal: float


class SalesTransactionSchema(BaseModel):
    id: int
    receipt_number: str
    client_name: Optional[str]
    total_amount: float
    timestamp: datetime
    username: Optional[str]
    items: List[SaleItemSchema]

    model_config = ConfigDict(from_attributes=True)

# --- ENDPOINTS ---


@router.get("/inventory", response_model=List[StockMovementSchema])
def get_stock_audit(
    batch_number: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    # Use the reusable dependency we built in auth.py
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    log = logger.bind(user=current_admin.username, view="inventory_audit")

    # Eagerly join all tables in one single query
    query = db.query(StockMovement).join(Drug).join(Product).outerjoin(User)

    if batch_number:
        query = query.filter(Drug.batch_number == batch_number)
    if start_date:
        query = query.filter(StockMovement.created_at >=
                             datetime.combine(start_date, time.min))
    if end_date:
        query = query.filter(StockMovement.created_at <=
                             datetime.combine(end_date, time.max))

    results = query.order_by(StockMovement.id.desc()).all()

    return [
        StockMovementSchema(
            drug_name=m.drug.product.brand_name if m.drug and m.drug.product else "Deleted Product",
            batch_number=m.drug.batch_number if m.drug else "N/A",
            movement_type=m.movement_type,
            quantity_changed=m.quantity_changed,
            reason=m.reason or "No reason provided",
            date=m.created_at.date(),
            username=m.user.username if m.user else "System"
        ) for m in results
    ]


@router.get("/sales", response_model=List[SalesTransactionSchema])
def get_sales_history(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    # Performance Fix: joinedload() fetches the items and user in the SAME SQL query
    query = db.query(SalesTransaction).options(
        joinedload(SalesTransaction.items).joinedload(
            SaleItem.drug).joinedload(Drug.product),
        joinedload(SalesTransaction.user)
    )

    if start_date:
        query = query.filter(SalesTransaction.timestamp >=
                             datetime.combine(start_date, time.min))
    if end_date:
        query = query.filter(SalesTransaction.timestamp <=
                             datetime.combine(end_date, time.max))

    transactions = query.order_by(SalesTransaction.timestamp.desc()).all()

    result = []
    for tx in transactions:
        items_list = [
            SaleItemSchema(
                drug_name=item.drug.product.brand_name if item.drug and item.drug.product else "Unknown",
                quantity=item.quantity,
                unit_price=float(item.unit_price),
                subtotal=float(item.subtotal)
            ) for item in tx.items
        ]

        result.append(SalesTransactionSchema(
            id=tx.id,
            receipt_number=tx.receipt_number,
            client_name=tx.patient_name,
            total_amount=float(tx.total_amount),
            timestamp=tx.timestamp,
            username=tx.user.username if tx.user else "Unknown",
            items=items_list
        ))
    return result


@router.get("/reprint/{transaction_id}")
def reprint_receipt(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Eager load relationships for the PDF generation
    tx = db.query(SalesTransaction).options(
        joinedload(SalesTransaction.items).joinedload(
            SaleItem.drug).joinedload(Drug.product),
        joinedload(SalesTransaction.user)
    ).filter(SalesTransaction.id == transaction_id).first()

    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")

    pdf_data = {
        "receipt_number": tx.receipt_number,
        "ticket_number": "REPRINT",
        "client_name": tx.patient_name or "General Client",
        "total_amount": float(tx.total_amount),
        "date": tx.timestamp.strftime("%Y-%m-%d %H:%M"),
        "served_by": tx.user.username if tx.user else "System",
        "items": [
            {
                "name": item.drug.product.brand_name if item.drug and item.drug.product else "Item",
                "qty": item.quantity,
                "price": float(item.unit_price),
                "subtotal": float(item.subtotal)
            } for item in tx.items
        ]
    }

    pdf_buffer = generate_receipt_pdf(pdf_data)
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=reprint_{tx.receipt_number}.pdf"}
    )
