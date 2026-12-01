import { readFile, readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { env } from "../src/config/env.js";
import { verifyToken } from "../src/utils/jwt.js";
import { loginSchema, registerSchema, resetPasswordSchema } from "../src/modules/auth/auth.schemas.js";
import { createUserSchema } from "../src/modules/users/users.schemas.js";
import { createPersistentIpLimiter } from "../src/modules/auth/loginLockout.js";
import { errorHandler } from "../src/middleware/errorHandler.js";

const prismaMock = vi.hoisted(() => ({
  authAttempt: {
    deleteMany: vi.fn(),
    upsert: vi.fn(),
  },
}));

vi.mock("../src/utils/prisma.js", () => ({ default: prismaMock }));

const serverRoot = fileURLToPath(new URL("..", import.meta.url));

describe("SEC-LOG-001 development secret logging", () => {
  it("does not write verification or reset secrets or recipient addresses to logs", async () => {
    const source = await readFile(`${serverRoot}/src/utils/email.js`, "utf8");

    expect(/console\.log\([^\n]*(?:devValue|\bto\b)/m.test(source)).toBe(false);
  });

  it("does not include provider error messages in reset failure logs", async () => {
    const source = await readFile(`${serverRoot}/src/modules/auth/auth.service.js`, "utf8");

    expect(/console\.error\([^\n]*err\.message/m.test(source)).toBe(false);
  });

  it("does not expose stack traces in API error responses", () => {
    vi.stubEnv("NODE_ENV", "development");
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    errorHandler(Object.assign(new Error("safe generic error"), { stack: "fake stack detail" }), {}, response, vi.fn());

    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "safe generic error" },
    });
    vi.unstubAllEnvs();
  });
});

describe("SEC-API-001 general API request controls", () => {
  it("sets an explicit JSON body limit", async () => {
    const source = await readFile(`${serverRoot}/src/app.js`, "utf8");

    expect(/express\.json\(\{\s*limit:\s*["']1mb["']\s*\}\)/.test(source)).toBe(true);
  });

  it("mounts a database-backed limiter on API routes outside health", async () => {
    const source = await readFile(`${serverRoot}/src/app.js`, "utf8");

    const hasPersistentLimiter = /createPersistentIpLimiter\(\{\s*kind:\s*["']api["']/.test(source);
    const mountsAfterHealth = source.indexOf('app.use("/api", apiLimiter)') > source.indexOf('app.get("/api/health"');

    expect(hasPersistentLimiter && mountsAfterHealth).toBe(true);
  });
});

describe("SEC-LOG-002 business audit events", () => {
  it("records major order, inventory, payment, and user administration actions", async () => {
    const [orders, inventory, payments, users] = await Promise.all([
      readFile(`${serverRoot}/src/modules/orders/orders.service.js`, "utf8"),
      readFile(`${serverRoot}/src/modules/inventory/inventory.service.js`, "utf8"),
      readFile(`${serverRoot}/src/modules/payments/payments.service.js`, "utf8"),
      readFile(`${serverRoot}/src/modules/users/users.service.js`, "utf8"),
    ]);

    const auditWrites = [
      (orders.match(/writeAuditLog\(/g) || []).length >= 3,
      (inventory.match(/writeAuditLog\(/g) || []).length >= 1,
      (payments.match(/writeAuditLog\(/g) || []).length >= 1,
      (users.match(/writeAuditLog\(/g) || []).length >= 2,
    ];

    expect(auditWrites.every(Boolean)).toBe(true);
  });

  it("protects audit records from update, delete, and truncate operations", async () => {
    const migration = await readFile(
      `${serverRoot}/prisma/migrations/20261201110000_make_audit_logs_append_only/migration.sql`,
      "utf8"
    );

    const protectsRows = /BEFORE\s+UPDATE\s+OR\s+DELETE\s+ON\s+"audit_logs"/i.test(migration);
    const protectsTruncate = /BEFORE\s+TRUNCATE\s+ON\s+"audit_logs"/i.test(migration);

    expect(protectsRows && protectsTruncate).toBe(true);
  });
});

describe("SEC-SECRET-001 committed credential checks", () => {
  it("does not include a default JWT signing key", async () => {
    const source = await readFile(`${serverRoot}/src/config/env.js`, "utf8");

    const readsOnlyConfiguredKey = /const jwtSecret = process\.env\.JWT_SECRET\s*;/m.test(source);

    expect(readsOnlyConfiguredKey).toBe(true);
  });

  it("requires an operator-provided seed password and blocks production seeding", async () => {
    const source = await readFile(`${serverRoot}/prisma/seed.js`, "utf8");

    const usesProvidedPassword = /process\.env\.DEMO_SEED_PASSWORD/.test(source);
    const blocksProduction = /NODE_ENV\s*===\s*["']production["']/.test(source);
    const hasHardcodedPassword = /const\s+DEMO_PASSWORD\s*=\s*["'`]/.test(source);
    const printsSharedPassword = /password for all/i.test(source);

    expect(usesProvidedPassword).toBe(true);
    expect(blocksProduction).toBe(true);
    expect(hasHardcodedPassword).toBe(false);
    expect(printsSharedPassword).toBe(false);
  });
});

describe("SEC-DEP-001 production configuration checks", () => {
  it("fails startup when production database, trusted origins, or email settings are missing", () => {
    const result = spawnSync(
      process.execPath,
      ["--input-type=module", "-e", "import('./src/config/env.js')"],
      {
        cwd: serverRoot,
        env: {
          ...process.env,
          NODE_ENV: "production",
          JWT_SECRET: "fake-test-jwt-secret-with-more-than-32-characters",
          DATABASE_URL: "",
          CUSTOMER_ORIGIN: "",
          ADMIN_ORIGIN: "",
          BREVO_API_KEY: "",
          BREVO_SENDER_EMAIL: "",
        },
        encoding: "utf8",
      }
    );

    expect(result.status !== 0).toBe(true);
  });
});

describe("SEC-TOKEN-002 JWT algorithm checks", () => {
  it("rejects a correctly signed token using an unapproved algorithm", () => {
    const alternativeToken = jwt.sign(
      { id: 90, email: "fake@example.invalid", role: "ADMIN" },
      env.JWT_SECRET,
      { algorithm: "HS512", expiresIn: "1h" }
    );

    const accepted = verifyToken(alternativeToken) !== null;

    expect(accepted).toBe(false);
  });
});

describe("SEC-AUTH-002 password size checks", () => {
  it("rejects passwords above the supported maximum before hashing", () => {
    const oversizedPassword = "x".repeat(129);
    const registration = registerSchema.safeParse({
      name: "Fake Customer",
      email: "fake@example.invalid",
      password: oversizedPassword,
      phone: "0000000000",
      verificationCode: "123456",
    });
    const login = loginSchema.safeParse({ email: "fake@example.invalid", password: oversizedPassword });
    const reset = resetPasswordSchema.safeParse({
      email: "fake@example.invalid",
      code: "123456",
      newPassword: oversizedPassword,
    });
    const staffCreate = createUserSchema.safeParse({
      name: "Fake Staff",
      email: "staff@example.invalid",
      password: oversizedPassword,
      role: "SALES",
    });

    const allRejected = [registration, login, reset, staffCreate].every((result) => !result.success);

    expect(allRejected).toBe(true);
  });
});

describe("SEC-AUTH-004 persistent IP throttling", () => {
  it("shares an IP request bucket across limiter instances", async () => {
    const counts = new Map();
    prismaMock.authAttempt.deleteMany.mockResolvedValue({ count: 0 });
    prismaMock.authAttempt.upsert.mockImplementation(async ({ where, create }) => {
      const failures = (counts.get(where.key) || 0) + 1;
      counts.set(where.key, failures);
      return { failures, lockedUntil: create.lockedUntil };
    });

    const makeResponse = () => ({
      statusCode: 200,
      headers: {},
      set(name, value) {
        this.headers[name] = value;
        return this;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    });
    const request = { ip: "192.0.2.44" };
    const firstNext = vi.fn();
    const first = createPersistentIpLimiter({ kind: "test-ip", max: 1, windowMs: 60 * 60 * 1000 });
    await first(request, makeResponse(), firstNext);

    const secondNext = vi.fn();
    const restartedInstance = createPersistentIpLimiter({
      kind: "test-ip",
      max: 1,
      windowMs: 60 * 60 * 1000,
    });
    const secondResponse = makeResponse();
    await restartedInstance(request, secondResponse, secondNext);

    expect(firstNext).toHaveBeenCalledTimes(1);
    expect(secondNext).not.toHaveBeenCalled();
    expect(secondResponse.statusCode).toBe(429);
    expect(prismaMock.authAttempt.upsert.mock.calls[0][0].where.key).toBe(
      prismaMock.authAttempt.upsert.mock.calls[1][0].where.key
    );
  });
});

describe("SEC-TOKEN-003 browser token storage checks", () => {
  it("persists access tokens in localStorage and sends bearer authorization", async () => {
    const files = [
      `${serverRoot}/../client/customer/src/services/apiClient.js`,
      `${serverRoot}/../client/customer/src/hooks/useAuth.jsx`,
      `${serverRoot}/../client/admin/src/services/apiClient.js`,
      `${serverRoot}/../client/admin/src/hooks/useAuth.jsx`,
    ];
    const sources = await Promise.all(files.map((file) => readFile(file, "utf8")));
    expect(sources.some((source) => /localStorage\.setItem\(AUTH_TOKEN_KEY/.test(source))).toBe(true);
    expect([sources[0], sources[2]].every((source) => /headers\.Authorization = `Bearer \$\{token\}`/.test(source))).toBe(true);
  });
});

describe("SEC-BIZ-002 stock integrity checks", () => {
  it("enforces nonnegative stock, immutable movements, and conditional decrements", async () => {
    const migrationRoot = `${serverRoot}/prisma/migrations`;
    const migrationDirs = await readdir(migrationRoot, { withFileTypes: true });
    const migrationSql = await Promise.all(
      migrationDirs
        .filter((entry) => entry.isDirectory())
        .map((entry) => readFile(`${migrationRoot}/${entry.name}/migration.sql`, "utf8"))
    );
    const ordersSource = await readFile(`${serverRoot}/src/modules/orders/orders.service.js`, "utf8");
    const hasStockConstraint = migrationSql.some((sql) =>
      /CHECK\s*\(\s*"?stock"?\s*>=\s*0\s*\)/i.test(sql)
    );
    const hasImmutableMovementTrigger = migrationSql.some((sql) =>
      /CREATE\s+TRIGGER\s+stock_movements_immutable/i.test(sql)
    );
    const usesConditionalDecrement =
      /product\.updateMany\([\s\S]*?stock:\s*\{\s*gte:\s*item\.quantity\s*\}/.test(ordersSource);

    expect({ hasStockConstraint, hasImmutableMovementTrigger, usesConditionalDecrement }).toEqual({
      hasStockConstraint: true,
      hasImmutableMovementTrigger: true,
      usesConditionalDecrement: true,
    });
  });
});
