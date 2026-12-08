import { getInvoice, getCustomer, setInvoicePaid, updateInvoiceNotes, updateInvoiceHeader, deleteInvoice, getTimeEntry, retryFinalizeInvoice } from "../store.js";
import { formatMoney, groupLineItemsByCategory } from "../ids.js";
import { el, showToast, handleStoreError, confirmDialog, openModal, closeModal } from "../ui.js";
import { navigate } from "../router.js";
import { downloadInvoicePdf } from "../pdf.js";

export async function render(container, params) {
  const invoice = getInvoice(params.id);
  if (!invoice) {
    container.appendChild(el("div", { class: "card" }, el("p", {}, "Invoice not found.")));
    return;
  }

  const unfinished = invoice.lineItems.some((li) => {
    const t = getTimeEntry(li.timeEntryId);
    return t && t.status !== "billed";
  });
  if (unfinished) {
    const warnCard = el("div", { class: "card" });
    warnCard.appendChild(el("p", {}, "This invoice was created, but some of its hours weren't fully marked as billed (likely a network hiccup). Retry to fix this."));
    const retryBtn = el("button", { class: "primary" }, "Retry finishing invoice");
    retryBtn.onclick = async () => {
      try { await retryFinalizeInvoice(invoice.id); showToast("Fixed"); render(container, params); }
      catch (err) { handleStoreError(err); }
    };
    warnCard.appendChild(retryBtn);
    container.appendChild(warnCard);
  }

  const customer = getCustomer(invoice.customerId);

  const editBtn = el("button", {}, "Edit");
  editBtn.onclick = () => openEditInvoiceModal(invoice, () => render(container, params));
  const deleteBtn = el("button", { class: "danger" }, "Delete");
  deleteBtn.onclick = async () => {
    const ok = await confirmDialog(`Delete invoice ${invoice.invoiceNumber}? Its hours will go back to unbilled. This can't be undone.`);
    if (!ok) return;
    try {
      await deleteInvoice(invoice.id);
      showToast("Invoice deleted");
      navigate("/invoices");
    } catch (err) {
      handleStoreError(err);
    }
  };

  const header = el("div", { class: "card" }, [
    el("div", { class: "actions", style: "align-items:center" }, [
      el("h2", { style: "margin-right:auto" }, invoice.invoiceNumber),
      el("span", { class: `badge ${invoice.status}` }, invoice.status),
      editBtn,
      deleteBtn,
    ]),
    el("p", {}, [
      el("strong", {}, invoice.customerName), el("br"),
      invoice.customerAddress || "",
    ]),
    el("p", { class: "text-muted" }, `Issued ${invoice.issueDate} · Due ${invoice.dueDate}${invoice.paidDate ? ` · Paid ${invoice.paidDate}` : ""}`),
  ]);
  container.appendChild(header);

  let expanded = false;
  const lineCard = el("div", { class: "card" });
  const lineHeader = el("div", { class: "actions", style: "align-items:center" }, [
    el("h3", { style: "margin-right:auto" }, "Line items"),
  ]);
  const breakdownToggle = el("input", { type: "checkbox" });
  const toggleLabel = el("label", { style: "display:flex;align-items:center;gap:0.4rem;font-size:0.85rem" }, [breakdownToggle, "Show full breakdown"]);
  lineHeader.appendChild(toggleLabel);
  lineCard.appendChild(lineHeader);

  const tableSlot = el("div");
  lineCard.appendChild(tableSlot);

  function renderLineTable() {
    tableSlot.innerHTML = "";
    const wrap = el("div", { class: "table-wrap" });

    if (expanded) {
      const table = el("table", {}, [
        el("thead", {}, el("tr", {}, [
          el("th", {}, "Date"), el("th", {}, "Project"), el("th", {}, "Category"), el("th", {}, "Description"), el("th", {}, "Hours"), el("th", {}, "Rate"), el("th", { class: "text-right" }, "Amount"),
        ])),
      ]);
      const tbody = el("tbody");
      for (const li of invoice.lineItems) {
        tbody.appendChild(
          el("tr", {}, [
            el("td", {}, li.date),
            el("td", {}, li.projectName),
            el("td", {}, li.category || ""),
            el("td", {}, li.description || ""),
            el("td", {}, li.hours.toFixed(2)),
            el("td", {}, formatMoney(li.rate, invoice.currency)),
            el("td", { class: "text-right" }, formatMoney(li.amount, invoice.currency)),
          ])
        );
      }
      table.appendChild(tbody);
      wrap.appendChild(table);
    } else {
      const grouped = groupLineItemsByCategory(invoice.lineItems);
      const table = el("table", {}, [
        el("thead", {}, el("tr", {}, [
          el("th", {}, "Category"), el("th", {}, "Hours"), el("th", {}, "Rate"), el("th", { class: "text-right" }, "Amount"),
        ])),
      ]);
      const tbody = el("tbody");
      for (const row of grouped) {
        tbody.appendChild(
          el("tr", {}, [
            el("td", {}, row.category),
            el("td", {}, row.hours.toFixed(2)),
            el("td", {}, formatMoney(row.rate, invoice.currency)),
            el("td", { class: "text-right" }, formatMoney(row.amount, invoice.currency)),
          ])
        );
      }
      table.appendChild(tbody);
      wrap.appendChild(table);
    }
    tableSlot.appendChild(wrap);
  }

  breakdownToggle.onchange = () => { expanded = breakdownToggle.checked; renderLineTable(); };
  renderLineTable();

  lineCard.appendChild(el("p", { class: "text-right" }, [el("strong", {}, `Total: ${formatMoney(invoice.total, invoice.currency)}`)]));
  container.appendChild(lineCard);

  const actionsCard = el("div", { class: "card" });
  const actions = el("div", { class: "actions" });

  const paidBtn = el("button", { class: invoice.status === "unpaid" ? "primary" : "" }, invoice.status === "unpaid" ? "Mark as paid" : "Mark as unpaid");
  paidBtn.onclick = async () => {
    try {
      await setInvoicePaid(invoice.id, invoice.status !== "paid");
      showToast(invoice.status === "unpaid" ? "Marked as paid" : "Marked as unpaid");
      render(container, params);
    } catch (err) {
      handleStoreError(err);
    }
  };
  actions.appendChild(paidBtn);

  const pdfBtn = el("button", {}, "Export PDF");
  pdfBtn.onclick = () => {
    try { downloadInvoicePdf(invoice, { expanded }); }
    catch (err) { showToast("Couldn't generate PDF: " + err.message, { error: true }); }
  };
  actions.appendChild(pdfBtn);
  actionsCard.appendChild(actions);

  const notesInput = el("textarea", { rows: "2" }, invoice.notes);
  const saveNotesBtn = el("button", {}, "Save notes");
  saveNotesBtn.onclick = async () => {
    try { await updateInvoiceNotes(invoice.id, notesInput.value.trim()); showToast("Notes saved"); }
    catch (err) { handleStoreError(err); }
  };
  actionsCard.appendChild(el("div", { class: "field" }, [el("label", {}, "Notes"), notesInput]));
  actionsCard.appendChild(el("div", { class: "actions" }, saveNotesBtn));
  container.appendChild(actionsCard);
}

function openEditInvoiceModal(invoice, onSaved) {
  openModal(() => {
    const wrap = el("div");
    wrap.appendChild(el("h3", {}, "Edit invoice"));
    const numberInput = el("input", { value: invoice.invoiceNumber });
    const issueInput = el("input", { type: "date", value: invoice.issueDate });
    const dueInput = el("input", { type: "date", value: invoice.dueDate });
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Invoice number"), numberInput]));
    wrap.appendChild(el("div", { class: "field-row" }, [
      el("div", { class: "field" }, [el("label", {}, "Issue date"), issueInput]),
      el("div", { class: "field" }, [el("label", {}, "Due date"), dueInput]),
    ]));

    const actions = el("div", { class: "actions" });
    const cancelBtn = el("button", {}, "Cancel");
    cancelBtn.onclick = () => closeModal();
    const saveBtn = el("button", { class: "primary" }, "Save");
    saveBtn.onclick = async () => {
      try {
        await updateInvoiceHeader(invoice.id, {
          invoiceNumber: numberInput.value,
          issueDate: issueInput.value,
          dueDate: dueInput.value,
        });
        closeModal();
        onSaved();
      } catch (err) {
        handleStoreError(err);
      }
    };
    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    wrap.appendChild(actions);
    return wrap;
  });
}
