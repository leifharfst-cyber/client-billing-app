import { usingOneDrive } from "./storage.js";
import { initAuth, isSignedIn, signIn, signOut } from "./auth.js";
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
const signoutBtn = document.getElementById("signout-btn");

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
  if (usingOneDrive) signoutBtn.classList.remove("hidden");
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

function showSignInScreen() {
  appEl.innerHTML = "";
  appEl.appendChild(
    el("div", { class: "signin-screen" }, [
      el("h1", {}, "Client Billing"),
      el("p", { class: "text-muted" }, "Sign in with your Summit Control Systems Microsoft account to load your billing data from OneDrive."),
      el("button", { class: "primary", onclick: () => signIn() }, "Sign in with Microsoft"),
    ])
  );
}

async function boot() {
  if (usingOneDrive) {
    appEl.innerHTML = `<div class="empty-state">Signing in…</div>`;
    try {
      await initAuth();
    } catch (err) {
      appEl.innerHTML = "";
      appEl.appendChild(el("div", { class: "card" }, [
        el("h2", {}, "Sign-in failed"),
        el("p", {}, err.message || String(err)),
        el("button", { class: "primary", onclick: () => signIn() }, "Try again"),
      ]));
      return;
    }
    if (!isSignedIn()) {
      showSignInScreen();
      return;
    }
  }
  appEl.innerHTML = `<div class="empty-state">Loading your data${usingOneDrive ? " from OneDrive" : ""}…</div>`;
  try {
    await loadAll();
  } catch (err) {
    appEl.innerHTML = "";
    appEl.appendChild(
      el("div", { class: "card" }, [
        el("h2", {}, "Couldn't load your data"),
        el("p", {}, err.message || String(err)),
        el("p", { class: "text-muted" }, usingOneDrive
          ? "Check your internet connection, then retry."
          : "Make sure this page was opened via the Billing launcher (not by double-clicking index.html directly)."),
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

signoutBtn.addEventListener("click", () => signOut());

boot();
