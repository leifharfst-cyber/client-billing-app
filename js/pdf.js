import { getSettings } from "./store.js";
import { formatMoney, groupLineItemsByCategory } from "./ids.js";

export function downloadInvoicePdf(invoice, { expanded = false } = {}) {
  const settings = getSettings();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "pt" });

  const marginX = 40;
  let y = 50;

  if (settings.logoDataUrl) {
    try {
      doc.addImage(settings.logoDataUrl, "PNG", marginX, y - 20, 0, 40);
    } catch {
      // Non-PNG logos (e.g. JPEG) can fail addImage with an explicit format;
      // silently skip rather than blocking PDF generation over a logo.
    }
  }

  doc.setFontSize(20);
  doc.text("INVOICE", 555 - marginX, y, { align: "right" });

  y += 20;
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(invoice.invoiceNumber, 555 - marginX, y, { align: "right" });
  y += 14;
  doc.text(`Issued: ${invoice.issueDate}`, 555 - marginX, y, { align: "right" });
  y += 14;
  doc.text(`Due: ${invoice.dueDate}`, 555 - marginX, y, { align: "right" });
  if (invoice.status === "paid") {
    y += 14;
    doc.setTextColor(22, 163, 74);
    doc.text(`PAID${invoice.paidDate ? " " + invoice.paidDate : ""}`, 555 - marginX, y, { align: "right" });
  }

  y = 90;
  doc.setTextColor(20);
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text(settings.businessName || "", marginX, y);
  doc.setFont(undefined, "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);
  const businessLines = [
    ...(settings.businessAddress || "").split("\n"),
    settings.businessEmail,
    settings.businessPhone,
  ].filter(Boolean);
  businessLines.forEach((line, i) => doc.text(line, marginX, y + 14 + i * 12));

  y = 150;
  doc.setDrawColor(220);
  doc.line(marginX, y, 555, y);

  y += 24;
  doc.setFontSize(9);
  doc.setTextColor(130);
  doc.text("BILL TO", marginX, y);
  y += 14;
  doc.setFontSize(11);
  doc.setTextColor(20);
  doc.setFont(undefined, "bold");
  doc.text(invoice.customerName || "", marginX, y);
  doc.setFont(undefined, "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);
  (invoice.customerAddress || "").split("\n").filter(Boolean).forEach((line, i) => doc.text(line, marginX, y + 14 + i * 12));

  let head, rows, columnStyles;
  if (expanded) {
    head = ["Date", "Project", "Category", "Description", "Hours", "Rate", "Amount"];
    rows = invoice.lineItems.map((li) => [
      li.date,
      li.projectName,
      li.category || "",
      li.description || "",
      li.hours.toFixed(2),
      formatMoney(li.rate, invoice.currency),
      formatMoney(li.amount, invoice.currency),
    ]);
    columnStyles = { 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } };
  } else {
    head = ["Category", "Hours", "Rate", "Amount"];
    rows = groupLineItemsByCategory(invoice.lineItems).map((row) => [
      row.category,
      row.hours.toFixed(2),
      formatMoney(invoice.hourlyRate, invoice.currency),
      formatMoney(row.amount, invoice.currency),
    ]);
    columnStyles = { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } };
  }

  doc.autoTable({
    startY: 220,
    margin: { left: marginX, right: marginX },
    head: [head],
    body: rows,
    headStyles: { fillColor: [37, 99, 235] },
    columnStyles,
    styles: { fontSize: 9 },
  });

  let finalY = doc.lastAutoTable.finalY + 20;
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text(`Total: ${formatMoney(invoice.total, invoice.currency)}`, 555 - marginX, finalY, { align: "right" });

  if (invoice.notes) {
    finalY += 30;
    doc.setFont(undefined, "normal");
    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text("Notes", marginX, finalY);
    doc.text(doc.splitTextToSize(invoice.notes, 515 - marginX), marginX, finalY + 14);
  }

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
