export const API_BASE = "http://localhost:3000/api";

export const CALENDAR_YEARS = Array.from({ length: 11 }, (_, i) => {
  const y = 2025 + i;
  return `01 JAN ${y} - 31 DEC ${y}`;
});

export const ISSUE_YEARS = Array.from({ length: 11 }, (_, i) => 2025 + i);

export function getAuth() {
  const token = sessionStorage.getItem("token");
  let user = null;
  try {
    user = JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    user = null;
  }
  return { token, user };
}

export function clearAuth() {
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");
}

export async function apiFetch(endpoint, options = {}) {
  const { token } = getAuth();
  const isFormData = options.body instanceof FormData;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(!isFormData && options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });

  if (res.status === 401) {
    clearAuth();
    window.location.replace("/login");
    throw new Error("Session expired. Please log in again.");
  }

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Server returned an invalid response.");
  }

  if (!res.ok) {
    throw new Error(data.message || `Request failed (HTTP ${res.status})`);
  }

  return data;
}
