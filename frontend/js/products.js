document.addEventListener("DOMContentLoaded", async () => {
  requireAuth();
  await loadProducts();

  document.getElementById("btn-logout").addEventListener("click", () => {
    clearToken(); window.location.href = "index.html";
  });

  document.getElementById("product-form").addEventListener("submit", saveProduct);
  document.getElementById("btn-new-product").addEventListener("click", openNewModal);
});

let _editingId = null;

async function loadProducts() {
  const tbody = document.getElementById("product-table-body");
  tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4"><div class="spinner-border text-primary"></div></td></tr>`;
  try {
    const products = await apiFetch("/products/");
    if (!products.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No products yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = products.map(p => `
      <tr>
        <td>${p.id}</td>
        <td class="fw-semibold">${p.name}</td>
        <td><code>${p.sku}</code></td>
        <td><span class="badge bg-light text-dark border">${p.category}</span></td>
        <td class="text-end">${formatCurrency(p.unit_price)}</td>
        <td class="text-center">
          <span class="badge ${p.stock_level < 10 ? 'bg-danger' : 'bg-success'}">${p.stock_level}</span>
        </td>
        <td>
          <button class="btn btn-sm btn-outline-primary btn-edit" data-id="${p.id}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger btn-delete ms-1" data-id="${p.id}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join("");

    document.querySelectorAll(".btn-edit").forEach(b => b.addEventListener("click", () => openEditModal(b.dataset.id)));
    document.querySelectorAll(".btn-delete").forEach(b => b.addEventListener("click", () => deleteProduct(b.dataset.id)));
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-danger text-center">${e.message}</td></tr>`;
  }
}

function openNewModal() {
  _editingId = null;
  document.getElementById("product-modal-title").textContent = "New Product";
  document.getElementById("product-form").reset();
  document.getElementById("p-sku").disabled = false;
  new bootstrap.Modal(document.getElementById("productModal")).show();
}

async function openEditModal(id) {
  try {
    const p = await apiFetch(`/products/${id}`);
    _editingId = id;
    document.getElementById("product-modal-title").textContent = "Edit Product";
    document.getElementById("p-name").value = p.name;
    document.getElementById("p-sku").value = p.sku;
    document.getElementById("p-sku").disabled = true; // SKU is immutable
    document.getElementById("p-category").value = p.category;
    document.getElementById("p-price").value = p.unit_price;
    document.getElementById("p-stock").value = p.stock_level;
    new bootstrap.Modal(document.getElementById("productModal")).show();
  } catch (e) {
    alert(e.message);
  }
}

async function saveProduct(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById("p-name").value.trim(),
    sku: document.getElementById("p-sku").value.trim(),
    category: document.getElementById("p-category").value.trim(),
    unit_price: parseFloat(document.getElementById("p-price").value),
    stock_level: parseInt(document.getElementById("p-stock").value),
  };
  try {
    if (_editingId) {
      const { sku, ...updatePayload } = payload;
      await apiFetch(`/products/${_editingId}`, { method: "PATCH", body: JSON.stringify(updatePayload) });
    } else {
      await apiFetch("/products/", { method: "POST", body: JSON.stringify(payload) });
    }
    bootstrap.Modal.getInstance(document.getElementById("productModal")).hide();
    await loadProducts();
  } catch (e) {
    alert("Error: " + e.message);
  }
}

async function deleteProduct(id) {
  if (!confirm("Delete this product?")) return;
  try {
    await apiFetch(`/products/${id}`, { method: "DELETE" });
    await loadProducts();
  } catch (e) {
    alert("Error: " + e.message);
  }
}
