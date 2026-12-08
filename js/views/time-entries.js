import { getCustomers, getProjectsForCustomer, getTimeEntries, addTimeEntry, updateTimeEntry, deleteTimeEntry, getCustomer, getProject, getSettings } from "../store.js";
import { todayStr, formatMoney, effectiveRate } from "../ids.js";
import { el, showToast, handleStoreError, confirmDialog, openModal, closeModal } from "../ui.js";

export async function render(container, params) {
  const customers = getCustomers();
  const categories = getSettings().workCategories || [];
  const presetCustomerId = params.query.get("customerId") || "";

  let refreshLog = () => {};
  container.appendChild(renderQuickAdd(customers, categories, presetCustomerId, () => refreshLog()));
  const { card: logCard, refresh } = renderLog(customers, categories, presetCustomerId);
  refreshLog = refresh;
  container.appendChild(logCard);
}

function categorySelect(categories, selected = "") {
  const select = el("select", {}, [
    el("option", { value: "" }, "No category"),
    ...categories.map((c) => el("option", { value: c, selected: c === selected ? "selected" : null }, c)),
  ]);
  return select;
}

function renderQuickAdd(customers, categories, presetCustomerId, onAdded) {
  const card = el("div", { class: "card" }, [el("h2", {}, "Log time")]);

  if (customers.length === 0) {
    card.appendChild(el("p", { class: "empty-state" }, "Add a customer and project first."));
    return card;
  }

  const customerSelect = el("select", {}, [
    el("option", { value: "" }, "Select customer…"),
    ...customers.map((c) => el("option", { value: c.id }, c.name)),
  ]);
  const projectSelect = el("select", { disabled: true }, [el("option", { value: "" }, "Select customer first")]);
  const dateInput = el("input", { type: "date", value: todayStr() });
  const hoursInput = el("input", { type: "number", step: "0.25", min: "0", placeholder: "Hours" });
  const rateInput = el("input", { type: "number", step: "0.01", min: "0", placeholder: "Rate" });
  const descInput = el("input", { placeholder: "What did you work on?" });
  const catSelect = categorySelect(categories);
  const billableCheckbox = el("input", { type: "checkbox" });
  billableCheckbox.checked = true;

  function refreshProjects(customerId) {
    projectSelect.innerHTML = "";
    const projects = getProjectsForCustomer(customerId);
    if (!customerId) {
      projectSelect.disabled = true;
      projectSelect.appendChild(el("option", { value: "" }, "Select customer first"));
      return;
    }
    projectSelect.disabled = false;
    if (projects.length === 0) {
      projectSelect.appendChild(el("option", { value: "" }, "No projects for this customer"));
      projectSelect.disabled = true;
      return;
    }
    projectSelect.appendChild(el("option", { value: "" }, "Select project…"));
    for (const p of projects) projectSelect.appendChild(el("option", { value: p.id }, p.name));
  }

  function defaultRateFor(customerId) {
    const c = getCustomer(customerId);
    rateInput.value = c && c.hourlyRate ? c.hourlyRate : "";
  }

  customerSelect.onchange = () => {
    refreshProjects(customerSelect.value);
    defaultRateFor(customerSelect.value);
  };
  if (presetCustomerId) {
    customerSelect.value = presetCustomerId;
  }
  refreshProjects(customerSelect.value);
  defaultRateFor(customerSelect.value);

  const saveBtn = el("button", { class: "primary" }, "Add entry");
  saveBtn.onclick = async () => {
    const customerId = customerSelect.value;
    const projectId = projectSelect.value;
    const hours = parseFloat(hoursInput.value);
    if (!customerId || !projectId) { showToast("Choose a customer and project", { error: true }); return; }
    if (!hours || hours <= 0) { showToast("Enter hours greater than 0", { error: true }); return; }
    if (!dateInput.value) { showToast("Choose a date", { error: true }); return; }

    saveBtn.disabled = true;
    try {
      await addTimeEntry({
        customerId, projectId, date: dateInput.value, hours,
        description: descInput.value.trim(), category: catSelect.value,
        rate: rateInput.value, billable: billableCheckbox.checked,
      });
      showToast("Time logged");
      hoursInput.value = "";
      descInput.value = "";
      hoursInput.focus();
      onAdded();
    } catch (err) {
      handleStoreError(err);
    } finally {
      saveBtn.disabled = false;
    }
  };

  card.appendChild(
    el("div", { class: "field-row" }, [
      el("div", { class: "field" }, [el("label", {}, "Customer"), customerSelect]),
      el("div", { class: "field" }, [el("label", {}, "Project"), projectSelect]),
      el("div", { class: "field" }, [el("label", {}, "Date"), dateInput]),
      el("div", { class: "field" }, [el("label", {}, "Hours"), hoursInput]),
      el("div", { class: "field" }, [el("label", {}, "Rate"), rateInput]),
      el("div", { class: "field" }, [el("label", {}, "Category"), catSelect]),
      el("div", { class: "field", style: "flex:0;display:flex;align-items:flex-end;padding-bottom:0.5rem" }, [
        el("label", { style: "display:flex;align-items:center;gap:0.4rem;white-space:nowrap" }, [billableCheckbox, "Billable"]),
      ]),
    ])
  );
  card.appendChild(el("div", { class: "field" }, [el("label", {}, "Description"), descInput]));
  card.appendChild(el("div", { class: "actions" }, saveBtn));
  return card;
}

function renderLog(customers, categories, presetCustomerId) {
  const card = el("div", { class: "card" }, [el("h2", {}, "Time log")]);

  const customerFilter = el("select", {}, [
    el("option", { value: "" }, "All customers"),
    ...customers.map((c) => el("option", { value: c.id }, c.name)),
  ]);
  customerFilter.value = presetCustomerId;
  const statusFilter = el("select", {}, [
    el("option", { value: "" }, "All statuses"),
    el("option", { value: "unbilled" }, "Unbilled"),
    el("option", { value: "billed" }, "Billed"),
  ]);

  const filterRow = el("div", { class: "field-row" }, [
    el("div", { class: "field" }, [el("label", {}, "Customer"), customerFilter]),
    el("div", { class: "field" }, [el("label", {}, "Status"), statusFilter]),
  ]);
  card.appendChild(filterRow);

  const tableSlot = el("div");
  card.appendChild(tableSlot);

  function renderTable() {
    tableSlot.innerHTML = "";
    const entries = getTimeEntries({
      customerId: customerFilter.value || undefined,
      status: statusFilter.value || undefined,
    }).sort((a, b) => b.date.localeCompare(a.date));

    if (entries.length === 0) {
      tableSlot.appendChild(el("p", { class: "empty-state" }, "No time entries match."));
      return;
    }

    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [
        el("th", {}, "Date"), el("th", {}, "Customer"), el("th", {}, "Project"), el("th", {}, "Category"),
        el("th", {}, "Description"), el("th", {}, "Hours"), el("th", {}, "Rate"), el("th", {}, "Billable"),
        el("th", {}, "Status"), el("th", {}, ""),
      ])),
    ]);
    const tbody = el("tbody");
    for (const t of entries) {
      const customer = getCustomer(t.customerId);
      const project = getProject(t.projectId);
      const statusBadge = el("span", { class: `badge ${t.status}` }, t.status);
      const billableBadge = el("span", { class: `badge ${t.billable === false ? "unpaid" : "paid"}` }, t.billable === false ? "No" : "Yes");

      const cells = [
        el("td", {}, t.date),
        el("td", {}, customer ? customer.name : "(deleted)"),
        el("td", {}, project ? project.name : "(deleted)"),
        el("td", {}, t.category || ""),
        el("td", {}, t.description || ""),
        el("td", {}, t.hours.toFixed(2)),
        el("td", {}, formatMoney(effectiveRate(t, customer), customer ? customer.currency : undefined)),
        el("td", {}, billableBadge),
        el("td", {}, statusBadge),
      ];

      if (t.status === "unbilled") {
        const editBtn = el("button", {}, "Edit");
        editBtn.onclick = () => openEditModal(t, categories, renderTable);
        const deleteBtn = el("button", { class: "danger" }, "Delete");
        deleteBtn.onclick = async () => {
          const ok = await confirmDialog("Delete this time entry?");
          if (!ok) return;
          try { await deleteTimeEntry(t.id); renderTable(); }
          catch (err) { handleStoreError(err); }
        };
        cells.push(el("td", { class: "actions" }, [editBtn, deleteBtn]));
      } else {
        cells.push(el("td", {}, el("a", { href: `#/invoices/${t.invoiceId}` }, "View invoice")));
      }

      tbody.appendChild(el("tr", {}, cells));
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    tableSlot.appendChild(wrap);
  }

  customerFilter.onchange = renderTable;
  statusFilter.onchange = renderTable;
  renderTable();

  return { card, refresh: renderTable };
}

function openEditModal(entry, categories, onSaved) {
  openModal(() => {
    const customer = getCustomer(entry.customerId);
    const wrap = el("div");
    wrap.appendChild(el("h3", {}, "Edit time entry"));
    const dateInput = el("input", { type: "date", value: entry.date });
    const hoursInput = el("input", { type: "number", step: "0.25", min: "0", value: entry.hours });
    const rateInput = el("input", { type: "number", step: "0.01", min: "0", value: effectiveRate(entry, customer) });
    const descInput = el("input", { value: entry.description });
    const catSelect = categorySelect(categories, entry.category || "");
    const billableCheckbox = el("input", { type: "checkbox" });
    billableCheckbox.checked = entry.billable !== false;
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Date"), dateInput]));
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Hours"), hoursInput]));
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Rate"), rateInput]));
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Category"), catSelect]));
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Description"), descInput]));
    wrap.appendChild(el("div", { class: "field" }, [
      el("label", { style: "display:flex;align-items:center;gap:0.4rem" }, [billableCheckbox, "Billable"]),
    ]));

    const actions = el("div", { class: "actions" });
    const cancelBtn = el("button", {}, "Cancel");
    cancelBtn.onclick = () => closeModal();
    const saveBtn = el("button", { class: "primary" }, "Save");
    saveBtn.onclick = async () => {
      const hours = parseFloat(hoursInput.value);
      if (!hours || hours <= 0) { showToast("Enter hours greater than 0", { error: true }); return; }
      try {
        await updateTimeEntry(entry.id, {
          date: dateInput.value, hours, description: descInput.value.trim(), category: catSelect.value,
          rate: rateInput.value, billable: billableCheckbox.checked,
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
