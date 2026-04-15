import io
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet


def generate_dda_pdf(data, start_date, end_date):
    buffer = io.BytesIO()
    # Landscape A4 gives us more room for the 8 columns
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        rightMargin=30, leftMargin=30, topMargin=30, bottomMargin=30
    )

    elements = []
    styles = getSampleStyleSheet()

    # Title
    elements.append(
        Paragraph("DANGEROUS DRUGS REGISTER (DDA)", styles['Heading1']))

    # Subtitle with date range
    date_range = f"Period: {start_date} to {end_date}" if start_date and end_date else "Complete Audit Trail"
    elements.append(Paragraph(date_range, styles['Normal']))
    elements.append(Spacer(1, 15))

    # Table Header
    header = ["Date", "Medication", "Type", "Entity",
              "Ref No.", "Qty", "Balance", "User"]
    table_data = [header]

    # Populate Data
    for entry in data:
        table_data.append([
            entry.get("timestamp", "")[:10],
            f"{entry.get('brand_name', 'N/A')}\n({entry.get('batch_number', '---')})",
            entry.get("entry_type", ""),
            entry.get("entity_name", ""),
            entry.get("ref_number", "---"),
            str(entry.get("quantity", 0)),
            str(entry.get("running_balance", 0)),
            entry.get("user_name", "")
        ])

    # Column widths adjusted for Landscape (Total ~780 points)
    t = Table(table_data, colWidths=[
              70, 150, 70, 150, 100, 40, 60, 90], repeatRows=1)

    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.black),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        # Highlight Quantity column
        ('ALIGN', (5, 0), (6, -1), 'CENTER'),
    ]))

    elements.append(t)

    # Build and Reset Buffer
    doc.build(elements)
    buffer.seek(0)
    return buffer
