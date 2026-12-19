import PDFDocument from "pdfkit";

export type ReportPayload = {
  title: string;
  owner: string;
  period: string;
  demo: boolean;
  rows: Array<Record<string, string>>;
  totals: Record<string, string | number>;
};

export function csvBytes(report: ReportPayload): Buffer {
  const lines = [
    ["Content Club", report.title, report.owner, report.period].join(","),
  ];
  if (report.demo) lines.push("DEMO REPORT,Not a production financial statement");
  lines.push("ID,Name,Status,Date,Amount,Received,Outstanding");
  for (const row of report.rows) {
    lines.push([row.id, row.name, row.status, row.date, row.amount || "", row.received || "", row.outstanding || ""].map(csvCell).join(","));
  }
  lines.push(["Totals", String(report.totals.records ?? ""), "", "", String(report.totals.billed ?? ""), String(report.totals.received ?? ""), String(report.totals.outstanding ?? "")].join(","));
  return Buffer.from(lines.join("\n"), "utf8");
}

function csvCell(value: string) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function pdfBytes(report: ReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk as Buffer));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.fontSize(16).text(report.title);
    doc.fontSize(10).text(`${report.owner} · ${report.period}`);
    if (report.demo) doc.text("DEMO REPORT — Not a production financial statement");
    doc.moveDown();
    for (const row of report.rows) {
      doc.text(`${row.id}  ${row.name}  ${row.status}  ${row.date}  ${row.amount || ""}`);
    }
    doc.moveDown();
    doc.text(`Records: ${report.totals.records ?? 0}`);
    doc.text(`Billed: ${report.totals.billed ?? ""}  Received: ${report.totals.received ?? ""}  Outstanding: ${report.totals.outstanding ?? ""}`);
    doc.end();
  });
}

export function invoicePdf(payment: {
  publicId: string;
  clientName: string;
  amount: string;
  gstAmount: string;
  amountReceived: string;
  status: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk as Buffer));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.fontSize(18).text("Content Club invoice");
    doc.fontSize(11).text("Urban Nexus");
    doc.fontSize(10).text("DEMO — NOT A TAX INVOICE");
    doc.moveDown();
    doc.text(`Invoice: ${payment.publicId}`);
    doc.text(`Client: ${payment.clientName}`);
    doc.text(`Amount: ₹${payment.amount}`);
    doc.text(`GST: ₹${payment.gstAmount}`);
    doc.text(`Received: ₹${payment.amountReceived}`);
    doc.text(`Status: ${payment.status}`);
    doc.text("Payment is recorded manually. No online payment was taken.");
    doc.end();
  });
}
