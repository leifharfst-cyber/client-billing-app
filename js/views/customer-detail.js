import {
  getCustomer, addCustomer, updateCustomer, setCustomerArchived, deleteCustomer,
  getProjectsForCustomer, addProject, updateProject, setProjectArchived, deleteProject,
  getSettings,
} from "../store.js";
import { navigate } from "../router.js";
import { el, showToast, handleStoreError, confirmDialog, openModal, closeModal } from "../ui.js";

function field(label, inputEl) {
  return el("div", { class: "field" }, [el("label", {}, label), inputEl]);
}

export async function render(container, params) {
  const isNew = params.id === "new";
  const customer = isNew ? null : getCustomer(params.id);

  if (!isNew && !customer) {
    container.appendChild(el("div", { class: "card" }, el("p", {}, "Customer not found.")));
    return;
  }

  const form = {
    name: customer?.name || "",
    contactName: customer?.contactName || "",
    email: customer?.email || "",
    phone: customer?.phone || "",
    address: customer?.address || "",
    hourlyRate: customer?.hourlyRate ?? "",
    paymentTermsDays: customer?.paymentTermsDays ?? "",
    notes: customer?.notes || "",
  };

  const settings = getSettings();

  const nameInput = el("input", { value: form.name, oninput: (e) => (form.name = e.target.value) });
  const contactInput = el("input", { value: form.contactName, oninput: (e) => (form.contactName = e.target.value) });
  const emailInput = el("input", { type: "email", value: form.email, oninput: (e) => (form.email = e.target.value) });
  const phoneInput = el("input", { value: form.phone, oninput: (e) => (form.phone = e.target.value) });
  const addressInput = el("textarea", { rows: "2", oninput: (e) => (form.address = e.target.value) }, form.address);
  const rateInput = el("input", { type: "number", step: "0.01", min: "0", value: form.hourlyRate, oninput: (e) => (form.hourlyRate = e.target.value) });
  const termsInput = el("input", {
    type: "number", min: "0", value: form.paymentTermsDays,
    placeholder: `Default (${settings.defaultPaymentTermsDays ?? 30} days)`,
    oninput: (e) => (form.paymentTermsDays = e.target.value),
  });
  const notesInput = el("textarea", { rows: "2", oninput: (e) => (form.notes = e.target.value) }, form.notes);

  const card = el("div", { class: "card" }, [
    el("h2", {}, isNew ? "Add customer" : "Edit customer"),
    el("div", { class: "field-row" }, [field("Name", nameInput), field("Contact name", contactInput)]),
    el("div", { class: "field-row" }, [field("Email", emailInput), field("Phone", phoneInput)]),
    field("Address", addressInput),
    el("div", { class: "field-row" }, [
      field("Hourly rate ($)", rateInput),
      field("Payment terms override (days, optional)", termsInput),
    ]),
    field("Notes", notesInput),
  ]);

  const actions = el("div", { class: "actions" });
  const saveBtn = el("button", { class: "primary" }, isNew ? "Create customer" : "Save changes");
  saveBtn.onclick = async () => {
    if (!form.name.trim()) { showToast("Name is required", { error: true }); return; }
    saveBtn.disabled = true;
    try {
      if (isNew) {
        const created = await addCustomer(form);
        showToast("Customer created");
        navigate(`/customers/${created.id}`);
      } else {
        await updateCustomer(customer.id, form);
        showToast("Saved");
      }
    } catch (err) {
      handleStoreError(err, { onReload: () => render(container, params) });
    } finally {
      saveBtn.disabled = false;
    }
  };
  actions.appendChild(saveBtn);

  if (!isNew) {
    const archiveBtn = el("button", {}, customer.archived ? "Unarchive" : "Archive");
    archiveBtn.onclick = async () => {
      try {
        await setCustomerArchived(customer.id, !customer.archived);
        showToast(customer.archived ? "Unarchived" : "Archived");
        render(container, params);
      } catch (err) {
        handleStoreError(err, { onReload: () => render(container, params) });
      }
    };
    actions.appendChild(archiveBtn);

    const deleteBtn = el("button", { class: "danger" }, "Delete");
    deleteBtn.onclick = async () => {
      const ok = await confirmDialog(`Delete ${customer.name}? This can't be undone.`);
      if (!ok) return;
      try {
        await deleteCustomer(customer.id);
        showToast("Customer deleted");
        navigate("/customers");
      } catch (err) {
        handleStoreError(err, { onReload: () => render(container, params) });
      }
    };
    actions.appendChild(deleteBtn);
  }
  card.appendChild(actions);
  container.appendChild(card);

  if (isNew) return; // Projects/links only make sense once the customer exists.

  const linksCard = el("div", { class: "card" }, [
    el("div", { class: "actions" }, [
      el("a", { class: "btn", href: `#/time?customerId=${customer.id}` }, "Log time for this customer"),
      el("a", { class: "btn", href: `#/invoices?customerId=${customer.id}` }, "View invoices"),
      el("a", { class: "btn primary", href: `#/invoices/new?customerId=${customer.id}` }, "Create invoice"),
    ]),
  ]);
  container.appendChild(linksCard);

  renderProjects(container, customer);
}

function renderProjects(container, customer) {
  const card = el("div", { class: "card" }, [el("h3", {}, "Projects")]);
  const listSlot = el("div");
  card.appendChild(listSlot);

  const newNameInput = el("input", { placeholder: "New project name" });
  const newDescInput = el("input", { placeholder: "Description (optional)" });
  const addBtn = el("button", { class: "primary" }, "Add project");
  addBtn.onclick = async () => {
    if (!newNameInput.value.trim()) { showToast("Project name is required", { error: true }); return; }
    try {
      await addProject(customer.id, { name: newNameInput.value.trim(), description: newDescInput.value.trim() });
      newNameInput.value = "";
      newDescInput.value = "";
      renderList();
    } catch (err) {
      handleStoreError(err);
    }
  };
  card.appendChild(
    el("div", { class: "field-row" }, [
      el("div", { class: "field" }, newNameInput),
      el("div", { class: "field" }, newDescInput),
      el("div", { class: "field", style: "flex:0" }, addBtn),
    ])
  );

  function renderList() {
    listSlot.innerHTML = "";
    const projects = getProjectsForCustomer(customer.id, { includeArchived: true });
    if (projects.length === 0) {
      listSlot.appendChild(el("p", { class: "empty-state" }, "No projects yet."));
      return;
    }
    const wrap = el("div", { class: "table-wrap" });
    const table = el("table", {}, [
      el("thead", {}, el("tr", {}, [el("th", {}, "Name"), el("th", {}, "Description"), el("th", {}, "")])),
    ]);
    const tbody = el("tbody");
    for (const p of projects) {
      const editBtn = el("button", {}, "Edit");
      editBtn.onclick = () => openEditProjectModal(p, renderList);
      const archiveBtn = el("button", {}, p.archived ? "Unarchive" : "Archive");
      archiveBtn.onclick = async () => {
        try { await setProjectArchived(p.id, !p.archived); renderList(); }
        catch (err) { handleStoreError(err); }
      };
      const deleteBtn = el("button", { class: "danger" }, "Delete");
      deleteBtn.onclick = async () => {
        const ok = await confirmDialog(`Delete project "${p.name}"?`);
        if (!ok) return;
        try { await deleteProject(p.id); renderList(); }
        catch (err) { handleStoreError(err); }
      };
      tbody.appendChild(
        el("tr", { class: p.archived ? "archived" : "" }, [
          el("td", {}, p.name),
          el("td", {}, p.description || ""),
          el("td", { class: "actions" }, [editBtn, archiveBtn, deleteBtn]),
        ])
      );
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    listSlot.appendChild(wrap);
  }

  renderList();
  container.appendChild(card);
}

function openEditProjectModal(project, onSaved) {
  openModal(() => {
    const wrap = el("div");
    wrap.appendChild(el("h3", {}, "Edit project"));
    const nameInput = el("input", { value: project.name });
    const descInput = el("input", { value: project.description || "" });
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Name"), nameInput]));
    wrap.appendChild(el("div", { class: "field" }, [el("label", {}, "Description"), descInput]));

    const actions = el("div", { class: "actions" });
    const cancelBtn = el("button", {}, "Cancel");
    cancelBtn.onclick = () => closeModal();
    const saveBtn = el("button", { class: "primary" }, "Save");
    saveBtn.onclick = async () => {
      if (!nameInput.value.trim()) { showToast("Project name is required", { error: true }); return; }
      try {
        await updateProject(project.id, { name: nameInput.value.trim(), description: descInput.value.trim() });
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
