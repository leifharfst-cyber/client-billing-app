import { getSettings, updateSettings } from "../store.js";
import { el, showToast, handleStoreError } from "../ui.js";
import { downloadDataBackup } from "../backupExport.js";

const CURRENCIES = ["USD", "CAD", "EUR", "GBP", "AUD", "NZD"];
const MAX_LOGO_BYTES = 200 * 1024;

export async function render(container) {
  const settings = getSettings();

  const form = {
    businessName: settings.businessName || "",
    businessAddress: settings.businessAddress || "",
    businessEmail: settings.businessEmail || "",
    businessPhone: settings.businessPhone || "",
    defaultCurrency: settings.defaultCurrency || "USD",
    defaultPaymentTermsDays: settings.defaultPaymentTermsDays ?? 30,
    invoiceNumberPrefix: settings.invoiceNumberPrefix || "INV-",
    nextInvoiceSequence: settings.nextInvoiceSequence ?? 1,
    logoDataUrl: settings.logoDataUrl || null,
  };

  const card = el("div", { class: "card" }, [el("h2", {}, "Business profile")]);

  const nameInput = el("input", { value: form.businessName, oninput: (e) => (form.businessName = e.target.value) });
  const addressInput = el("textarea", { rows: "2", oninput: (e) => (form.businessAddress = e.target.value) }, form.businessAddress);
  const emailInput = el("input", { type: "email", value: form.businessEmail, oninput: (e) => (form.businessEmail = e.target.value) });
  const phoneInput = el("input", { value: form.businessPhone, oninput: (e) => (form.businessPhone = e.target.value) });

  card.appendChild(el("div", { class: "field" }, [el("label", {}, "Business name"), nameInput]));
  card.appendChild(el("div", { class: "field" }, [el("label", {}, "Address"), addressInput]));
  card.appendChild(el("div", { class: "field-row" }, [
    el("div", { class: "field" }, [el("label", {}, "Email"), emailInput]),
    el("div", { class: "field" }, [el("label", {}, "Phone"), phoneInput]),
  ]));

  const logoPreview = el("div", {}, form.logoDataUrl ? el("img", { src: form.logoDataUrl, style: "max-height:60px" }) : "No logo set");
  const logoInput = el("input", { type: "file", accept: "image/*" });
  logoInput.onchange = () => {
    const file = logoInput.files[0];
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      showToast("Logo image is too large (max 200KB) — pick a smaller file", { error: true });
      logoInput.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      form.logoDataUrl = reader.result;
      logoPreview.innerHTML = "";
      logoPreview.appendChild(el("img", { src: form.logoDataUrl, style: "max-height:60px" }));
    };
    reader.readAsDataURL(file);
  };
  const clearLogoBtn = el("button", {}, "Remove logo");
  clearLogoBtn.onclick = () => {
    form.logoDataUrl = null;
    logoPreview.innerHTML = "No logo set";
  };
  card.appendChild(el("div", { class: "field" }, [el("label", {}, "Logo (used on invoice PDFs, max 200KB)"), logoPreview, logoInput, clearLogoBtn]));

  container.appendChild(card);

  const billingCard = el("div", { class: "card" }, [el("h2", {}, "Billing defaults")]);
  const currencySelect = el("select", { onchange: (e) => (form.defaultCurrency = e.target.value) }, CURRENCIES.map((c) => el("option", { value: c, selected: c === form.defaultCurrency ? "selected" : null }, c)));
  const termsInput = el("input", { type: "number", min: "0", value: form.defaultPaymentTermsDays, oninput: (e) => (form.defaultPaymentTermsDays = Number(e.target.value)) });
  const prefixInput = el("input", { value: form.invoiceNumberPrefix, oninput: (e) => (form.invoiceNumberPrefix = e.target.value) });
  const seqInput = el("input", { type: "number", min: "1", value: form.nextInvoiceSequence, oninput: (e) => (form.nextInvoiceSequence = Number(e.target.value)) });

  billingCard.appendChild(el("div", { class: "field-row" }, [
    el("div", { class: "field" }, [el("label", {}, "Default currency"), currencySelect]),
    el("div", { class: "field" }, [el("label", {}, "Default payment terms (days)"), termsInput]),
  ]));
  billingCard.appendChild(el("div", { class: "field-row" }, [
    el("div", { class: "field" }, [el("label", {}, "Invoice number prefix"), prefixInput]),
    el("div", { class: "field" }, [el("label", {}, "Next invoice number"), seqInput]),
  ]));
  billingCard.appendChild(el("p", { class: "text-muted" }, "Next invoice number is normally managed automatically — only change it if you need to correct a gap."));

  const saveBtn = el("button", { class: "primary" }, "Save settings");
  saveBtn.onclick = async () => {
    saveBtn.disabled = true;
    try {
      await updateSettings(form);
      showToast("Settings saved");
    } catch (err) {
      handleStoreError(err, { onReload: () => render(container) });
    } finally {
      saveBtn.disabled = false;
    }
  };
  billingCard.appendChild(el("div", { class: "actions" }, saveBtn));
  container.appendChild(billingCard);

  container.appendChild(renderWorkCategories(settings));
  container.appendChild(renderDataBackup());
}

function renderDataBackup() {
  const card = el("div", { class: "card" }, [
    el("h2", {}, "Data backup"),
    el("p", { class: "text-muted" },
      "Exports every customer, project, time entry, invoice (and its line items), and your settings into one spreadsheet — one tab per type. Good for a periodic backup in a format you can open without this app, separate from the data/ folder itself."),
  ]);
  const exportBtn = el("button", { class: "primary" }, "Export to spreadsheet (.xlsx)");
  exportBtn.onclick = () => {
    exportBtn.disabled = true;
    try {
      downloadDataBackup();
      showToast("Backup downloaded");
    } catch (err) {
      showToast(err.message || String(err), { error: true });
    } finally {
      exportBtn.disabled = false;
    }
  };
  card.appendChild(el("div", { class: "actions" }, exportBtn));
  return card;
}

function renderWorkCategories(settings) {
  const card = el("div", { class: "card" }, [
    el("h2", {}, "Work categories"),
    el("p", { class: "text-muted" }, "Tag time entries with a category (e.g. Development, Support) to group invoice line items by category by default."),
  ]);

  const listSlot = el("div");
  card.appendChild(listSlot);

  function renderList() {
    listSlot.innerHTML = "";
    const categories = settings.workCategories || [];
    if (categories.length === 0) {
      listSlot.appendChild(el("p", { class: "empty-state" }, "No categories yet."));
      return;
    }
    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [el("thead", {}, el("tr", {}, [el("th", {}, "Category"), el("th", {}, "")]))]);
    const tbody = el("tbody");
    for (const cat of categories) {
      const removeBtn = el("button", { class: "danger" }, "Remove");
      removeBtn.onclick = async () => {
        try {
          settings.workCategories = categories.filter((c) => c !== cat);
          await updateSettings({ workCategories: settings.workCategories });
          renderList();
        } catch (err) {
          handleStoreError(err);
        }
      };
      tbody.appendChild(el("tr", {}, [el("td", {}, cat), el("td", { class: "actions" }, removeBtn)]));
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    listSlot.appendChild(wrap);
  }

  const newCatInput = el("input", { placeholder: "New category name" });
  const addBtn = el("button", { class: "primary" }, "Add category");
  addBtn.onclick = async () => {
    const name = newCatInput.value.trim();
    if (!name) { showToast("Enter a category name", { error: true }); return; }
    const categories = settings.workCategories || [];
    if (categories.some((c) => c.toLowerCase() === name.toLowerCase())) {
      showToast("That category already exists", { error: true });
      return;
    }
    try {
      settings.workCategories = [...categories, name];
      await updateSettings({ workCategories: settings.workCategories });
      newCatInput.value = "";
      renderList();
    } catch (err) {
      handleStoreError(err);
    }
  };
  card.appendChild(
    el("div", { class: "field-row" }, [
      el("div", { class: "field" }, newCatInput),
      el("div", { class: "field", style: "flex:0" }, addBtn),
    ])
  );

  renderList();
  return card;
}
