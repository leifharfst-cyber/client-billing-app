import { loadAll, getLastSyncedAt, refreshFromRemote } from "./store.js";
import { registerRoutes, setContainer, onRouteChange, startRouter, rerender } from "./router.js";
import { el, showToast } from "./ui.js";

import * as dashboard from "./views/dashboard.js";
import * as customersList from "./views/customers-list.js";
import * as customerDetail from "./views/customer-detail.js";
import * as timeEntries from "./views/time-entries.js";
import * as invoicesList from "./views/invoices-list.js";
import * as invoiceDetail from "./views/invoice-detail.js";
import * as invoiceNew from "./views/invoice-new.js";
import * as settings from "./views/settings.js";

const appEl = document.getElementById("app");
const navEl = document.getElementById("main-nav");
const syncIndicator = document.getElementById("sync-indicator");
const refreshBtn = document.getElementById("refresh-btn");

function formatSyncTime(date) {
  if (!date) return "";
  return "Loaded " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function updateSyncIndicator() {
  syncIndicator.textContent = formatSyncTime(getLastSyncedAt());
}

async function showShell() {
  navEl.classList.remove("hidden");
  refreshBtn.classList.remove("hidden");
  updateSyncIndicator();

  setContainer(appEl);
  registerRoutes([
    { path: "/dashboard", render: dashboard.render },
    { path: "/customers", render: customersList.render },
    { path: "/customers/:id", render: customerDetail.render },
    { path: "/time", render: timeEntries.render },
    { path: "/invoices", render: invoicesList.render },
    { path: "/invoices/new", render: invoiceNew.render },
    { path: "/invoices/:id", render: invoiceDetail.render },
    { path: "/settings", render: settings.render },
  ]);
  onRouteChange((path) => {
    navEl.querySelectorAll("a").forEach((a) => {
      a.classList.toggle("active", a.getAttribute("href") === "#" + path);
    });
  });
  startRouter();
}

async function boot() {
  appEl.innerHTML = `<div class="empty-state">Loading your data…</div>`;
  try {
    await loadAll();
  } catch (err) {
    appEl.innerHTML = "";
    appEl.appendChild(
      el("div", { class: "card" }, [
        el("h2", {}, "Couldn't load your data"),
        el("p", {}, err.message || String(err)),
        el("p", { class: "text-muted" }, "Make sure this page was opened via start.bat (not by double-clicking index.html directly)."),
        el("button", { class: "primary", onclick: () => boot() }, "Retry"),
      ])
    );
    return;
  }

  await showShell();
}

refreshBtn.addEventListener("click", async () => {
  refreshBtn.disabled = true;
  try {
    await refreshFromRemote();
    updateSyncIndicator();
    showToast("Refreshed");
    rerender();
  } catch (err) {
    showToast("Refresh failed: " + err.message, { error: true });
  } finally {
    refreshBtn.disabled = false;
  }
});

boot();
