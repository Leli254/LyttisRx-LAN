# app/routers/sales_router.py
from typing import Annotated, List
from datetime import date
from fastapi import APIRouter, Depends, Query, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

# Internal Imports
from app.database.db import get_db
from app.models.user import User
from app.models.sales import SalesTransaction, SaleItem
from app.models.stock import Drug, Product
from app.dependencies.auth import get_current_user  # Standard user dependency
from app.utils.reports import generate_excel_report, generate_pdf_report, generate_receipt_pdf

router = APIRouter(tags=["Sales"])

# --- ENDPOINTS ---


@router.get("/my-sales")
def get_personal_sales(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
    start_date: date = Query(None),
    end_date: date = Query(None)
):
    # Base response structure
    response_data = {
        "revenue": 0.0,
        "transaction_count": 0,
        "chart_data": [],
        "records": []
    }

    try:
        query = db.query(SalesTransaction).filter(
            SalesTransaction.user_id == current_user.id)

        if start_date:
            query = query.filter(
                SalesTransaction.timestamp >= f"{start_date} 00:00:00")
        if end_date:
            query = query.filter(
                SalesTransaction.timestamp <= f"{end_date} 23:59:59")

        transactions = query.order_by(SalesTransaction.timestamp.desc()).all()

        if transactions:
            response_data["revenue"] = float(
                sum(t.total_amount for t in transactions))
            response_data["transaction_count"] = len(transactions)
            response_data["records"] = transactions

            # Chart Logic
            chart_query = db.query(
                func.date(SalesTransaction.timestamp).label("date"),
                func.sum(SalesTransaction.total_amount).label("sales")
            ).filter(SalesTransaction.user_id == current_user.id)

            # Apply same filters to chart
            if start_date:
                chart_query = chart_query.filter(
                    SalesTransaction.timestamp >= f"{start_date} 00:00:00")
            if end_date:
                chart_query = chart_query.filter(
                    SalesTransaction.timestamp <= f"{end_date} 23:59:59")

            chart_results = chart_query.group_by(
                func.date(SalesTransaction.timestamp)).all()
            response_data["chart_data"] = [
                {"date": str(r.date), "sales": float(r.sales)} for r in chart_results]

        return response_data  # Always return the full dictionary

    except Exception as e:
        print(f"Error in my-sales: {e}")
        return response_data  # Return empty defaults on error

# Removed /admin prefix so all users can hit this for dashboard tiles
@router.get("/overview")
def get_sales_overview(
    db: Session = Depends(get_db),
    user_id: int = Query(None),
    start_date: date = Query(None),
    end_date: date = Query(None)
):
    """
    Dashboard Overview: Global, role-agnostic analytics endpoint.
    Returns high-level financial data (revenue, profit, trend, top products)
    without filtering by the currently logged-in user.
    """
    tx_query = db.query(SalesTransaction.id)
    if user_id:
        tx_query = tx_query.filter(SalesTransaction.user_id == user_id)
    if start_date:
        tx_query = tx_query.filter(
            func.date(SalesTransaction.timestamp) >= start_date)
    if end_date:
        tx_query = tx_query.filter(
            func.date(SalesTransaction.timestamp) <= end_date)

    tx_ids = [t.id for t in tx_query.all()]

    # Graceful handling for tiles if no data exists
    if not tx_ids:
        return {
            "revenue": 0.0,
            "profit": 0.0,
            "transaction_count": 0,
            "chart_data": [],
            "pie_data": []
        }

    # 1. Financial Totals (Revenue vs Profit)
    stats = db.query(
        func.sum(SaleItem.subtotal).label("revenue"),
        func.sum((SaleItem.unit_price - Drug.buying_price)
                 * SaleItem.quantity).label("profit")
    ).join(Drug, SaleItem.drug_id == Drug.id).filter(SaleItem.transaction_id.in_(tx_ids)).first()

    # 2. Global Revenue Trend
    trend = db.query(
        func.date(SalesTransaction.timestamp).label("date"),
        func.sum(SalesTransaction.total_amount).label("sales")
    ).filter(SalesTransaction.id.in_(tx_ids)).group_by(func.date(SalesTransaction.timestamp)).all()

    # 3. Top 5 Profitable Products (Pie Chart)
    pie = db.query(
        Product.brand_name.label("name"),
        func.sum((SaleItem.unit_price - Drug.buying_price)
                 * SaleItem.quantity).label("value")
    ).join(Drug, SaleItem.drug_id == Drug.id).join(Product, Drug.product_id == Product.id)\
     .filter(SaleItem.transaction_id.in_(tx_ids)).group_by(Product.brand_name)\
     .order_by(func.sum((SaleItem.unit_price - Drug.buying_price) * SaleItem.quantity).desc()).limit(5).all()

    return {
        "revenue": float(stats.revenue or 0.0),
        "profit": float(stats.profit or 0.0),
        "transaction_count": len(tx_ids),
        "chart_data": [{"date": str(d.date), "sales": float(d.sales)} for d in trend],
        "pie_data": [{"name": p.name, "value": float(p.value)} for p in pie]
    }


@router.get("/export-report")
def export_sales_report(
    format: str,
    # Changed to get_current_user
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
    user_id: int = Query(None),
    start_date: date = Query(None),
    end_date: date = Query(None)
):
    """
    Generates downloadable reports. Accessible by all staff for performance reviews.
    """
    try:
        # Eager Load everything to prevent DetachedInstanceError in the report loop
        query = db.query(SalesTransaction).options(
            joinedload(SalesTransaction.user),
            joinedload(SalesTransaction.items).joinedload(
                SaleItem.drug).joinedload(Drug.product)
        )

        if user_id:
            query = query.filter(SalesTransaction.user_id == user_id)
        if start_date:
            query = query.filter(
                func.date(SalesTransaction.timestamp) >= start_date)
        if end_date:
            query = query.filter(
                func.date(SalesTransaction.timestamp) <= end_date)

        transactions = query.order_by(SalesTransaction.timestamp.desc()).all()

        report_data = []
        grand_revenue, grand_profit = 0.0, 0.0

        for tx in transactions:
            tx_rev = float(tx.total_amount or 0)
            # Safe calculation in case drug reference is missing
            tx_prof = sum((float(
                i.unit_price) - float(i.drug.buying_price if i.drug else 0)) * i.quantity for i in tx.items)

            grand_revenue += tx_rev
            grand_profit += tx_prof

            report_data.append({
                "Date": tx.timestamp.strftime("%Y-%m-%d %H:%M"),
                "Receipt #": tx.receipt_number,
                "Patient": tx.patient_name or "Walk-in",
                "Staff": tx.user.username if tx.user else "System",
                "Revenue": round(tx_rev, 2),
                "Profit": round(tx_prof, 2)
            })

        # Append Totals Row
        if report_data:
            report_data.append({
                "Date": "TOTALS",
                "Receipt #": f"{len(transactions)} Sales",
                "Patient": "-",
                "Staff": "-",
                "Revenue": round(grand_revenue, 2),
                "Profit": round(grand_profit, 2)
            })
        else:
            report_data = [{"Message": "No data found for the selected range"}]

        if format == "excel":
            file_out = generate_excel_report(report_data)
            m_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            filename = f"Sales_Report_{date.today()}.xlsx"
        else:
            file_out = generate_pdf_report(
                report_data, title="Pharmacy Sales & Profit Audit")
            m_type = "application/pdf"
            filename = f"Sales_Report_{date.today()}.pdf"

        return StreamingResponse(
            file_out,
            media_type=m_type,
            headers={
                "Content-Disposition": f"attachment; filename={filename}",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )

    except Exception as e:
        print(f"REPORT EXPORT ERROR: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate report."
        )


@router.get("/receipt/{transaction_id}")
def get_receipt_by_id(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tx = db.query(SalesTransaction).options(
        joinedload(SalesTransaction.items).joinedload(
            SaleItem.drug).joinedload(Drug.product)
    ).get(transaction_id)

    if not tx:
        raise HTTPException(status_code=404, detail="Receipt not found")

    items_for_pdf = [
        {
            "name": i.drug.product.brand_name,
            "qty": i.quantity,
            "price": float(i.unit_price),
            "subtotal": float(i.subtotal)
        } for i in tx.items
    ]

    receipt_data = {
        "receipt_number": tx.receipt_number,
        "client_name": tx.patient_name or "Walk-in",
        "total_amount": float(tx.total_amount),
        "items": items_for_pdf,
        "date": tx.timestamp.strftime("%Y-%m-%d %H:%M"),
        "served_by": tx.user.username if tx.user else "System"
    }

    return StreamingResponse(
        generate_receipt_pdf(receipt_data),
        media_type="application/pdf"
    )
