import { getCustomers, getCustomer, getTimeEntries, getProject, generateInvoice, getSettings } from "../store.js";
import { todayStr, addDays, formatMoney, effectiveRate } from "../ids.js";
import { navigate } from "../router.js";
import { el, showToast, handleStoreError } from "../ui.js";

export async function render(container, params) {
  const customers = getCustomers();
  const settings = getSettings();
  const presetCustomerId = params.query.get("customerId") || "";

  const card = el("div", { class: "card" }, [el("h2", {}, "New invoice")]);

  const customerSelect = el("select", {}, [
    el("option", { value: "" }, "Select customer…"),
    ...customers.map((c) => el("option", { value: c.id }, c.name)),
  ]);
  customerSelect.value = presetCustomerId;
  card.appendChild(el("div", { class: "field" }, [el("label", {}, "Customer"), customerSelect]));
  container.appendChild(card);

  const bodySlot = el("div");
  container.appendChild(bodySlot);

  function renderBody() {
    bodySlot.innerHTML = "";
    const customerId = customerSelect.value;
    if (!customerId) return;
    const customer = getCustomer(customerId);
    const allEntries = getTimeEntries({ customerId, status: "unbilled" }).sort((a, b) => a.date.localeCompare(b.date));
    const entries = allEntries.filter((t) => t.billable !== false);
    const nonBillableCount = allEntries.length - entries.length;

    const selected = new Set();
    const pickerCard = el("div", { class: "card" }, [el("h3", {}, "Select unbilled hours")]);
    if (nonBillableCount > 0) {
      pickerCard.appendChild(el("p", { class: "text-muted" }, `${nonBillableCount} non-billable ${nonBillableCount === 1 ? "entry" : "entries"} hidden from this list.`));
    }

    if (entries.length === 0) {
      pickerCard.appendChild(el("p", { class: "empty-state" }, "No unbilled hours for this customer."));
      bodySlot.appendChild(pickerCard);
      return;
    }

    const totalLine = el("p", {}, "");
    function updateTotal() {
      const picked = entries.filter((e) => selected.has(e.id));
      const hrs = picked.reduce((s, e) => s + e.hours, 0);
      const amount = picked.reduce((s, e) => s + e.hours * effectiveRate(e, customer), 0);
      totalLine.textContent = `${hrs.toFixed(2)} hours selected — ${formatMoney(amount, customer.currency)}`;
    }

    const selectAll = el("input", { type: "checkbox" });
    selectAll.onchange = () => {
      entries.forEach((e) => (selectAll.checked ? selected.add(e.id) : selected.delete(e.id)));
      tbody.querySelectorAll("input[type=checkbox]").forEach((cb) => (cb.checked = selectAll.checked));
      updateTotal();
    };

    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [
        el("th", {}, selectAll), el("th", {}, "Date"), el("th", {}, "Project"), el("th", {}, "Category"), el("th", {}, "Description"), el("th", {}, "Hours"), el("th", {}, "Rate"),
      ])),
    ]);
    const tbody = el("tbody");
    for (const t of entries) {
      const cb = el("input", { type: "checkbox" });
      cb.onchange = () => { cb.checked ? selected.add(t.id) : selected.delete(t.id); updateTotal(); };
      const project = getProject(t.projectId);
      tbody.appendChild(
        el("tr", {}, [
          el("td", {}, cb),
          el("td", {}, t.date),
          el("td", {}, project ? project.name : "(deleted)"),
          el("td", {}, t.category || ""),
          el("td", {}, t.description || ""),
          el("td", {}, t.hours.toFixed(2)),
          el("td", {}, formatMoney(effectiveRate(t, customer), customer.currency)),
        ])
      );
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    pickerCard.appendChild(wrap);
    pickerCard.appendChild(totalLine);
    bodySlot.appendChild(pickerCard);

    const paymentTermsDays = customer.paymentTermsDays ?? settings.defaultPaymentTermsDays ?? 30;
    const datesCard = el("div", { class: "card" }, [el("h3", {}, "Invoice details")]);
    if (customer.paymentTermsDays != null) {
      datesCard.appendChild(el("p", { class: "text-muted" }, `Using this customer's payment terms override: ${paymentTermsDays} days.`));
    }
    const issueInput = el("input", { type: "date", value: todayStr() });
    const dueInput = el("input", { type: "date", value: addDays(todayStr(), paymentTermsDays) });
    issueInput.onchange = () => { dueInput.value = addDays(issueInput.value, paymentTermsDays); };
    const notesInput = el("textarea", { rows: "2" });
    datesCard.appendChild(
      el("div", { class: "field-row" }, [
        el("div", { class: "field" }, [el("label", {}, "Issue date"), issueInput]),
        el("div", { class: "field" }, [el("label", {}, "Due date"), dueInput]),
      ])
    );
    datesCard.appendChild(el("div", { class: "field" }, [el("label", {}, "Notes (optional)"), notesInput]));

    const generateBtn = el("button", { class: "primary" }, "Generate invoice");
    generateBtn.onclick = async () => {
      if (selected.size === 0) { showToast("Select at least one time entry", { error: true }); return; }
      const zeroRate = entries.some((t) => selected.has(t.id) && effectiveRate(t, customer) <= 0);
      if (zeroRate) { showToast("One or more selected entries have no hourly rate set.", { error: true }); return; }
      generateBtn.disabled = true;
      try {
        const invoice = await generateInvoice({
          customerId,
          timeEntryIds: [...selected],
          issueDate: issueInput.value,
          dueDate: dueInput.value,
          notes: notesInput.value.trim(),
        });
        showToast(`Invoice ${invoice.invoiceNumber} created`);
        navigate(`/invoices/${invoice.id}`);
      } catch (err) {
        if (err.partialInvoiceId) {
          showToast(`Invoice was created but finishing up failed: ${err.message}. Open the invoice and retry.`, { error: true });
          navigate(`/invoices/${err.partialInvoiceId}`);
        } else {
          handleStoreError(err);
        }
      } finally {
        generateBtn.disabled = false;
      }
    };
    datesCard.appendChild(el("div", { class: "actions" }, generateBtn));
    bodySlot.appendChild(datesCard);
  }

  customerSelect.onchange = renderBody;
  renderBody();
}
