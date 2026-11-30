import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate, optionalAuthenticate } from "../../middleware/auth.js";
import {
  createPersistentIpLimiter,
  loginLockout,
  resetCodeAttemptLimit,
  signupCodeAttemptLimit,
} from "./loginLockout.js";
import {
  sendVerificationCodeHandler,
  registerHandler,
  loginHandler,
  staffLoginHandler,
  forgotPasswordHandler,
  resetPasswordHandler,
  getMeHandler,
  csrfHandler,
  logoutHandler,
  sessionHandler,
} from "./auth.controller.js";
import {
  sendVerificationCodeSchema,
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./auth.schemas.js";

const router = Router();

// Rate limiters (AUTH-05)
const registrationCodeLimiter = createPersistentIpLimiter({
  kind: "registration-code",
  windowMs: 15 * 60 * 1000,
  max: 5,
});

const loginLimiter = createPersistentIpLimiter({
  kind: "login",
  windowMs: 15 * 60 * 1000,
  max: 30,
});

const forgotLimiter = createPersistentIpLimiter({
  kind: "forgot-password",
  windowMs: 15 * 60 * 1000,
  max: 3,
});

const sensitiveAttemptLimiter = createPersistentIpLimiter({
  kind: "sensitive-auth",
  windowMs: 15 * 60 * 1000,
  max: 10,
});

// Public routes
router.get("/csrf", csrfHandler);
router.get("/session", optionalAuthenticate, sessionHandler);
router.post("/logout", logoutHandler);
router.post(
  "/register/send-code",
  registrationCodeLimiter,
  validate(sendVerificationCodeSchema),
  sendVerificationCodeHandler
);
router.post(
  "/register",
  sensitiveAttemptLimiter,
  validate(registerSchema),
  signupCodeAttemptLimit,
  registerHandler
);
router.post("/login", loginLimiter, validate(loginSchema), loginLockout, loginHandler);
router.post("/staff-login", loginLimiter, validate(loginSchema), loginLockout, staffLoginHandler);
router.post(
  "/forgot-password",
  forgotLimiter,
  validate(forgotPasswordSchema),
  forgotPasswordHandler
);
router.post(
  "/reset-password",
  sensitiveAttemptLimiter,
  validate(resetPasswordSchema),
  resetCodeAttemptLimit,
  resetPasswordHandler
);

// Protected routes
router.get("/me", authenticate, getMeHandler);

export default router;
