document.addEventListener("DOMContentLoaded", async () => {
  requireAuth();
  await loadVendors();

  document.getElementById("btn-logout").addEventListener("click", () => {
    clearToken(); window.location.href = "index.html";
  });

  document.getElementById("vendor-form").addEventListener("submit", saveVendor);
  document.getElementById("btn-new-vendor").addEventListener("click", openNewVendorModal);
});

let _editingId = null;

async function loadVendors() {
  const tbody = document.getElementById("vendor-table-body");
  tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4"><div class="spinner-border text-primary"></div></td></tr>`;
  try {
    const vendors = await apiFetch("/vendors/");
    if (!vendors.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No vendors yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = vendors.map(v => `
      <tr>
        <td>${v.id}</td>
        <td class="fw-semibold">${v.name}</td>
        <td>${v.contact}</td>
        <td>${v.email}</td>
        <td>${"★".repeat(Math.round(v.rating))} <small class="text-muted">(${v.rating})</small></td>
        <td>
          <button class="btn btn-sm btn-outline-primary btn-edit" data-id="${v.id}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger btn-delete ms-1" data-id="${v.id}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join("");

    document.querySelectorAll(".btn-edit").forEach(b => b.addEventListener("click", () => openEditModal(b.dataset.id)));
    document.querySelectorAll(".btn-delete").forEach(b => b.addEventListener("click", () => deleteVendor(b.dataset.id)));
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-danger text-center">${e.message}</td></tr>`;
  }
}

function openNewVendorModal() {
  _editingId = null;
  document.getElementById("vendor-modal-title").textContent = "New Vendor";
  document.getElementById("vendor-form").reset();
  new bootstrap.Modal(document.getElementById("vendorModal")).show();
}

async function openEditModal(id) {
  try {
    const v = await apiFetch(`/vendors/${id}`);
    _editingId = id;
    document.getElementById("vendor-modal-title").textContent = "Edit Vendor";
    document.getElementById("v-name").value = v.name;
    document.getElementById("v-contact").value = v.contact;
    document.getElementById("v-email").value = v.email;
    document.getElementById("v-rating").value = v.rating;
    new bootstrap.Modal(document.getElementById("vendorModal")).show();
  } catch (e) {
    alert(e.message);
  }
}

async function saveVendor(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById("v-name").value.trim(),
    contact: document.getElementById("v-contact").value.trim(),
    email: document.getElementById("v-email").value.trim(),
    rating: parseFloat(document.getElementById("v-rating").value),
  };
  try {
    if (_editingId) {
      await apiFetch(`/vendors/${_editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
    } else {
      await apiFetch("/vendors/", { method: "POST", body: JSON.stringify(payload) });
    }
    bootstrap.Modal.getInstance(document.getElementById("vendorModal")).hide();
    await loadVendors();
  } catch (e) {
    alert("Error: " + e.message);
  }
}

async function deleteVendor(id) {
  if (!confirm("Delete this vendor? This cannot be undone.")) return;
  try {
    await apiFetch(`/vendors/${id}`, { method: "DELETE" });
    await loadVendors();
  } catch (e) {
    alert("Error: " + e.message);
  }
}
