const API_BASE = "http://localhost:8000/api";
const NOTIFY_URL = "http://localhost:3001";

function getToken() {
  return localStorage.getItem("po_token");
}

function setToken(token) {
  localStorage.setItem("po_token", token);
}

function clearToken() {
  localStorage.removeItem("po_token");
  localStorage.removeItem("po_user");
}

function getUser() {
  const raw = localStorage.getItem("po_user");
  return raw ? JSON.parse(raw) : null;
}

function setUser(user) {
  localStorage.setItem("po_user", JSON.stringify(user));
}

function authHeaders() {
  return { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" };
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...authHeaders(), ...(options.headers || {}) },
  });

  if (res.status === 401) {
    clearToken();
    window.location.href = "/index.html";
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }

  if (res.status === 204) return null;
  return res.json();
}

function requireAuth() {
  if (!getToken()) {
    window.location.href = "index.html";
  }
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

const STATUS_BADGE = {
  draft:     "secondary",
  pending:   "warning",
  approved:  "success",
  rejected:  "danger",
  completed: "primary",
};

function statusBadge(status) {
  const cls = STATUS_BADGE[status] || "secondary";
  return `<span class="badge bg-${cls} text-capitalize">${status}</span>`;
}
