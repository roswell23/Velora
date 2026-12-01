// Shared API client for the ERP admin portal.
export const AUTH_TOKEN_KEY = "velora_admin_token";
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

async function request(method, path, body = null) {
  const headers = { "Content-Type": "application/json" };
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(`${BASE_URL}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error?.message || "Request failed.");
    err.code = data.error?.code;
    err.status = res.status;
    if (res.status === 401 || (res.status === 403 && err.code === "ACCOUNT_DEACTIVATED")) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      if (!path.startsWith("/auth/")) window.location.href = "/login";
    }
    throw err;
  }
  return data;
}

export const api = {
  get: (path) => request("GET", path),
  post: (path, body) => request("POST", path, body),
  put: (path, body) => request("PUT", path, body),
  patch: (path, body) => request("PATCH", path, body),
  del: (path) => request("DELETE", path),
};
