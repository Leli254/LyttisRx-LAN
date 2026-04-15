# app/utils/reports.py
import io
import pandas as pd
from datetime import datetime
from reportlab.lib.pagesizes import letter, landscape
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet


def generate_excel_report(data):
    output = io.BytesIO()
    df = pd.DataFrame(data)
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='Sales Report')
        ws = writer.sheets['Sales Report']
        for idx, col in enumerate(df.columns):
            # Calculate width based on content
            max_len = max(df[col].astype(str).map(len).max(), len(col)) + 2
            ws.column_dimensions[chr(65 + idx)].width = max_len
    output.seek(0)
    return output


def generate_receipt_pdf(data, title="Report"):
    output = io.BytesIO()
    doc = SimpleDocTemplate(output, pagesize=landscape(letter),
                            rightMargin=20, leftMargin=20, topMargin=30, bottomMargin=20)
    elements = []
    styles = getSampleStyleSheet()

    elements.append(Paragraph(title, styles['Title']))
    elements.append(Paragraph(
        f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", styles['Normal']))
    elements.append(Spacer(1, 15))

    if data:
        cols = list(data[0].keys())
        table_data = [cols] + [[str(row[c]) for c in cols] for row in data]

        num_cols = len(cols)
        if num_cols == 7:
            # Optimized for: Brand, Batch, Supplier, Expiry, Qty, Unit, Total
            widths = [140, 80, 140, 90, 60, 110, 130]
        else:
            widths = [750 / num_cols] * num_cols

        t = Table(table_data, colWidths=widths)

        style = [
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e293b')),  # Dark Slate
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1),
             [colors.whitesmoke, colors.white]),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]

        # Right-align numeric columns
        if num_cols == 7:
            style.append(('ALIGN', (4, 0), (6, -1), 'RIGHT'))

        # Check for Totals Row (assuming the first column of the last row is 'TOTALS')
        if str(data[-1].get(cols[0])).upper() == "TOTALS":
            style.extend([
                ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#f8fafc')),
                ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
                ('LINEABOVE', (0, -1), (-1, -1), 1.5, colors.black),
                # Green text for valuation
                ('TEXTCOLOR', (0, -1), (-1, -1), colors.HexColor('#059669')),
            ])

        t.setStyle(TableStyle(style))
        elements.append(t)

    doc.build(elements)
    output.seek(0)
    return output


def generate_audit_pdf(data, title="Audit Report", subtitle=""):
    output = io.BytesIO()
    # Updated to match the margin and setup of your working generate_pdf_report
    doc = SimpleDocTemplate(output, pagesize=landscape(letter),
                            rightMargin=20, leftMargin=20, topMargin=30, bottomMargin=20)
    elements = []
    styles = getSampleStyleSheet()

    # Title & Metadata
    elements.append(Paragraph(title, styles['Title']))
    if subtitle:
        elements.append(Paragraph(subtitle, styles['Normal']))

    # Adding a generation timestamp just like the working report
    elements.append(Paragraph(
        f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", styles['Normal']))
    elements.append(Spacer(1, 15))

    if data and len(data) > 0:
        # Extract headers dynamically
        cols = list(data[0].keys())

        # Construct table data with safe string conversion
        table_data = [cols]  # Header row
        for row in data:
            table_data.append([str(row.get(c, "")) for c in cols])

        # FIX: Calculate widths dynamically based on number of columns
        # landscape letter is ~792 points wide; 750 provides a safe margin
        num_cols = len(cols)
        widths = [750 / num_cols] * num_cols

        t = Table(table_data, colWidths=widths)

        # Style updated to match the Slate/Whitesmoke theme of generate_pdf_report
        style = [
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e293b')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1),
             [colors.whitesmoke, colors.white]),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]

        t.setStyle(TableStyle(style))
        elements.append(t)
    else:
        # Fallback if no data is passed
        elements.append(Spacer(1, 20))
        elements.append(
            Paragraph("No records found for the selected period.", styles['Italic']))

    doc.build(elements)
    output.seek(0)
    return output


def generate_pdf_report(data, title="Pharmacy Sales Report"):
    """
    Generates a professional PDF report with high-contrast headers 
    and zebra-striped rows for better readability.
    """
    output = io.BytesIO()
    doc = SimpleDocTemplate(
        output,
        pagesize=landscape(letter),
        rightMargin=20,
        leftMargin=20,
        topMargin=30,
        bottomMargin=20
    )
    elements = []
    styles = getSampleStyleSheet()

    # Add Title and Metadata
    elements.append(Paragraph(title, styles['Title']))
    elements.append(Paragraph(
        f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        styles['Normal']
    ))
    elements.append(Spacer(1, 20))

    if data:
        # Extract columns from the first dictionary in the list
        cols = list(data[0].keys())
        table_data = [cols] + [[str(row.get(c, ""))
                                for c in cols] for row in data]

        # Calculate dynamic widths based on landscape letter size (approx 750 points)
        num_cols = len(cols)
        widths = [750 / num_cols] * num_cols

        t = Table(table_data, colWidths=widths, repeatRows=1)

        # Apply Professional Styling
        style = [
            # Header Row Styling (Match the Dashboard Dark Theme)
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e293b')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 11),

            # Grid and Cell Styling
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1),
             [colors.whitesmoke, colors.white]),
            ('FONTSIZE', (0, 1), (-1, -1), 10),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
        ]

        # Check for the "TOTALS" row at the end to style it differently
        if str(data[-1].get(cols[0])).upper() == "TOTALS":
            last_row = len(table_data) - 1
            style.extend([
                ('BACKGROUND', (0, last_row),
                 (-1, last_row), colors.HexColor('#f1f5f9')),
                ('FONTNAME', (0, last_row), (-1, last_row), 'Helvetica-Bold'),
                ('LINEABOVE', (0, last_row), (-1, last_row), 1, colors.black),
                ('TEXTCOLOR', (0, last_row), (-1, last_row),
                 colors.HexColor('#0f172a')),
            ])

        t.setStyle(TableStyle(style))
        elements.append(t)
    else:
        elements.append(
            Paragraph("No data available for the selected period.", styles['Italic']))

    doc.build(elements)
    output.seek(0)
    return output
