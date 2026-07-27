import { getCustomers, getProjectsForCustomer, getTimeEntries } from "../store.js";
import { formatMoney } from "../ids.js";
import { el } from "../ui.js";

export async function render(container) {
  let showArchived = false;

  const card = el("div", { class: "card" });
  const header = el("div", { class: "actions" }, [
    el("h2", { style: "margin-right:auto" }, "Customers"),
    el("a", { class: "btn primary", href: "#/customers/new" }, "Add customer"),
  ]);
  header.style.display = "flex";
  header.style.alignItems = "center";
  card.appendChild(header);

  const toggleLabel = el("label", {}, [
    el("input", {
      type: "checkbox",
      style: "width:auto;display:inline-block;margin-right:0.4rem",
      onchange: (e) => { showArchived = e.target.checked; renderTable(); },
    }),
    "Show archived",
  ]);
  toggleLabel.style.display = "flex";
  toggleLabel.style.alignItems = "center";
  toggleLabel.style.gap = "0.3rem";
  card.appendChild(toggleLabel);

  const tableSlot = el("div");
  card.appendChild(tableSlot);
  container.appendChild(card);

  function renderTable() {
    tableSlot.innerHTML = "";
    const customers = getCustomers({ includeArchived: showArchived });
    if (customers.length === 0) {
      tableSlot.appendChild(el("p", { class: "empty-state" }, "No customers yet. Add your first one above."));
      return;
    }
    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [
        el("th", {}, "Name"), el("th", {}, "Rate"), el("th", {}, "Projects"), el("th", {}, "Unbilled hrs"),
      ])),
    ]);
    const tbody = el("tbody");
    for (const c of customers) {
      const projectCount = getProjectsForCustomer(c.id).length;
      const unbilledHrs = getTimeEntries({ customerId: c.id, status: "unbilled" }).reduce((s, t) => s + t.hours, 0);
      tbody.appendChild(
        el("tr", { class: c.archived ? "archived" : "" }, [
          el("td", {}, el("a", { href: `#/customers/${c.id}` }, c.name || "(unnamed)")),
          el("td", {}, formatMoney(c.hourlyRate, c.currency) + "/hr"),
          el("td", {}, String(projectCount)),
          el("td", {}, unbilledHrs.toFixed(2)),
        ])
      );
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    tableSlot.appendChild(wrap);
  }

  renderTable();
}
