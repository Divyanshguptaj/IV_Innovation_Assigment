document.addEventListener("DOMContentLoaded", async () => {
  requireAuth();
  await Promise.all([loadVendors(), loadProducts()]);

  document.getElementById("btn-add-row").addEventListener("click", addProductRow);
  document.getElementById("po-form").addEventListener("submit", submitPO);
  document.getElementById("btn-logout").addEventListener("click", () => {
    clearToken();
    window.location.href = "index.html";
  });

  // Add first row automatically
  addProductRow();
});

let _products = [];

async function loadVendors() {
  try {
    const vendors = await apiFetch("/vendors/");
    const select = document.getElementById("vendor-select");
    vendors.forEach(v => {
      const opt = document.createElement("option");
      opt.value = v.id;
      opt.textContent = `${v.name} (★ ${v.rating})`;
      select.appendChild(opt);
    });
  } catch (e) {
    showAlert("Failed to load vendors: " + e.message, "danger");
  }
}

async function loadProducts() {
  try {
    _products = await apiFetch("/products/");
  } catch (e) {
    showAlert("Failed to load products: " + e.message, "danger");
  }
}

// ── Product rows ──────────────────────────────────────────────────────────────
let _rowIndex = 0;

function addProductRow() {
  _rowIndex++;
  const tbody = document.getElementById("items-tbody");
  const row = document.createElement("tr");
  row.dataset.row = _rowIndex;
  row.innerHTML = `
    <td>
      <select class="form-select form-select-sm select-product" name="product_${_rowIndex}" required>
        <option value="">— Select product —</option>
        ${_products.map(p =>
          `<option value="${p.id}" data-price="${p.unit_price}" data-name="${p.name}" data-cat="${p.category}">
            ${p.name} (${p.sku}) — ${formatCurrency(p.unit_price)}
          </option>`
        ).join("")}
      </select>
    </td>
    <td>
      <input type="number" class="form-control form-control-sm input-qty" name="qty_${_rowIndex}"
             min="1" value="1" required>
    </td>
    <td class="text-end fw-semibold cell-unit-price">—</td>
    <td class="text-end fw-semibold cell-line-total text-primary">—</td>
    <td>
      <button type="button" class="btn btn-sm btn-outline-danger btn-remove-row" title="Remove">
        <i class="bi bi-trash"></i>
      </button>
      <button type="button" class="btn btn-sm btn-outline-info btn-ai-desc ms-1" title="Auto-description" disabled>
        <i class="bi bi-stars"></i>
      </button>
    </td>`;

  tbody.appendChild(row);
  attachRowListeners(row);
}

function attachRowListeners(row) {
  const productSelect = row.querySelector(".select-product");
  const qtyInput = row.querySelector(".input-qty");
  const removeBtn = row.querySelector(".btn-remove-row");
  const aiBtn = row.querySelector(".btn-ai-desc");

  productSelect.addEventListener("change", () => {
    updateRowTotals(row);
    aiBtn.disabled = !productSelect.value;
  });

  qtyInput.addEventListener("input", () => updateRowTotals(row));

  removeBtn.addEventListener("click", () => {
    if (document.querySelectorAll("#items-tbody tr").length <= 1) {
      showAlert("At least one product row is required.", "warning");
      return;
    }
    row.remove();
    updateOrderTotals();
  });

  aiBtn.addEventListener("click", () => generateDescription(row, productSelect));
}

function updateRowTotals(row) {
  const select = row.querySelector(".select-product");
  const qty = parseInt(row.querySelector(".input-qty").value) || 0;
  const selected = select.options[select.selectedIndex];
  const price = parseFloat(selected.dataset.price) || 0;
  const lineTotal = price * qty;

  row.querySelector(".cell-unit-price").textContent = price ? formatCurrency(price) : "—";
  row.querySelector(".cell-line-total").textContent = lineTotal ? formatCurrency(lineTotal) : "—";

  updateOrderTotals();
}

function updateOrderTotals() {
  let subtotal = 0;

  document.querySelectorAll("#items-tbody tr").forEach(row => {
    const select = row.querySelector(".select-product");
    const qty = parseInt(row.querySelector(".input-qty").value) || 0;
    const selected = select?.options[select.selectedIndex];
    const price = parseFloat(selected?.dataset.price) || 0;
    subtotal += price * qty;
  });

  const tax = subtotal * 0.05;
  const total = subtotal + tax;

  document.getElementById("subtotal-display").textContent = formatCurrency(subtotal);
  document.getElementById("tax-display").textContent = formatCurrency(tax);
  document.getElementById("total-display").textContent = formatCurrency(total);
}

// ── AI Description ────────────────────────────────────────────────────────────
async function generateDescription(row, select) {
  const opt = select.options[select.selectedIndex];
  const aiBtn = row.querySelector(".btn-ai-desc");

  aiBtn.disabled = true;
  aiBtn.innerHTML = `<span class="spinner-border spinner-border-sm"></span>`;

  try {
    const result = await apiFetch("/ai/generate-description", {
      method: "POST",
      body: JSON.stringify({
        product_id: parseInt(opt.value),
        product_name: opt.dataset.name,
        category: opt.dataset.cat,
      }),
    });

    // Show in a popover / alert below the row
    showDescriptionModal(opt.dataset.name, result.description);
  } catch (e) {
    showAlert("AI generation failed: " + e.message, "danger");
  } finally {
    aiBtn.disabled = false;
    aiBtn.innerHTML = `<i class="bi bi-stars"></i>`;
  }
}

function showDescriptionModal(name, description) {
  document.getElementById("ai-modal-product").textContent = name;
  document.getElementById("ai-modal-desc").textContent = description;
  new bootstrap.Modal(document.getElementById("aiModal")).show();
}

// ── Form submission ────────────────────────────────────────────────────────────
async function submitPO(e) {
  e.preventDefault();

  const vendorId = parseInt(document.getElementById("vendor-select").value);
  if (!vendorId) { showAlert("Please select a vendor.", "warning"); return; }

  const notes = document.getElementById("po-notes").value.trim();
  const items = [];

  let valid = true;
  document.querySelectorAll("#items-tbody tr").forEach(row => {
    const select = row.querySelector(".select-product");
    const qty = parseInt(row.querySelector(".input-qty").value);
    if (!select.value || !qty || qty < 1) { valid = false; return; }
    items.push({ product_id: parseInt(select.value), quantity: qty });
  });

  if (!valid || !items.length) {
    showAlert("Please fill in all product rows correctly.", "warning");
    return;
  }

  const btn = document.getElementById("btn-submit");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Submitting…`;

  try {
    const po = await apiFetch("/purchase-orders/", {
      method: "POST",
      body: JSON.stringify({ vendor_id: vendorId, items, notes: notes || null }),
    });
    window.location.href = `view-po.html?id=${po.id}&created=1`;
  } catch (e) {
    showAlert("Failed to create PO: " + e.message, "danger");
    btn.disabled = false;
    btn.innerHTML = `<i class="bi bi-check-circle me-1"></i> Submit Purchase Order`;
  }
}

function showAlert(message, type) {
  const box = document.getElementById("alert-box");
  box.className = `alert alert-${type} alert-dismissible fade show`;
  box.innerHTML = `${message}<button type="button" class="btn-close" data-bs-dismiss="alert"></button>`;
  box.classList.remove("d-none");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
