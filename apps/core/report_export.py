"""CSV and multi-page PDF export for Content Club reports."""

from __future__ import annotations

import csv
from io import StringIO


def csv_bytes(report: dict) -> bytes:
    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["Content Club", report["title"], report["owner"], report["period"]])
    if report.get("demo"):
        writer.writerow(["DEMO REPORT", "Not a production financial statement"])
    writer.writerow(["ID", "Name", "Status", "Date", "Amount", "Received", "Outstanding"])
    for row in report["rows"]:
        writer.writerow([
            row.get("id", ""),
            row.get("name", ""),
            row.get("status", ""),
            row.get("date", ""),
            row.get("amount", ""),
            row.get("received", ""),
            row.get("outstanding", ""),
        ])
    totals = report["totals"]
    writer.writerow(["Totals", totals.get("records", ""), "", "", totals.get("billed", ""), totals.get("received", ""), totals.get("outstanding", "")])
    return buffer.getvalue().encode("utf-8")


def _pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")[:110]


def _page_stream(lines: list[str]) -> bytes:
    content = ["BT", "/F1 10 Tf", "40 760 Td"]
    for index, line in enumerate(lines):
        if index:
            content.append("0 -14 Td")
        content.append(f"({_pdf_escape(line)}) Tj")
    content.append("ET")
    return "\n".join(content).encode("latin-1", "replace")


def build_report_pdf(pages: list[list[str]]) -> bytes:
    objects: list[bytes] = []
    page_ids = []
    next_id = 3
    content_ids = []
    for _ in pages:
        page_ids.append(next_id)
        content_ids.append(next_id + 1)
        next_id += 2
    font_id = next_id
    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects.append(b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n")
    objects.append(f"2 0 obj << /Type /Pages /Kids [{kids}] /Count {len(pages)} >> endobj\n".encode())
    for page_id, content_id, lines in zip(page_ids, content_ids, pages):
        stream = _page_stream(lines)
        objects.append(
            f"{page_id} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents {content_id} 0 R /Resources << /Font << /F1 {font_id} 0 R >> >> >> endobj\n".encode()
        )
        objects.append(f"{content_id} 0 obj << /Length {len(stream)} >> stream\n".encode() + stream + b"\nendstream endobj\n")
    objects.append(f"{font_id} 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n".encode())
    output = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(output))
        output.extend(obj)
    xref = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode())
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode())
    output.extend(f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(output)


def pdf_bytes(report: dict) -> bytes:
    header = [
        "Content Club by Urban Nexus",
        report["title"],
        report["owner"],
        f"Period: {report['period']}",
        f"Generated: {report['generated']}",
    ]
    if report.get("demo"):
        header.append("DEMO REPORT - not a production financial statement")
    header.append("ID | Name | Status | Date | Amount | Received | Outstanding")
    body = [
        f"{row.get('id','')} | {row.get('name','')} | {row.get('status','')} | {row.get('date','')} | {row.get('amount','')} | {row.get('received','')} | {row.get('outstanding','')}"
        for row in report["rows"]
    ]
    totals = report["totals"]
    footer = [
        f"Records: {totals.get('records', 0)}",
        f"Billed: {totals.get('billed', '0')}  Received: {totals.get('received', '0')}  Outstanding: {totals.get('outstanding', '0')}",
    ]
    lines = header + body + footer
    chunks = [lines[i:i + 42] for i in range(0, len(lines), 42)] or [[]]
    pages = []
    for index, chunk in enumerate(chunks, start=1):
        pages.append(chunk + [f"Page {index} of {len(chunks)}"])
    return build_report_pdf(pages)
