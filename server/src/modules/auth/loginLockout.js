import { createHash } from "node:crypto";
import prisma from "../../utils/prisma.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 10 * 60 * 1000;
const lastIpCleanupWindow = new Map();

function attemptKey(kind, email) {
  const normalized = `${kind}:${email.trim().toLowerCase()}`;
  return createHash("sha256").update(normalized).digest("hex");
}

function sendLocked(res, retryAfterMs, code = "LOGIN_LOCKED") {
  const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);
  res.set("Retry-After", String(retryAfterSeconds));
  return res.status(429).json({
    success: false,
    error: {
      code,
      message: "Too many failed attempts. Please try again later.",
      details: { retryAfterSeconds },
    },
  });
}

/** Uses the database so IP limits are shared across server instances and restarts. */
export function createPersistentIpLimiter({ kind, max, windowMs }) {
  return async function persistentIpLimiter(req, res, next) {
    const now = Date.now();
    const windowNumber = Math.floor(now / windowMs);
    const windowEnd = new Date((windowNumber + 1) * windowMs);
    const ipAddress = req.ip || req.socket?.remoteAddress || "unknown";
    const ipHash = createHash("sha256").update(ipAddress).digest("hex");
    const key = `ip:${kind}:${windowNumber}:${ipHash}`;

    try {
      if (lastIpCleanupWindow.get(kind) !== windowNumber) {
        await prisma.authAttempt.deleteMany({
          where: {
            key: { startsWith: `ip:${kind}:` },
            lockedUntil: { lt: new Date(now) },
          },
        });
        lastIpCleanupWindow.set(kind, windowNumber);
      }

      const attempt = await prisma.authAttempt.upsert({
        where: { key },
        create: { key, failures: 1, lockedUntil: windowEnd },
        update: { failures: { increment: 1 } },
      });

      if (attempt.failures > max) {
        return sendLocked(res, windowEnd.getTime() - Date.now(), "RATE_LIMITED");
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

/** Persistent attempt tracking, shared by every server using the same database. */
export function createAttemptLimiter({ kind, maxFailures = MAX_FAILED_ATTEMPTS, lockoutMs = LOCKOUT_MS, errorCodes, code = "LOGIN_LOCKED" }) {
  return async function attemptLimiter(req, res, next) {
    const email = req.body?.email;
    if (!email) return next();

    const key = attemptKey(kind, email);
    try {
      const current = await prisma.authAttempt.findUnique({ where: { key } });
      if (current?.lockedUntil && current.lockedUntil > new Date()) {
        return sendLocked(res, current.lockedUntil.getTime() - Date.now(), code);
      }

      const originalJson = res.json.bind(res);
      res.json = async (body) => {
        try {
          if (errorCodes.includes(body?.error?.code)) {
            const updated = await prisma.authAttempt.upsert({
              where: { key },
              create: { key, failures: 1 },
              update: { failures: { increment: 1 }, lockedUntil: null },
            });
            if (updated.failures >= maxFailures) {
              const lockedUntil = new Date(Date.now() + lockoutMs);
              await prisma.authAttempt.update({ where: { key }, data: { lockedUntil } });
              return sendLocked(res, lockoutMs, code);
            }
          } else if (res.statusCode >= 200 && res.statusCode < 300) {
            await prisma.authAttempt.deleteMany({ where: { key } });
          }
          return originalJson(body);
        } catch (err) {
          return next(err);
        }
      };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export const loginLockout = createAttemptLimiter({
  kind: "login",
  errorCodes: ["INVALID_CREDENTIALS"],
});

export const signupCodeAttemptLimit = createAttemptLimiter({
  kind: "signup-code",
  maxFailures: 10,
  lockoutMs: 15 * 60 * 1000,
  errorCodes: ["INVALID_OR_EXPIRED_CODE"],
  code: "VERIFICATION_LOCKED",
});

export const resetCodeAttemptLimit = createAttemptLimiter({
  kind: "reset-code",
  maxFailures: 10,
  lockoutMs: 15 * 60 * 1000,
  errorCodes: ["INVALID_OR_EXPIRED_TOKEN"],
  code: "RESET_LOCKED",
});
