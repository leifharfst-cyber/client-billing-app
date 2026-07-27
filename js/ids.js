export function newId() {
  return crypto.randomUUID();
}

export function nowIso() {
  return new Date().toISOString();
}

export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromStr, toStr) {
  const a = new Date(fromStr + "T00:00:00");
  const b = new Date(toStr + "T00:00:00");
  return Math.round((b - a) / 86400000);
}

export function nextInvoiceNumber(settings) {
  const seq = settings.nextInvoiceSequence || 1;
  return (settings.invoiceNumberPrefix || "INV-") + String(seq).padStart(4, "0");
}

export function formatMoney(amount, currency) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD" }).format(amount || 0);
}

// Groups invoice line items by category for the "compressed" view/export.
// Entries with no category are bucketed as "Uncategorized" and sorted last.
export function groupLineItemsByCategory(lineItems) {
  const map = new Map();
  for (const li of lineItems) {
    const key = li.category || "Uncategorized";
    if (!map.has(key)) map.set(key, { category: key, hours: 0, amount: 0 });
    const bucket = map.get(key);
    bucket.hours += li.hours;
    bucket.amount += li.amount;
  }
  const rows = [...map.values()].map((r) => ({ ...r, amount: Math.round(r.amount * 100) / 100 }));
  rows.sort((a, b) => {
    if (a.category === "Uncategorized") return 1;
    if (b.category === "Uncategorized") return -1;
    return a.category.localeCompare(b.category);
  });
  return rows;
}
