// ============================================================
// backupExport.js — dumps everything in the app (customers,
// projects, time entries, invoices + their line items, settings)
// into one .xlsx workbook, one sheet per data type. Meant as a
// human-readable, non-JSON backup format alongside the app's own
// data/ folder — something you can open in Excel/Sheets/Numbers,
// store wherever you like, or hand to someone else without them
// needing this app at all.
//
// Uses the vendored SheetJS build (lib/xlsx.core.min.js, loaded as
// a plain <script> — see index.html) rather than a CDN, same
// reasoning as jsPDF: works offline, no network dependency.
// ============================================================
import { getCustomers, getAllProjects, getTimeEntries, getInvoices, getCustomer, getProject, getSettings } from "./store.js";

function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

export function downloadDataBackup() {
  const XLSX = window.XLSX;
  if (!XLSX) throw new Error("Spreadsheet library didn't load — check that lib/xlsx.core.min.js is present.");
  const { utils, writeFile } = XLSX;
  const wb = utils.book_new();

  // Archived customers/projects are included — this is a full backup, not
  // just what's currently active.
  const customers = getCustomers({ includeArchived: true });
  const projects = getAllProjects({ includeArchived: true });
  const timeEntries = getTimeEntries();
  const invoices = getInvoices();

  utils.book_append_sheet(wb, utils.json_to_sheet(customers.map((c) => ({
    ID: c.id,
    Name: c.name,
    Contact: c.contactName,
    Email: c.email,
    Phone: c.phone,
    Address: c.address,
    "Hourly Rate": c.hourlyRate,
    Currency: c.currency,
    "Payment Terms (days)": c.paymentTermsDays ?? "",
    Notes: c.notes,
    Archived: c.archived ? "Yes" : "No",
    "Created At": c.createdAt,
    "Updated At": c.updatedAt,
  }))), "Customers");

  utils.book_append_sheet(wb, utils.json_to_sheet(projects.map((p) => ({
    ID: p.id,
    Customer: getCustomer(p.customerId)?.name || "(deleted customer)",
    "Customer ID": p.customerId,
    Name: p.name,
    Description: p.description,
    Archived: p.archived ? "Yes" : "No",
    "Created At": p.createdAt,
    "Updated At": p.updatedAt,
  }))), "Projects");

  utils.book_append_sheet(wb, utils.json_to_sheet(timeEntries.map((t) => ({
    ID: t.id,
    Customer: getCustomer(t.customerId)?.name || "(deleted customer)",
    Project: getProject(t.projectId)?.name || "(deleted project)",
    Date: t.date,
    Hours: t.hours,
    Rate: t.rate,
    Billable: t.billable === false ? "No" : "Yes",
    Category: t.category,
    Description: t.description,
    Status: t.status,
    "Invoice ID": t.invoiceId || "",
    "Created At": t.createdAt,
    "Updated At": t.updatedAt,
  }))), "Time Entries");

  utils.book_append_sheet(wb, utils.json_to_sheet(invoices.map((inv) => ({
    ID: inv.id,
    "Invoice Number": inv.invoiceNumber,
    Customer: inv.customerName,
    Status: inv.status,
    "Issue Date": inv.issueDate,
    "Due Date": inv.dueDate,
    "Paid Date": inv.paidDate || "",
    Currency: inv.currency,
    Subtotal: inv.subtotal,
    Total: inv.total,
    Notes: inv.notes,
    "Created At": inv.createdAt,
    "Updated At": inv.updatedAt,
  }))), "Invoices");

  // Line items live nested inside each invoice in the JSON — flattened
  // into their own sheet here since a spreadsheet cell can't hold a list.
  const lineItems = [];
  for (const inv of invoices) {
    for (const li of inv.lineItems || []) {
      lineItems.push({
        "Invoice Number": inv.invoiceNumber,
        "Invoice ID": inv.id,
        Date: li.date,
        Project: li.projectName,
        Category: li.category,
        Description: li.description,
        Hours: li.hours,
        Rate: li.rate,
        Amount: li.amount,
      });
    }
  }
  utils.book_append_sheet(wb, utils.json_to_sheet(lineItems), "Invoice Line Items");

  // Settings as Field/Value rows, not a sheet of its own columns — it's
  // one object, not a list. logoDataUrl is skipped: it's a multi-KB
  // base64 blob, meaningless pasted into a spreadsheet cell.
  const settings = getSettings();
  const settingsRows = Object.entries(settings)
    .filter(([key]) => key !== "logoDataUrl")
    .map(([key, value]) => ({
      Field: key,
      Value: Array.isArray(value) ? value.join(", ") : String(value ?? ""),
    }));
  utils.book_append_sheet(wb, utils.json_to_sheet(settingsRows), "Settings");

  writeFile(wb, `billing-backup-${todayStamp()}.xlsx`);
}
