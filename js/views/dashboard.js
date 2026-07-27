import { getTotalUnbilledHours, getUnbilledHoursByCustomer, getUnpaidInvoicesSorted, getSettings } from "../store.js";
import { formatMoney } from "../ids.js";
import { el } from "../ui.js";

export async function render(container) {
  const totalUnbilled = getTotalUnbilledHours();
  const byCustomer = getUnbilledHoursByCustomer();
  const unpaid = getUnpaidInvoicesSorted();
  const settings = getSettings();

  container.appendChild(
    el("div", { class: "stat-grid" }, [
      el("div", { class: "stat-tile" }, [
        el("div", { class: "value" }, totalUnbilled.toFixed(2)),
        el("div", { class: "label" }, "Unbilled hours"),
      ]),
      el("div", { class: "stat-tile" }, [
        el("div", { class: "value" }, String(unpaid.length)),
        el("div", { class: "label" }, "Unpaid invoices"),
      ]),
      el("div", { class: "stat-tile" }, [
        el("div", { class: "value" }, formatMoney(unpaid.reduce((s, i) => s + i.total, 0), settings.defaultCurrency)),
        el("div", { class: "label" }, "Outstanding balance"),
      ]),
    ])
  );

  const customerCard = el("div", { class: "card" }, [el("h2", {}, "Unbilled hours by customer")]);
  if (byCustomer.length === 0) {
    customerCard.appendChild(el("p", { class: "empty-state" }, "No unbilled time logged yet."));
  } else {
    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [el("th", {}, "Customer"), el("th", {}, "Hours"), el("th", {}, "")])),
    ]);
    const tbody = el("tbody");
    for (const row of byCustomer) {
      tbody.appendChild(
        el("tr", {}, [
          el("td", {}, row.customer.name),
          el("td", {}, row.hours.toFixed(2)),
          el("td", {}, el("a", { href: `#/invoices/new?customerId=${row.customerId}` }, "Create invoice →")),
        ])
      );
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    customerCard.appendChild(wrap);
  }
  container.appendChild(customerCard);

  const invoiceCard = el("div", { class: "card" }, [el("h2", {}, "Unpaid invoices")]);
  if (unpaid.length === 0) {
    invoiceCard.appendChild(el("p", { class: "empty-state" }, "No unpaid invoices. \u{1F389}"));
  } else {
    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [
        el("th", {}, "Invoice"), el("th", {}, "Customer"), el("th", {}, "Amount"), el("th", {}, "Age"),
      ])),
    ]);
    const tbody = el("tbody");
    for (const inv of unpaid) {
      tbody.appendChild(
        el("tr", {}, [
          el("td", {}, el("a", { href: `#/invoices/${inv.id}` }, inv.invoiceNumber)),
          el("td", {}, inv.customerName),
          el("td", {}, formatMoney(inv.total, inv.currency)),
          el("td", {}, `${inv.ageDays}d`),
        ])
      );
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    invoiceCard.appendChild(wrap);
  }
  container.appendChild(invoiceCard);
}
