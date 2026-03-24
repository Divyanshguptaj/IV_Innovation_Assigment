document.addEventListener("DOMContentLoaded", async () => {
  requireAuth();
  renderUserInfo();
  initSocketNotifications();
  await loadStats();
  await loadPurchaseOrders();

  document.getElementById("btn-logout").addEventListener("click", () => {
    clearToken();
    window.location.href = "index.html";
  });

  document.getElementById("status-filter").addEventListener("change", filterTable);
  document.getElementById("search-input").addEventListener("input", filterTable);
});

// ── User info ─────────────────────────────────────────────────────────────────
function renderUserInfo() {
  const user = getUser();
  if (!user) return;
  const el = document.getElementById("user-name");
  if (el) el.textContent = user.name || user.email;
  const img = document.getElementById("user-avatar");
  if (img && user.picture) { img.src = user.picture; img.classList.remove("d-none"); }
}

// ── Stats cards ───────────────────────────────────────────────────────────────
async function loadStats() {
  try {
    const orders = await apiFetch("/purchase-orders/");
    document.getElementById("stat-total").textContent = orders.length;
    document.getElementById("stat-pending").textContent = orders.filter(o => o.status === "pending").length;
    document.getElementById("stat-approved").textContent = orders.filter(o => o.status === "approved").length;
    const totalValue = orders.reduce((s, o) => s + parseFloat(o.total_amount), 0);
    document.getElementById("stat-value").textContent = formatCurrency(totalValue);
  } catch (e) {
    console.error("Stats error:", e);
  }
}

// ── Purchase orders table ─────────────────────────────────────────────────────
let _allOrders = [];

async function loadPurchaseOrders() {
  const tbody = document.getElementById("po-table-body");
  tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4">
    <div class="spinner-border text-primary" role="status"></div></td></tr>`;

  try {
    _allOrders = await apiFetch("/purchase-orders/");
    renderTable(_allOrders);
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">${e.message}</td></tr>`;
  }
}

function renderTable(orders) {
  const tbody = document.getElementById("po-table-body");
  if (!orders.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No purchase orders found.</td></tr>`;
    return;
  }

  tbody.innerHTML = orders.map(o => `
    <tr data-id="${o.id}" data-status="${o.status}">
      <td><a href="view-po.html?id=${o.id}" class="fw-semibold text-decoration-none">${o.reference_no}</a></td>
      <td>${o.vendor.name}</td>
      <td>${statusBadge(o.status)}</td>
      <td class="text-end">${formatCurrency(o.total_amount)}</td>
      <td>${o.created_by}</td>
      <td>${formatDate(o.created_at)}</td>
      <td>
        <div class="d-flex gap-1">
          <a href="view-po.html?id=${o.id}" class="btn btn-sm btn-outline-primary" title="View">
            <i class="bi bi-eye"></i>
          </a>
          <button class="btn btn-sm btn-outline-secondary btn-change-status" data-id="${o.id}" data-ref="${o.reference_no}" title="Change status">
            <i class="bi bi-arrow-repeat"></i>
          </button>
        </div>
      </td>
    </tr>`).join("");

  // Status change buttons
  document.querySelectorAll(".btn-change-status").forEach(btn => {
    btn.addEventListener("click", () => openStatusModal(btn.dataset.id, btn.dataset.ref));
  });
}

function filterTable() {
  const status = document.getElementById("status-filter").value;
  const search = document.getElementById("search-input").value.toLowerCase();
  const filtered = _allOrders.filter(o => {
    const matchStatus = !status || o.status === status;
    const matchSearch = !search ||
      o.reference_no.toLowerCase().includes(search) ||
      o.vendor.name.toLowerCase().includes(search);
    return matchStatus && matchSearch;
  });
  renderTable(filtered);
}

// ── Status change modal ───────────────────────────────────────────────────────
function openStatusModal(id, ref) {
  document.getElementById("modal-po-ref").textContent = ref;
  document.getElementById("modal-po-id").value = id;
  const modal = new bootstrap.Modal(document.getElementById("statusModal"));
  modal.show();
}

document.addEventListener("click", async (e) => {
  if (e.target.id !== "btn-save-status") return;
  const id = document.getElementById("modal-po-id").value;
  const status = document.getElementById("modal-status-select").value;
  try {
    await apiFetch(`/purchase-orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    bootstrap.Modal.getInstance(document.getElementById("statusModal")).hide();
    await loadStats();
    await loadPurchaseOrders();
    showToast(`Status updated to "${status}"`, "success");
  } catch (e) {
    showToast(e.message, "danger");
  }
});

// ── Socket.IO real-time notifications ─────────────────────────────────────────
function initSocketNotifications() {
  try {
    const socket = io(NOTIFY_URL);
    socket.on("po:status_changed", (data) => {
      showToast(`🔔 ${data.message}`, "info");
      loadStats();
      loadPurchaseOrders();
    });
  } catch (_) {/* notification service optional */}
}

// ── Toast helper ──────────────────────────────────────────────────────────────
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  const id = `toast-${Date.now()}`;
  container.insertAdjacentHTML("beforeend", `
    <div id="${id}" class="toast align-items-center text-bg-${type} border-0" role="alert">
      <div class="d-flex">
        <div class="toast-body">${message}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>
    </div>`);
  const el = document.getElementById(id);
  new bootstrap.Toast(el, { delay: 4000 }).show();
  el.addEventListener("hidden.bs.toast", () => el.remove());
}
