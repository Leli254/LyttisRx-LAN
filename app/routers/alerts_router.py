# app/routers/alerts_router.py
import io
from datetime import date
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, cast, String, and_, text
from pydantic import BaseModel, ConfigDict

# ReportLab Imports for PDF Generation
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib import colors

# Internal Imports
from app.database.db import get_db
from app.models.stock import Drug, Product
from app.models.stock_movement import StockMovement
from app.models.user import User
from app.dependencies.auth import (
    get_current_user, get_current_user_flexible
)

router = APIRouter(tags=["Alerts"])

# --- SCHEMAS ---


class DrugAlertSchema(BaseModel):
    id: int
    brand_name: str
    batch_number: str
    expiry_date: date
    quantity: int
    unit_price: float
    is_controlled: bool
    reorder_level: int
    expiry_alert_days: int

    model_config = ConfigDict(from_attributes=True)


class AlertResponseSchema(BaseModel):
    near_expiry: List[DrugAlertSchema]
    low_stock: List[DrugAlertSchema]
    controlled_attention: List[DrugAlertSchema]
    note: str


class ReconcileRequest(BaseModel):
    drug_id: int
    physical_quantity: int

# --- HELPERS ---


def map_drug_to_schema(drug: Drug) -> DrugAlertSchema:
    return DrugAlertSchema(
        id=drug.id,
        brand_name=drug.product.brand_name if drug.product else "Unknown Product",
        batch_number=drug.batch_number,
        expiry_date=drug.expiry_date,
        quantity=drug.quantity,
        unit_price=float(drug.unit_price),  # Convert Numeric to float for JSON
        is_controlled=drug.product.is_controlled if drug.product else False,
        reorder_level=drug.product.reorder_level if drug.product else 1,
        expiry_alert_days=drug.expiry_alert_days
    )


def calculate_alert_type(item: Drug) -> str:
    """Helper to determine the status label for the UI checklist"""
    is_low = item.quantity <= (
        item.product.reorder_level if item.product else 0)
    days_until_expiry = (item.expiry_date - date.today()).days
    is_near_expiry = days_until_expiry <= item.expiry_alert_days

    if is_low and is_near_expiry:
        return "CRITICAL: LOW & EXPIRING"
    if is_low:
        return "LOW STOCK"
    if is_near_expiry:
        return "NEAR EXPIRY"
    return "HEALTHY"

# --- ENDPOINTS ---


@router.get("/", response_model=AlertResponseSchema)
def get_pharmacy_alerts(db: Session = Depends(get_db)):
    """
    Main dashboard endpoint. Uses dynamic SQL logic to handle 
    Date Math differences between SQLite and PostgreSQL.
    """
    db_type = db.bind.name  # 'postgresql' or 'sqlite'

    # 1. Near Expiry Logic (Cross-DB Compatible)
    if db_type == 'postgresql':
        # Postgres uses INTERVAL syntax
        expiry_filter = Drug.expiry_date <= func.current_date(
        ) + (Drug.expiry_alert_days * text("INTERVAL '1 day'"))
    else:
        # SQLite uses date() with string concatenation for modifiers
        expiry_filter = Drug.expiry_date <= func.date(
            'now', '+' + cast(Drug.expiry_alert_days, String) + ' days')

    near_expiry_raw = db.query(Drug).join(Product).filter(
        and_(
            Drug.quantity > 0,
            ~Drug.batch_number.ilike("PLACEHOLDER-%"),
            expiry_filter
        )
    ).order_by(Drug.expiry_date.asc()).all()

    # 2. Low Stock (Quantity <= Reorder Level)
    low_stock_raw = db.query(Drug).join(Product).filter(
        and_(
            Drug.quantity <= Product.reorder_level,
            Drug.quantity > 0,
            ~Drug.batch_number.ilike("PLACEHOLDER-%")
        )
    ).order_by(Drug.quantity.asc()).all()

    # 3. Controlled Substances (DDA items currently in stock)
    controlled_raw = db.query(Drug).join(Product).filter(
        and_(
            Product.is_controlled == True,
            Drug.quantity > 0,
            ~Drug.batch_number.ilike("PLACEHOLDER-%")
        )
    ).order_by(Product.brand_name.asc()).all()

    return {
        "near_expiry": [map_drug_to_schema(d) for d in near_expiry_raw],
        "low_stock": [map_drug_to_schema(d) for d in low_stock_raw],
        "controlled_attention": [map_drug_to_schema(d) for d in controlled_raw],
        "note": f"System scan complete for {date.today().strftime('%d %b %Y')}."
    }


@router.post("/reconcile")
def reconcile_stock(
    req: ReconcileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Updates physical stock levels during an audit and logs the 
    movement with the responsible user's ID.
    """
    drug = db.query(Drug).filter(Drug.id == req.drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug batch not found")

    diff = req.physical_quantity - drug.quantity
    if diff == 0:
        return {"status": "no change needed"}

    # Create Audit Trail Entry
    movement = StockMovement(
        drug_id=drug.id,
        movement_type="RECONCILE",
        quantity_changed=diff,
        reason=f"Manual reconciliation by {current_user.username}",
        user_id=current_user.id
    )

    # Apply Change
    drug.quantity = req.physical_quantity
    db.add(movement)
    db.commit()

    return {"status": "success", "new_quantity": drug.quantity}


@router.get("/checklist/pdf")
def download_checklist_pdf(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_flexible)
):
    """Generates a professional PDF for physical inventory counting."""
    items = db.query(Drug).join(Product).filter(
        and_(
            Drug.quantity > 0,
            ~Drug.batch_number.ilike("PLACEHOLDER-%")
        )
    ).order_by(Product.brand_name.asc()).all()

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4)
    elements = []
    styles = getSampleStyleSheet()

    # PDF Header
    elements.append(Paragraph("Inventory Audit Checklist", styles['Title']))
    elements.append(
        Paragraph(f"Date: {date.today().strftime('%d %b %Y')}", styles['Normal']))
    elements.append(Paragraph(
        f"Authorized by: {current_user.full_name or current_user.username}", styles['Normal']))
    elements.append(Spacer(1, 20))

    # Table Data - Pre-filled Physical Count column
    data = [["Product / Brand", "Batch #",
             "Expiry", "System Qty", "Physical Count"]]
    for item in items:
        data.append([
            item.product.brand_name[:30] if item.product else "N/A",
            item.batch_number,
            str(item.expiry_date),
            str(item.quantity),
            str(item.quantity)  # Now pre-filled with System Qty
        ])

    # Table Styling
    table = Table(data, colWidths=[180, 80, 80, 60, 80])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.whitesmoke),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('ALIGN', (3, 0), (3, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
    ]))

    elements.append(table)
    doc.build(elements)
    buffer.seek(0)

    filename = f"Inventory_Checklist_{date.today()}.pdf"

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Access-Control-Expose-Headers": "Content-Disposition"
        }
    )
