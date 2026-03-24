// Runs on index.html (login page)
document.addEventListener("DOMContentLoaded", () => {
  // If token exists in hash (redirect from backend callback)
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const token = hash.get("token");
  if (token) {
    setToken(token);
    window.history.replaceState(null, "", window.location.pathname);
    loadUserAndRedirect(token);
    return;
  }

  // Already logged in → go to dashboard
  if (getToken()) {
    window.location.href = "dashboard.html";
  }

  document.getElementById("btn-google-login").addEventListener("click", () => {
    window.location.href = `${API_BASE}/auth/google`;
  });
});

async function loadUserAndRedirect(token) {
  try {
    const res = await fetch(`${API_BASE}/auth/me?token=${token}`);
    if (res.ok) {
      const user = await res.json();
      setUser(user);
    }
  } catch (_) {/* non-critical */}
  window.location.href = "dashboard.html";
}
