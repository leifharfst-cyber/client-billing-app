import { ConflictError } from "./localstore.js";

export function showToast(message, { error = false } = {}) {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = "toast" + (error ? " error" : "");
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), error ? 6000 : 3000);
}

// Standard handler for errors thrown by store.js mutators. Shows a reload
// prompt for ETag conflicts (per the plan: no silent overwrite, no
// auto-merge) and a plain toast for everything else.
export function handleStoreError(err, { onReload } = {}) {
  if (err instanceof ConflictError) {
    openModal(() => {
      const wrap = document.createElement("div");
      wrap.innerHTML = `
        <h3>Data changed elsewhere</h3>
        <p>${err.message} Reload to see the latest version before making more changes.</p>
      `;
      const actions = document.createElement("div");
      actions.className = "actions";
      const reloadBtn = document.createElement("button");
      reloadBtn.className = "primary";
      reloadBtn.textContent = "Reload";
      reloadBtn.onclick = async () => {
        closeModal();
        if (onReload) await onReload();
      };
      actions.appendChild(reloadBtn);
      wrap.appendChild(actions);
      return wrap;
    });
  } else {
    showToast(err.message || String(err), { error: true });
  }
}

export function openModal(buildContent) {
  closeModal();
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.id = "active-modal";
  const modal = document.createElement("div");
  modal.className = "modal";
  modal.appendChild(buildContent());
  backdrop.appendChild(modal);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal();
  });
  document.body.appendChild(backdrop);
}

export function closeModal() {
  const existing = document.getElementById("active-modal");
  if (existing) existing.remove();
}

export function confirmDialog(message) {
  return new Promise((resolve) => {
    openModal(() => {
      const wrap = document.createElement("div");
      const p = document.createElement("p");
      p.textContent = message;
      wrap.appendChild(p);
      const actions = document.createElement("div");
      actions.className = "actions";
      const cancelBtn = document.createElement("button");
      cancelBtn.textContent = "Cancel";
      cancelBtn.onclick = () => { closeModal(); resolve(false); };
      const okBtn = document.createElement("button");
      okBtn.className = "danger";
      okBtn.textContent = "Confirm";
      okBtn.onclick = () => { closeModal(); resolve(true); };
      actions.appendChild(cancelBtn);
      actions.appendChild(okBtn);
      wrap.appendChild(actions);
      return wrap;
    });
  });
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "html") node.innerHTML = v;
    else node.setAttribute(k, v);
  }
  for (const child of [].concat(children)) {
    if (child == null) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}
