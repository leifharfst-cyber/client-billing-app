import { getInvoices, getCustomers } from "../store.js";
import { formatMoney } from "../ids.js";
import { el } from "../ui.js";

export async function render(container, params) {
  const presetCustomerId = params.query.get("customerId") || "";
  const customers = getCustomers({ includeArchived: true });

  const card = el("div", { class: "card" });
  const header = el("div", { class: "actions" }, [
    el("h2", { style: "margin-right:auto" }, "Invoices"),
    el("a", { class: "btn primary", href: presetCustomerId ? `#/invoices/new?customerId=${presetCustomerId}` : "#/invoices/new" }, "New invoice"),
  ]);
  header.style.display = "flex";
  header.style.alignItems = "center";
  card.appendChild(header);

  const customerFilter = el("select", {}, [
    el("option", { value: "" }, "All customers"),
    ...customers.map((c) => el("option", { value: c.id }, c.name)),
  ]);
  customerFilter.value = presetCustomerId;
  const statusFilter = el("select", {}, [
    el("option", { value: "" }, "All statuses"),
    el("option", { value: "unpaid" }, "Unpaid"),
    el("option", { value: "paid" }, "Paid"),
  ]);
  card.appendChild(
    el("div", { class: "field-row" }, [
      el("div", { class: "field" }, [el("label", {}, "Customer"), customerFilter]),
      el("div", { class: "field" }, [el("label", {}, "Status"), statusFilter]),
    ])
  );

  const tableSlot = el("div");
  card.appendChild(tableSlot);
  container.appendChild(card);

  function renderTable() {
    tableSlot.innerHTML = "";
    const invoices = getInvoices({
      customerId: customerFilter.value || undefined,
      status: statusFilter.value || undefined,
    }).sort((a, b) => b.issueDate.localeCompare(a.issueDate));

    if (invoices.length === 0) {
      tableSlot.appendChild(el("p", { class: "empty-state" }, "No invoices match."));
      return;
    }

    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [
        el("th", {}, "Invoice"), el("th", {}, "Customer"), el("th", {}, "Issued"), el("th", {}, "Total"), el("th", {}, "Status"),
      ])),
    ]);
    const tbody = el("tbody");
    for (const inv of invoices) {
      tbody.appendChild(
        el("tr", {}, [
          el("td", {}, el("a", { href: `#/invoices/${inv.id}` }, inv.invoiceNumber)),
          el("td", {}, inv.customerName),
          el("td", {}, inv.issueDate),
          el("td", {}, formatMoney(inv.total, inv.currency)),
          el("td", {}, el("span", { class: `badge ${inv.status}` }, inv.status)),
        ])
      );
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    tableSlot.appendChild(wrap);
  }

  customerFilter.onchange = renderTable;
  statusFilter.onchange = renderTable;
  renderTable();
}
