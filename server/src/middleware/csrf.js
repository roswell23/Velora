import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { CSRF_COOKIE_NAME, readCookie } from "../utils/sessionCookies.js";
import { sendError } from "../utils/response.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method) || !readCookie(req, "velora_session")) return next();

  const origin = req.get("origin");
  const allowedOrigins = [env.CUSTOMER_ORIGIN, env.ADMIN_ORIGIN];
  const cookieToken = readCookie(req, CSRF_COOKIE_NAME);
  const headerToken = req.get("x-csrf-token");

  if (!origin || !allowedOrigins.includes(origin) || !cookieToken || !headerToken) {
    return sendError(res, 403, "CSRF_REJECTED", "Request could not be verified.");
  }

  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);
  if (
    cookieBuffer.length !== headerBuffer.length ||
    !timingSafeEqual(cookieBuffer, headerBuffer)
  ) {
    return sendError(res, 403, "CSRF_REJECTED", "Request could not be verified.");
  }

  return next();
}
