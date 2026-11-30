// Shared API client for the ERP admin portal.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
let csrfToken = null;

async function getCsrfToken() {
  if (csrfToken) return csrfToken;

  const response = await fetch(`${BASE_URL}/auth/csrf`, { credentials: "include" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.data?.csrfToken) {
    throw new Error("Unable to initialize a secure session.");
  }
  csrfToken = result.data.csrfToken;
  return csrfToken;
}

async function request(method, path, body = null) {
  const headers = { "Content-Type": "application/json" };
  const normalizedMethod = method.toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(normalizedMethod)) {
    headers["X-CSRF-Token"] = await getCsrfToken();
  }

  const options = { method, headers, credentials: "include" };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(`${BASE_URL}${path}`, options);
  const data = await res.json();

  if (!res.ok) {
    const err = new Error(data.error?.message || "Request failed.");
    err.code = data.error?.code;
    err.status = res.status;
    if (err.status === 401) {
      window.location.href = "/login";
    }
    throw err;
  }
  if (normalizedMethod === "POST" && path === "/auth/logout") csrfToken = null;
  return data;
}

export const api = {
  get: (path) => request("GET", path),
  post: (path, body) => request("POST", path, body),
  put: (path, body) => request("PUT", path, body),
  patch: (path, body) => request("PATCH", path, body),
  del: (path) => request("DELETE", path),
};
