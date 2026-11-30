import { verifyToken } from "../utils/jwt.js";
import { sendError } from "../utils/response.js";
import prisma from "../utils/prisma.js";
import { readCookie, SESSION_COOKIE_NAME } from "../utils/sessionCookies.js";

/**
 * Authenticates the request by validating a bearer JWT or session cookie.
 * Sets req.user = { id, email, role } on success.
 */
export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : readCookie(req, SESSION_COOKIE_NAME);
  if (!token) {
    return sendError(res, 401, "UNAUTHORIZED", "Authentication token required.");
  }
  const payload = verifyToken(token);
  if (!payload) {
    return sendError(res, 401, "INVALID_TOKEN", "Token is invalid or has expired.");
  }

  // Confirm user still exists and is active
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, email: true, role: true, isActive: true, tokenVersion: true },
  });

  if (!user || !user.isActive) {
    return sendError(res, 403, "ACCOUNT_DEACTIVATED", "This account has been deactivated.");
  }

  if (payload.ver !== user.tokenVersion) {
    return sendError(res, 401, "SESSION_REVOKED", "Session is no longer valid. Please log in again.");
  }

  req.user = { id: user.id, email: user.email, role: user.role };
  next();
}

/** Resolves a session when present, while treating signed-out visitors as anonymous. */
export async function optionalAuthenticate(req, _res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : readCookie(req, SESSION_COOKIE_NAME);
  if (!token) {
    req.user = null;
    return next();
  }

  const payload = verifyToken(token);
  if (!payload) {
    req.user = null;
    return next();
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, email: true, role: true, isActive: true, tokenVersion: true },
    });

    req.user = user?.isActive && payload.ver === user.tokenVersion
      ? { id: user.id, email: user.email, role: user.role }
      : null;
    return next();
  } catch (err) {
    return next(err);
  }
}
