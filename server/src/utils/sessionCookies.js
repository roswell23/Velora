import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const SESSION_COOKIE = "velora_session";
const CSRF_COOKIE = "velora_csrf";

function cookieOptions(httpOnly) {
  return {
    httpOnly,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/api",
  };
}

export function readCookie(req, name) {
  const prefix = `${name}=`;
  const cookie = req.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  if (!cookie) return null;

  try {
    return decodeURIComponent(cookie.slice(prefix.length));
  } catch {
    return null;
  }
}

export function createCsrfToken() {
  return randomBytes(32).toString("hex");
}

export function setCsrfCookie(res, token) {
  res.cookie(CSRF_COOKIE, token, cookieOptions(false));
}

export function setSessionCookies(res, token, csrfToken) {
  const payload = jwt.decode(token);
  const maxAge = payload?.exp ? Math.max(0, payload.exp * 1000 - Date.now()) : 0;
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(true), maxAge });
  setCsrfCookie(res, csrfToken);
}

export function clearSessionCookies(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions(true));
  res.clearCookie(CSRF_COOKIE, cookieOptions(false));
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
export const CSRF_COOKIE_NAME = CSRF_COOKIE;
