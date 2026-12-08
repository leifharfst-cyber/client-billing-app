import { readJsonFile, writeJsonFile, ConflictError } from "./storage.js";
import { newId, nowIso, daysBetween, nextInvoiceNumber, effectiveRate } from "./ids.js";

const FILES = {
  customers: "customers.json",
  projects: "projects.json",
  timeEntries: "time-entries.json",
  invoices: "invoices.json",
  settings: "settings.json",
};

function defaultData(key) {
  if (key === "settings") {
    return {
      schemaVersion: 1,
      businessName: "",
      businessAddress: "",
      businessEmail: "",
      businessPhone: "",
      logoDataUrl: null,
      defaultCurrency: "USD",
      defaultPaymentTermsDays: 30,
      invoiceNumberPrefix: "INV-",
      nextInvoiceSequence: 1,
      workCategories: [],
      updatedAt: nowIso(),
    };
  }
  return { schemaVersion: 1, items: [] };
}

// cache[key] = { data, etag }
const cache = {};
let loaded = false;
let lastSyncedAt = null;

export function isLoaded() {
  return loaded;
}

export function getLastSyncedAt() {
  return lastSyncedAt;
}

export async function loadAll() {
  // Fetch all files in parallel — matters on a phone over OneDrive.
  await Promise.all(Object.keys(FILES).map(async (key) => {
    const { data, etag } = await readJsonFile(FILES[key]);
    if (data === null) {
      const initial = defaultData(key);
      const newEtag = await writeJsonFile(FILES[key], initial, null);
      cache[key] = { data: initial, etag: newEtag };
    } else {
      cache[key] = { data, etag };
    }
  }));
  loaded = true;
  lastSyncedAt = new Date();
}

async function persist(key) {
  const entry = cache[key];
  try {
    const newEtag = await writeJsonFile(FILES[key], entry.data, entry.etag);
    entry.etag = newEtag;
    lastSyncedAt = new Date();
  } catch (err) {
    if (err instanceof ConflictError) {
      // Re-fetch so the in-memory cache reflects reality, then let the
      // caller's change be lost — surface the conflict to the UI layer.
      const fresh = await readJsonFile(FILES[key]);
      cache[key] = { data: fresh.data ?? defaultData(key), etag: fresh.etag };
    }
    throw err;
  }
}

export async function refreshFromRemote() {
  await loadAll();
}

// ---------- Customers ----------

export function getCustomers({ includeArchived = false } = {}) {
  const items = cache.customers.data.items;
  return includeArchived ? items : items.filter((c) => !c.archived);
}

export function getCustomer(id) {
  return cache.customers.data.items.find((c) => c.id === id) || null;
}

export async function addCustomer(fields) {
  const customer = {
    id: newId(),
    name: fields.name || "",
    contactName: fields.contactName || "",
    email: fields.email || "",
    phone: fields.phone || "",
    address: fields.address || "",
    hourlyRate: Number(fields.hourlyRate) || 0,
    currency: fields.currency || cache.settings.data.defaultCurrency || "USD",
    paymentTermsDays: fields.paymentTermsDays === "" || fields.paymentTermsDays == null ? null : Number(fields.paymentTermsDays),
    notes: fields.notes || "",
    archived: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  cache.customers.data.items.push(customer);
  await persist("customers");
  return customer;
}

export async function updateCustomer(id, fields) {
  const c = getCustomer(id);
  if (!c) throw new Error("Customer not found");
  if ("paymentTermsDays" in fields) {
    fields = { ...fields, paymentTermsDays: fields.paymentTermsDays === "" || fields.paymentTermsDays == null ? null : Number(fields.paymentTermsDays) };
  }
  Object.assign(c, fields, { updatedAt: nowIso() });
  await persist("customers");
  return c;
}

export async function setCustomerArchived(id, archived) {
  return updateCustomer(id, { archived });
}

export async function deleteCustomer(id) {
  const hasProjects = cache.projects.data.items.some((p) => p.customerId === id);
  const hasTimeEntries = cache.timeEntries.data.items.some((t) => t.customerId === id);
  if (hasProjects || hasTimeEntries) {
    throw new Error("Can't delete a customer with projects or time entries. Archive it instead.");
  }
  cache.customers.data.items = cache.customers.data.items.filter((c) => c.id !== id);
  await persist("customers");
}

// ---------- Projects ----------

export function getProjectsForCustomer(customerId, { includeArchived = false } = {}) {
  const items = cache.projects.data.items.filter((p) => p.customerId === customerId);
  return includeArchived ? items : items.filter((p) => !p.archived);
}

export function getAllProjects({ includeArchived = false } = {}) {
  const items = cache.projects.data.items;
  return includeArchived ? items : items.filter((p) => !p.archived);
}

export function getProject(id) {
  return cache.projects.data.items.find((p) => p.id === id) || null;
}

export async function addProject(customerId, fields) {
  const project = {
    id: newId(),
    customerId,
    name: fields.name || "",
    description: fields.description || "",
    archived: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  cache.projects.data.items.push(project);
  await persist("projects");
  return project;
}

export async function updateProject(id, fields) {
  const p = getProject(id);
  if (!p) throw new Error("Project not found");
  Object.assign(p, fields, { updatedAt: nowIso() });
  await persist("projects");
  return p;
}

export async function setProjectArchived(id, archived) {
  return updateProject(id, { archived });
}

export async function deleteProject(id) {
  const hasTimeEntries = cache.timeEntries.data.items.some((t) => t.projectId === id);
  if (hasTimeEntries) {
    throw new Error("Can't delete a project with time entries. Archive it instead.");
  }
  cache.projects.data.items = cache.projects.data.items.filter((p) => p.id !== id);
  await persist("projects");
}

// ---------- Time Entries ----------

export function getTimeEntries({ customerId, projectId, status } = {}) {
  return cache.timeEntries.data.items.filter((t) => {
    if (customerId && t.customerId !== customerId) return false;
    if (projectId && t.projectId !== projectId) return false;
    if (status && t.status !== status) return false;
    return true;
  });
}

export function getTimeEntry(id) {
  return cache.timeEntries.data.items.find((t) => t.id === id) || null;
}

export async function addTimeEntry(fields) {
  const customer = getCustomer(fields.customerId);
  const entry = {
    id: newId(),
    customerId: fields.customerId,
    projectId: fields.projectId,
    date: fields.date,
    hours: Number(fields.hours) || 0,
    description: fields.description || "",
    category: fields.category || "",
    rate: fields.rate === "" || fields.rate == null ? (customer ? customer.hourlyRate || 0 : 0) : Number(fields.rate),
    billable: fields.billable !== false,
    status: "unbilled",
    invoiceId: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  cache.timeEntries.data.items.push(entry);
  await persist("timeEntries");
  return entry;
}

export async function updateTimeEntry(id, fields) {
  const t = getTimeEntry(id);
  if (!t) throw new Error("Time entry not found");
  if (t.status === "billed") {
    throw new Error("Can't edit a time entry that's already been billed.");
  }
  if ("rate" in fields) {
    fields = { ...fields, rate: fields.rate === "" || fields.rate == null ? 0 : Number(fields.rate) };
  }
  Object.assign(t, fields, { updatedAt: nowIso() });
  await persist("timeEntries");
  return t;
}

export async function deleteTimeEntry(id) {
  const t = getTimeEntry(id);
  if (!t) throw new Error("Time entry not found");
  if (t.status === "billed") {
    throw new Error("Can't delete a time entry that's already been billed.");
  }
  cache.timeEntries.data.items = cache.timeEntries.data.items.filter((x) => x.id !== id);
  await persist("timeEntries");
}

// ---------- Invoices ----------

export function getInvoices({ customerId, status } = {}) {
  return cache.invoices.data.items.filter((inv) => {
    if (customerId && inv.customerId !== customerId) return false;
    if (status && inv.status !== status) return false;
    return true;
  });
}

export function getInvoice(id) {
  return cache.invoices.data.items.find((inv) => inv.id === id) || null;
}

export function getSettings() {
  return cache.settings.data;
}

export async function updateSettings(fields) {
  Object.assign(cache.settings.data, fields, { updatedAt: nowIso() });
  await persist("settings");
  return cache.settings.data;
}

// Generates an invoice from a set of unbilled time entries belonging to one
// customer. Writes invoices.json, then settings.json (invoice-number
// counter), then time-entries.json (flip to billed) — three independent
// ETag-guarded writes, not an atomic transaction. If a later step fails
// after an earlier one succeeded, the caller is responsible for surfacing a
// retry path (see invoice-new.js) rather than this function unwinding it.
export async function generateInvoice({ customerId, timeEntryIds, issueDate, dueDate, notes }) {
  const customer = getCustomer(customerId);
  if (!customer) throw new Error("Customer not found");

  const entries = timeEntryIds.map((id) => getTimeEntry(id)).filter(Boolean);
  if (entries.length === 0) throw new Error("No time entries selected");
  if (entries.some((t) => t.billable === false)) {
    throw new Error("Can't invoice a time entry marked non-billable.");
  }

  const lineItems = entries.map((t) => {
    const project = getProject(t.projectId);
    const rate = effectiveRate(t, customer);
    const amount = Math.round(t.hours * rate * 100) / 100;
    return {
      timeEntryId: t.id,
      date: t.date,
      projectId: t.projectId,
      projectName: project ? project.name : "(deleted project)",
      description: t.description,
      category: t.category || "",
      hours: t.hours,
      rate,
      amount,
    };
  });
  const subtotal = Math.round(lineItems.reduce((sum, li) => sum + li.amount, 0) * 100) / 100;
  const totalHours = lineItems.reduce((sum, li) => sum + li.hours, 0);

  const invoice = {
    id: newId(),
    invoiceNumber: nextInvoiceNumber(cache.settings.data),
    customerId,
    customerName: customer.name,
    customerAddress: customer.address || "",
    status: "unpaid",
    issueDate,
    dueDate,
    paidDate: null,
    // Blended rate across all line items — line items themselves each carry
    // their own rate; this is only a headline figure for display.
    hourlyRate: totalHours > 0 ? Math.round((subtotal / totalHours) * 100) / 100 : customer.hourlyRate || 0,
    currency: customer.currency || cache.settings.data.defaultCurrency || "USD",
    lineItems,
    subtotal,
    total: subtotal,
    notes: notes || "",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  cache.invoices.data.items.push(invoice);
  await persist("invoices");

  try {
    cache.settings.data.nextInvoiceSequence = (cache.settings.data.nextInvoiceSequence || 1) + 1;
    await persist("settings");
    await markInvoiceEntriesBilled(invoice);
  } catch (err) {
    // The invoice itself was already saved successfully. Surface which
    // invoice needs finishing so the UI can offer a targeted retry instead
    // of leaving the user with an invoice whose hours still show unbilled.
    err.partialInvoiceId = invoice.id;
    throw err;
  }

  return invoice;
}

// Marks an invoice's line-item time entries as billed. Idempotent — safe to
// call again after a failed generateInvoice() finishes the invoice/settings
// writes but not this last step (see the catch block above).
async function markInvoiceEntriesBilled(invoice) {
  for (const li of invoice.lineItems) {
    const t = getTimeEntry(li.timeEntryId);
    if (t && t.status !== "billed") {
      t.status = "billed";
      t.invoiceId = invoice.id;
      t.updatedAt = nowIso();
    }
  }
  await persist("timeEntries");
}

// Call after generateInvoice() throws with a partialInvoiceId, once the
// underlying issue (network, conflict) is resolved. Finishes marking that
// invoice's time entries as billed; safe to call even if it partially ran.
export async function retryFinalizeInvoice(invoiceId) {
  const invoice = getInvoice(invoiceId);
  if (!invoice) throw new Error("Invoice not found");
  await markInvoiceEntriesBilled(invoice);
}

export async function setInvoicePaid(id, paid) {
  const inv = getInvoice(id);
  if (!inv) throw new Error("Invoice not found");
  inv.status = paid ? "paid" : "unpaid";
  inv.paidDate = paid ? new Date().toISOString().slice(0, 10) : null;
  inv.updatedAt = nowIso();
  await persist("invoices");
  return inv;
}

export async function updateInvoiceNotes(id, notes) {
  const inv = getInvoice(id);
  if (!inv) throw new Error("Invoice not found");
  inv.notes = notes;
  inv.updatedAt = nowIso();
  await persist("invoices");
  return inv;
}

export async function updateInvoiceHeader(id, { invoiceNumber, issueDate, dueDate }) {
  const inv = getInvoice(id);
  if (!inv) throw new Error("Invoice not found");
  if (!invoiceNumber || !invoiceNumber.trim()) throw new Error("Invoice number is required");
  if (!issueDate || !dueDate) throw new Error("Issue date and due date are required");
  inv.invoiceNumber = invoiceNumber.trim();
  inv.issueDate = issueDate;
  inv.dueDate = dueDate;
  inv.updatedAt = nowIso();
  await persist("invoices");
  return inv;
}

// Deletes an invoice and frees up its time entries so they go back to
// "unbilled" (available to include on a future invoice) instead of being
// stuck permanently marked billed against an invoice that no longer exists.
// Two independent ETag-guarded writes, same non-atomic caveat as
// generateInvoice(). Entries are found by invoiceId rather than via the
// invoice's own lineItems, and the invoice-removal step is skipped if it's
// already gone — so calling this again after a partial failure (invoice
// removed, entries not yet unbilled) finishes the job instead of erroring.
export async function deleteInvoice(id) {
  if (getInvoice(id)) {
    cache.invoices.data.items = cache.invoices.data.items.filter((x) => x.id !== id);
    await persist("invoices");
  }

  const orphaned = cache.timeEntries.data.items.filter((t) => t.invoiceId === id && t.status === "billed");
  if (orphaned.length > 0) {
    for (const t of orphaned) {
      t.status = "unbilled";
      t.invoiceId = null;
      t.updatedAt = nowIso();
    }
    await persist("timeEntries");
  }
}

// ---------- Dashboard selectors ----------

export function getTotalUnbilledHours() {
  return cache.timeEntries.data.items
    .filter((t) => t.status === "unbilled" && t.billable !== false)
    .reduce((sum, t) => sum + t.hours, 0);
}

export function getUnbilledHoursByCustomer() {
  const byCustomer = new Map();
  for (const t of cache.timeEntries.data.items) {
    if (t.status !== "unbilled" || t.billable === false) continue;
    byCustomer.set(t.customerId, (byCustomer.get(t.customerId) || 0) + t.hours);
  }
  return [...byCustomer.entries()]
    .map(([customerId, hours]) => ({ customerId, customer: getCustomer(customerId), hours }))
    .filter((row) => row.customer && !row.customer.archived)
    .sort((a, b) => b.hours - a.hours);
}

export function getUnpaidInvoicesSorted() {
  const today = new Date().toISOString().slice(0, 10);
  return cache.invoices.data.items
    .filter((inv) => inv.status === "unpaid")
    .map((inv) => ({ ...inv, ageDays: daysBetween(inv.issueDate, today) }))
    .sort((a, b) => b.ageDays - a.ageDays);
}
