# app/routers/stock_router.py
from app.utils.reports import generate_audit_pdf
from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, and_, select
from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel


import uuid
import structlog

from app.database.db import get_db
from app.models.stock import Drug, GenericDrug, Supplier, Product
from app.models.dda import DDARegister
from app.models.stock_movement import StockMovement
from app.models.user import User
from app.models.sales import SalesTransaction, SaleItem, PrescriptionDetail
from app.dependencies.auth import (
    get_current_user, get_current_user_flexible
)
from app.utils.receipt_pdf import generate_receipt_pdf
from app.utils.dda_pdf import generate_dda_pdf
from app.utils.reports import generate_pdf_report

router = APIRouter(tags=["Stock"])
logger = structlog.get_logger()

# --- SCHEMAS ---


class SupplierCreate(BaseModel):
    name: str
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None


class SupplierSchema(SupplierCreate):
    id: int

    class Config:
        from_attributes = True


class GenericDrugCreate(BaseModel):
    name: str
    description: Optional[str] = None


class GenericDrugSchema(GenericDrugCreate):
    id: int

    class Config:
        from_attributes = True


class ProductCreate(BaseModel):
    brand_name: str
    generic_id: Optional[int] = None
    is_pom: bool = False
    is_controlled: bool = False
    reorder_level: int = 1


class ProductSchema(ProductCreate):
    id: int

    class Config:
        from_attributes = True


class DrugCreateSchema(BaseModel):
    product_id: int
    supplier_id: Optional[int] = None
    batch_number: str
    expiry_date: date
    quantity: int
    buying_price: float
    unit_price: float
    expiry_alert_days: int = 60


class DrugSchema(DrugCreateSchema):
    id: int
    brand_name: Optional[str] = None
    supplier_name: Optional[str] = None
    is_pom: bool = False
    is_controlled: bool = False
    reorder_level: int = 0

    class Config:
        from_attributes = True


class CartItem(BaseModel):
    batch_id: int
    quantity: int


class BulkSaleRequest(BaseModel):
    client_name: Optional[str] = "Walk-in Client"
    patient_age: Optional[str] = None
    patient_sex: Optional[str] = None
    prescriber_name: Optional[str] = None
    medical_institution: Optional[str] = None
    dosage_instructions: Optional[str] = None
    items: List[CartItem]


class DDALedgerEntry(BaseModel):
    timestamp: datetime
    brand_name: str
    batch_number: str
    entry_type: str
    entity_name: str
    ref_number: str
    quantity: int
    user_name: str
    age: Optional[str] = None
    prescriber: Optional[str] = None
    running_balance: Optional[int] = 0

# --- STOCK ENDPOINTS ---


@router.post("/", response_model=DrugSchema)
def add_stock_batch(
    item: DrugCreateSchema, current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    product = db.query(Product).get(item.product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    supplier_name = "Internal Transfer/Adjustment"
    if item.supplier_id:
        supplier = db.query(Supplier).get(item.supplier_id)
        if supplier:
            supplier_name = supplier.name

    existing_batch = db.query(Drug).filter(
        and_(Drug.batch_number == item.batch_number,
             Drug.product_id == item.product_id)
    ).first()

    if existing_batch:
        existing_batch.quantity += item.quantity
        if item.supplier_id:
            existing_batch.supplier_id = item.supplier_id
        db_batch = existing_batch
    else:
        db_batch = Drug(**item.model_dump())
        db.add(db_batch)

    try:
        db.flush()
        db.add(StockMovement(
            drug_id=db_batch.id, movement_type="RECEIVE",
            quantity_changed=item.quantity,
            reason=f"Batch {item.batch_number} received from {supplier_name}",
            user_id=current_user.id
        ))

        if product.is_controlled:
            db.add(DDARegister(
                drug_id=db_batch.id,
                user_id=current_user.id,
                entry_type="IN",
                person_entity_name=supplier_name,
                prescription_invoice_ref=f"BATCH-{item.batch_number}",
                quantity_in=item.quantity,
                balance_after=db_batch.quantity,
                batch_number=item.batch_number,
                remarks=f"Supplied by {supplier_name}"
            ))

        db.commit()
        db_batch.brand_name = product.brand_name
        db_batch.supplier_name = supplier_name
        return db_batch
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/", response_model=List[DrugSchema])
def view_inventory(db: Session = Depends(get_db)):
    batches = db.query(Drug).options(
        joinedload(Drug.product),
        joinedload(Drug.supplier_rel)
    ).all()

    for b in batches:
        b.brand_name = b.product.brand_name
        b.is_controlled = b.product.is_controlled
        b.is_pom = b.product.is_pom
        b.supplier_name = b.supplier_rel.name if b.supplier_rel else "N/A"
        b.reorder_level = b.product.reorder_level

    return batches

# --- SALES ENDPOINTS ---


@router.post("/bulk-sell")
def bulk_sell_stock(req: BulkSaleRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    log = logger.bind(request_id=str(uuid.uuid4()), user=current_user.username)
    total_amount = 0.0
    items_for_pdf = []

    try:
        receipt_no = f"RCPT-{uuid.uuid4().hex[:6].upper()}"
        new_trans = SalesTransaction(
            receipt_number=receipt_no, patient_name=req.client_name, total_amount=0, user_id=current_user.id)
        db.add(new_trans)
        db.flush()

        for item in req.items:
            batch = db.query(Drug).options(
                joinedload(Drug.product)).get(item.batch_id)
            if not batch or batch.quantity < item.quantity:
                raise HTTPException(
                    status_code=400, detail="Insufficient stock")

            line_total = float(batch.unit_price * item.quantity)
            total_amount += line_total
            items_for_pdf.append({"name": batch.product.brand_name, "qty": item.quantity, "price": float(
                batch.unit_price), "subtotal": line_total})

            db.add(SaleItem(transaction_id=new_trans.id, drug_id=batch.id,
                   quantity=item.quantity, unit_price=batch.unit_price, subtotal=line_total))
            batch.quantity -= item.quantity
            db.add(StockMovement(drug_id=batch.id, movement_type="DISPENSE", quantity_changed=-
                   item.quantity, reason=f"Sale {receipt_no}", user_id=current_user.id))

            if batch.product.is_controlled:
                db.add(DDARegister(
                    drug_id=batch.id, user_id=current_user.id, entry_type="OUT",
                    person_entity_name=req.client_name, prescription_invoice_ref=receipt_no,
                    quantity_out=item.quantity, balance_after=batch.quantity,
                    batch_number=batch.batch_number, remarks=f"Prescriber: {req.prescriber_name or 'N/A'}"
                ))

        if req.prescriber_name or req.patient_age:
            db.add(PrescriptionDetail(transaction_id=new_trans.id, patient_age=req.patient_age, patient_sex=req.patient_sex,
                   prescriber_name=req.prescriber_name, medical_institution=req.medical_institution, dosage_instructions=req.dosage_instructions))

        new_trans.total_amount = total_amount
        db.commit()
        return StreamingResponse(generate_receipt_pdf({"receipt_number": receipt_no, "client_name": req.client_name, "total_amount": total_amount, "items": items_for_pdf, "date": datetime.now().strftime("%Y-%m-%d %H:%M"), "served_by": current_user.username}), media_type="application/pdf")
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

# --- DDA LEDGER ENDPOINT ---


@router.get("/dda-ledger", response_model=List[DDALedgerEntry])
def get_dda_ledger(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        dda_entries = (
            db.query(DDARegister)
            .join(Drug).join(Product)
            .options(joinedload(DDARegister.drug).joinedload(Drug.product), joinedload(DDARegister.user))
            .order_by(DDARegister.timestamp.desc()).all()
        )

        ledger = []
        for entry in dda_entries:
            qty = entry.quantity_in if entry.entry_type == "IN" else entry.quantity_out
            ledger.append({
                "timestamp": entry.timestamp,
                "brand_name": entry.drug.product.brand_name,
                "batch_number": entry.batch_number,
                "entry_type": "RECEIVE" if entry.entry_type == "IN" else "DISPENSE",
                "entity_name": entry.person_entity_name or "N/A",
                "ref_number": entry.prescription_invoice_ref or "---",
                "quantity": qty,
                "user_name": entry.user.username if entry.user else "System",
                "age": None,
                "prescriber": entry.remarks,
                "running_balance": entry.balance_after
            })
        return ledger
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# --- SUPPLIERS ---


@router.get("/suppliers/{supplier_id}", response_model=SupplierSchema)
def get_single_supplier(supplier_id: int, db: Session = Depends(get_db)):
    supplier = db.query(Supplier).get(supplier_id)
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return supplier


@router.get("/suppliers", response_model=List[SupplierSchema])
def get_suppliers(db: Session = Depends(get_db)):
    return db.query(Supplier).order_by(Supplier.name.asc()).all()


@router.post("/suppliers", response_model=SupplierSchema)
def add_supplier(data: SupplierCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(Supplier).filter(
        Supplier.name.ilike(data.name)).first()
    if existing:
        return existing
    db_supplier = Supplier(**data.model_dump())
    db.add(db_supplier)
    db.commit()
    db.refresh(db_supplier)
    return db_supplier


@router.put("/suppliers/{supplier_id}", response_model=SupplierSchema)
def update_supplier(
    supplier_id: int,
    data: SupplierCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    supplier = db.query(Supplier).get(supplier_id)
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    supplier.name = data.name
    supplier.contact_person = data.contact_person
    supplier.phone = data.phone
    supplier.email = data.email

    db.commit()
    db.refresh(supplier)
    return supplier


@router.delete("/suppliers/{supplier_id}")
def delete_supplier(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    supplier = db.query(Supplier).get(supplier_id)
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    # Safety Check: Prevent deletion if stock batches are linked to this supplier
    linked_stock = db.query(Drug).filter(
        Drug.supplier_id == supplier_id).first()
    if linked_stock:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete supplier; they are linked to existing stock batches."
        )

    db.delete(supplier)
    db.commit()
    return {"detail": "Supplier removed successfully"}

# --- GENERICS (MOLECULES) ---


@router.get("/generics", response_model=List[GenericDrugSchema])
def get_generics(db: Session = Depends(get_db)):
    return db.query(GenericDrug).order_by(GenericDrug.name.asc()).all()


@router.post("/generics", response_model=GenericDrugSchema)
def add_generic(data: GenericDrugCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(GenericDrug).filter(
        GenericDrug.name.ilike(data.name)).first()
    if existing:
        return existing
    db_generic = GenericDrug(**data.model_dump())
    db.add(db_generic)
    db.commit()
    db.refresh(db_generic)
    return db_generic


@router.get("/generics/{generic_id}", response_model=GenericDrugSchema)
def get_single_generic(generic_id: int, db: Session = Depends(get_db)):
    generic = db.query(GenericDrug).get(generic_id)
    if not generic:
        raise HTTPException(
            status_code=404, detail="Generic molecule not found")
    return generic


@router.put("/generics/{generic_id}", response_model=GenericDrugSchema)
def update_generic(generic_id: int, data: GenericDrugCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    generic = db.query(GenericDrug).get(generic_id)
    if not generic:
        raise HTTPException(
            status_code=404, detail="Generic molecule not found")

    generic.name = data.name
    generic.description = data.description
    db.commit()
    db.refresh(generic)
    return generic


@router.delete("/generics/{generic_id}")
def delete_generic(generic_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    generic = db.query(GenericDrug).get(generic_id)
    if not generic:
        raise HTTPException(
            status_code=404, detail="Generic molecule not found")

    has_products = db.query(Product).filter(
        Product.generic_id == generic_id).first()
    if has_products:
        raise HTTPException(
            status_code=400, detail="Cannot delete molecule; it is linked to active brand products.")

    db.delete(generic)
    db.commit()
    return {"detail": "Generic molecule deleted successfully"}

# --- PRODUCTS (BRANDS) ---


@router.get("/products", response_model=List[ProductSchema])
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).order_by(Product.brand_name.asc()).all()


@router.post("/products", response_model=ProductSchema)
def add_product(prod: ProductCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(Product).filter(
        Product.brand_name.ilike(prod.brand_name)).first()
    if existing:
        existing.reorder_level = prod.reorder_level
        existing.is_pom = prod.is_pom
        existing.is_controlled = prod.is_controlled
        db.commit()
        return existing

    db_prod = Product(**prod.model_dump())
    db.add(db_prod)
    db.commit()
    db.refresh(db_prod)
    return db_prod


@router.get("/products/{product_id}", response_model=ProductSchema)
def get_single_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Brand/Product not found")
    return product


@router.put("/products/{product_id}", response_model=ProductSchema)
def update_product(product_id: int, data: ProductCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    product = db.query(Product).get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Brand/Product not found")

    product.brand_name = data.brand_name
    product.generic_id = data.generic_id
    product.reorder_level = data.reorder_level
    product.is_pom = data.is_pom
    product.is_controlled = data.is_controlled

    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    product = db.query(Product).get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Brand/Product not found")

    # Optional: Check if stock exists for this brand before deleting
    has_stock = db.query(Drug).filter(Drug.product_id == product_id).first()
    if has_stock:
        raise HTTPException(
            status_code=400, detail="Cannot delete brand; active stock batches exist.")

    db.delete(product)
    db.commit()
    return {"detail": "Brand deleted successfully"}

# --- PDF & REPORTING ---


@router.get("/dda-ledger/download")
def download_dda_pdf(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_flexible)
):
    try:
        query = db.query(DDARegister).join(Drug).join(Product).options(
            joinedload(DDARegister.drug).joinedload(Drug.product),
            joinedload(DDARegister.user)
        )

        if start_date:
            query = query.filter(
                func.date(DDARegister.timestamp) >= start_date)
        if end_date:
            query = query.filter(func.date(DDARegister.timestamp) <= end_date)

        dda_entries = query.order_by(DDARegister.timestamp.desc()).all()
        ledger_data = []
        for entry in dda_entries:
            qty = entry.quantity_in if entry.entry_type == "IN" else entry.quantity_out
            ledger_data.append({
                "timestamp": entry.timestamp.strftime("%Y-%m-%d %H:%M"),
                "brand_name": entry.drug.product.brand_name,
                "batch_number": entry.batch_number,
                "entry_type": "RECEIVE" if entry.entry_type == "IN" else "DISPENSE",
                "entity_name": entry.person_entity_name,
                "ref_number": entry.prescription_invoice_ref or "N/A",
                "quantity": qty,
                "user_name": entry.user.username if entry.user else "System",
                "running_balance": entry.balance_after
            })

        pdf_buffer = generate_dda_pdf(ledger_data, str(
            start_date or "Start"), str(end_date or "End"))
        filename = f"DDA_Register_{date.today()}.pdf"
        return StreamingResponse(pdf_buffer, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename={filename}"})
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to generate PDF")


@router.get("/prescription-book")
def get_prescription_book(db: Session = Depends(get_db)):
    entries = db.query(SalesTransaction).options(joinedload(
        SalesTransaction.prescription_info)).filter(SalesTransaction.prescription_info != None).all()
    return [
        {
            "id": e.id,
            "date": e.timestamp,
            "receipt_number": e.receipt_number,
            "patient_name": e.patient_name,
            "age": e.prescription_info.patient_age if e.prescription_info else "N/A",
            "sex": e.prescription_info.patient_sex if e.prescription_info else "N/A",
            "prescriber": e.prescription_info.prescriber_name if e.prescription_info else "N/A",
            "institution": e.prescription_info.medical_institution if e.prescription_info else "N/A",
            "instructions": e.prescription_info.dosage_instructions if e.prescription_info else "",
            "drugs": ", ".join([item.drug.product.brand_name for item in e.items if item.drug])
        }
        for e in entries
    ]


@router.get("/prescription-book/download")
def download_prescription_pdf(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_flexible)
):
    try:
        query = db.query(SalesTransaction).join(PrescriptionDetail)
        if start_date:
            query = query.filter(
                func.date(SalesTransaction.date) >= start_date)
        if end_date:
            query = query.filter(func.date(SalesTransaction.date) <= end_date)

        results = query.order_by(SalesTransaction.date.desc()).all()
        pdf_data = []
        for tx in results:
            drugs_list = ", ".join(
                [it.drug.product.brand_name for it in tx.items])
            pdf_data.append({
                "date": tx.date.strftime("%Y-%m-%d"),
                "receipt_number": tx.receipt_number,
                "patient_name": tx.patient_name,
                "age_sex": f"{tx.prescription_detail.patient_age}/{tx.prescription_detail.patient_sex}",
                "prescriber": tx.prescription_detail.prescriber_name,
                "drugs": drugs_list,
                "instructions": tx.prescription_detail.dosage_instructions
            })

        from app.utils.prescription_pdf import generate_prescription_book_pdf
        pdf_buffer = generate_prescription_book_pdf(
            pdf_data, str(start_date or ""), str(end_date or ""))
        filename = f"Prescription_Book_{date.today()}.pdf"
        return StreamingResponse(pdf_buffer, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename={filename}"})
    except Exception as e:
        raise HTTPException(status_code=500, detail="Generation failed")


@router.get("/purchases/download")
def download_purchases_report(
    db: Session = Depends(get_db),
    token: str = Query(...),
    current_user: User = Depends(get_current_user_flexible)
):
    # 1. Admin-only restriction
    if current_user.role.lower() != "admin":
        raise HTTPException(
            status_code=403,
            detail="Access denied. Only administrators can generate valuation reports."
        )

    try:
        # Modern SQLAlchemy 2.0 select statement
        stmt = (
            select(Drug)
            .options(
                joinedload(Drug.product),
                joinedload(Drug.supplier_rel)
            )
        )

        # Execute and get results
        result = db.execute(stmt)
        batches = result.scalars().all()

        report_data = []
        total_valuation = 0

        for b in batches:
            row_total = b.buying_price * b.quantity
            total_valuation += row_total

            report_data.append({
                "Brand Name": b.product.brand_name if b.product else "Unknown",
                "Batch No.": b.batch_number,
                "Supplier": b.supplier_rel.name if b.supplier_rel else "N/A",
                "Expiry": str(b.expiry_date),
                "Qty": b.quantity,
                "Unit Cost": f"{b.buying_price:,.2f}",
                "Total Cost": f"{row_total:,.2f}"
            })

        # 2. Add the Valuation Totals Row
        report_data.append({
            "Brand Name": "TOTAL VALUATION",
            "Batch No.": "",
            "Supplier": "",
            "Expiry": "",
            "Qty": "",
            "Unit Cost": "",
            "Total Cost": f"KES {total_valuation:,.2f}"
        })

        # Generate PDF
        pdf_buffer = generate_pdf_report(
            report_data, title="Purchases & Inventory Valuation Report"
        )

        filename = f"Purchases_Valuation_{date.today()}.pdf"

        return StreamingResponse(
            pdf_buffer,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename={filename}",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )

    except Exception as e:
        logger.error(f"report_generation_failed: {str(e)}")
        raise HTTPException(
            status_code=500, detail="Failed to generate report")


@router.get("/audit/inventory/download")
def download_inventory_audit_pdf(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    # Ensure this dependency checks the 'token' query param if headers are missing
    current_user: User = Depends(get_current_user_flexible)
):
    if current_user.role.lower() != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")

    try:
        # 1. Use the correct Model name (StockMovement)
        stmt = (
            select(StockMovement)
            .join(StockMovement.drug)  # Explicit join helps avoid nulls
            .join(Drug.product)
            .options(
                joinedload(StockMovement.drug).joinedload(Drug.product),
                joinedload(StockMovement.user)
            )
        )

        # 2. Filter by date if provided
        if start_date:
            stmt = stmt.where(func.date(StockMovement.timestamp) >= start_date)
        if end_date:
            stmt = stmt.where(func.date(StockMovement.timestamp) <= end_date)

        stmt = stmt.order_by(StockMovement.timestamp.desc())

        # 3. Execute and SCALARS
        result = db.execute(stmt)
        movements = result.scalars().all()

        if not movements:
            # Return a simple PDF with a "No Data" message instead of failing
            return StreamingResponse(
                generate_audit_pdf(
                    [], title="Inventory Audit Log", subtitle="No records found"),
                media_type="application/pdf"
            )

        audit_data = []
        for m in movements:
            # 4. Safe navigation with defaults to prevent 'None' appearing in PDF
            brand = "N/A"
            if m.drug and m.drug.product:
                brand = m.drug.product.brand_name

            audit_data.append({
                "Date/Time": m.timestamp.strftime("%Y-%m-%d %H:%M") if m.timestamp else "N/A",
                "Item": brand,
                "Movement": m.movement_type or "UNKNOWN",
                "Change": f"+{m.quantity_changed}" if (m.quantity_changed or 0) > 0 else str(m.quantity_changed),
                "User": m.user.username if m.user else "System"
            })

        pdf_buffer = generate_audit_pdf(
            audit_data,
            title="Inventory Audit Log",
            subtitle=f"Period: {start_date or 'Beginning'} to {end_date or 'Today'}"
        )

        filename = f"Inventory_Audit_{date.today()}.pdf"
        return StreamingResponse(
            pdf_buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )

    except Exception as e:
        logger.error(f"audit_pdf_error: {str(e)}")
        raise HTTPException(
            status_code=500, detail=f"Internal Error: {str(e)}")
