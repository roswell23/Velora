import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

const { prismaMock, verifyPasswordMock, hashPasswordMock, sendVerificationCodeEmailMock } =
  vi.hoisted(() => {
    const mock = {
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      updateMany: vi.fn(),
        count: vi.fn(),
      },
      emailVerificationCode: {
        updateMany: vi.fn(),
        create: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      passwordResetToken: {
        findUnique: vi.fn(),
        updateMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      authAttempt: {
        findUnique: vi.fn(),
        upsert: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      product: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      category: {
        findMany: vi.fn(),
      },
      customer: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        count: vi.fn(),
      },
      order: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      orderItem: {
        groupBy: vi.fn(),
      },
      stockMovement: {
        create: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    };
    mock.$transaction = vi.fn((fn) => fn(mock));
    return {
      prismaMock: mock,
      verifyPasswordMock: vi.fn(),
      hashPasswordMock: vi.fn(),
      sendVerificationCodeEmailMock: vi.fn(),
    };
  });

vi.mock("../src/utils/prisma.js", () => ({ default: prismaMock }));
vi.mock("../src/utils/password.js", () => ({
  hashPassword: hashPasswordMock,
  verifyPassword: verifyPasswordMock,
}));
vi.mock("../src/utils/email.js", () => ({
  sendVerificationCodeEmail: sendVerificationCodeEmailMock,
  sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
}));

import app from "../src/app.js";
import { signToken } from "../src/utils/jwt.js";
import { env } from "../src/config/env.js";
import { createUserSchema, updateUserSchema } from "../src/modules/users/users.schemas.js";

const customer = {
  id: 21,
  name: "Jane Doe",
  email: "jane@example.com",
  role: "CUSTOMER",
  isActive: true,
  tokenVersion: 0,
  passwordHash: "stored-hash",
};

const admin = {
  id: 1,
  name: "Velora Admin",
  email: "admin@example.com",
  role: "ADMIN",
  isActive: true,
  tokenVersion: 0,
};

function bearer(user) {
  return `Bearer ${signToken(user)}`;
}

describe("API verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    customer.tokenVersion = 0;
    admin.tokenVersion = 0;
    prismaMock.user.findUnique.mockImplementation(({ where }) => {
      if (where.email === customer.email) return Promise.resolve(customer);
      if (where.id === customer.id) return Promise.resolve(customer);
      if (where.id === admin.id) return Promise.resolve(admin);
      return Promise.resolve(null);
    });
    prismaMock.user.findMany.mockResolvedValue([]);
    prismaMock.user.count.mockResolvedValue(0);
    prismaMock.order.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.orderItem.groupBy.mockResolvedValue([]);
    prismaMock.authAttempt.findUnique.mockResolvedValue(null);
    prismaMock.authAttempt.upsert.mockResolvedValue({ failures: 1 });
    prismaMock.authAttempt.update.mockResolvedValue({});
    prismaMock.authAttempt.deleteMany.mockResolvedValue({ count: 0 });
    verifyPasswordMock.mockResolvedValue(true);
    hashPasswordMock.mockResolvedValue("hashed-password");
    sendVerificationCodeEmailMock.mockResolvedValue(undefined);
  });

  it("returns the standard health envelope", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { status: "ok", service: "VÉLORA API" },
    });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBeDefined();
  });

  it("returns a normal signed-out session state without an unauthorized response", async () => {
    const response = await request(app).get("/api/auth/session");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ user: null });
  });

  it("returns the current user from the session status endpoint", async () => {
    const response = await request(app)
      .get("/api/auth/session")
      .set("Authorization", bearer(admin));

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ id: admin.id, role: "ADMIN" });
  });

  it("rejects JSON request bodies larger than the configured limit", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ payload: "x".repeat(1024 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("rejects invalid login input before querying the database", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "not-an-email",
      password: "",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it("returns a generic error for invalid customer credentials", async () => {
    verifyPasswordMock.mockResolvedValue(false);

    const response = await request(app).post("/api/auth/login").send({
      email: customer.email,
      password: "incorrect-password",
    });

    expect(response.status).toBe(401);
    expect(response.body.error).toMatchObject({
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password.",
    });
  });

  it("locks a fake account after repeated invalid credentials", async () => {
    verifyPasswordMock.mockResolvedValue(false);
    let failures = 0;
    prismaMock.authAttempt.upsert.mockImplementation(async ({ where, create }) => {
      if (where.key.startsWith("ip:")) {
        return { failures: 1, lockedUntil: create.lockedUntil };
      }
      failures += 1;
      return { failures };
    });

    const statuses = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(app).post("/api/auth/login").send({
        email: customer.email,
        password: "fake-wrong-password",
      });
      statuses.push(response.status);
    }

    expect(statuses).toEqual([401, 401, 401, 401, 429]);
    expect(prismaMock.authAttempt.update).toHaveBeenCalled();
  });

  it("TC-AUTH-04 rejects customer accounts on the staff login endpoint", async () => {
    const response = await request(app).post("/api/auth/staff-login").send({
      email: customer.email,
      password: "correct-password",
    });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid email or password.");
    expect(verifyPasswordMock).not.toHaveBeenCalled();
  });

  it("TC-AUTH-03 returns a safe customer identity and token after valid login", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: customer.email,
      password: "correct-password",
    });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({
      id: customer.id,
      email: customer.email,
      role: "CUSTOMER",
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    const cookies = response.headers["set-cookie"] || [];
    const hasHttpOnlySessionCookie = cookies.some(
      (cookie) => cookie.startsWith("velora_session=") && cookie.includes("HttpOnly")
    );
    expect({ tokenInBody: response.body.data.token !== undefined, hasHttpOnlySessionCookie }).toEqual({
      tokenInBody: false,
      hasHttpOnlySessionCookie: true,
    });
  });

  it("authenticates with an HttpOnly cookie and checks CSRF on cookie-authenticated writes", async () => {
    const loginResponse = await request(app).post("/api/auth/login").send({
      email: customer.email,
      password: "correct-password",
    });
    const cookies = loginResponse.headers["set-cookie"] || [];
    const sessionCookie = cookies.find((cookie) => cookie.startsWith("velora_session="))?.split(";")[0];
    const csrfCookie = cookies.find((cookie) => cookie.startsWith("velora_csrf="))?.split(";")[0];
    const csrfToken = decodeURIComponent(csrfCookie?.slice("velora_csrf=".length) || "");

    prismaMock.customer.findUnique.mockResolvedValue({
      id: 10,
      userId: customer.id,
      name: "Fake Customer",
      email: customer.email,
      phone: "0000000000",
      address: "Fake Address",
    });
    const profileResponse = await request(app)
      .get("/api/my/profile")
      .set("Cookie", [sessionCookie, csrfCookie]);
    const rejectedWrite = await request(app)
      .post("/api/auth/reset-password")
      .set("Cookie", [sessionCookie, csrfCookie])
      .set("Origin", env.CUSTOMER_ORIGIN)
      .send({ token: "fake-token", newPassword: "NewFakePassword123!" });
    const acceptedCsrf = await request(app)
      .post("/api/auth/reset-password")
      .set("Cookie", [sessionCookie, csrfCookie])
      .set("Origin", env.CUSTOMER_ORIGIN)
      .set("X-CSRF-Token", csrfToken)
      .send({ token: "fake-token", newPassword: "NewFakePassword123!" });

    expect(loginResponse.status).toBe(200);
    expect(profileResponse.status).toBe(200);
    expect(rejectedWrite.status).toBe(403);
    expect(rejectedWrite.body.error.code).toBe("CSRF_REJECTED");
    expect(acceptedCsrf.status).toBe(400);
    expect(acceptedCsrf.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
  });

  it("TC-ADM-01 requires an admin role for user management", async () => {
    const noToken = await request(app).get("/api/users");
    const customerToken = await request(app)
      .get("/api/users")
      .set("Authorization", bearer(customer));

    expect(noToken.status).toBe(401);
    expect(customerToken.status).toBe(403);
    expect(customerToken.body.error.code).toBe("FORBIDDEN");
    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it("rejects forged and expired bearer tokens before protected data access", async () => {
    const expired = jwt.sign(
      { id: customer.id, email: customer.email, role: customer.role },
      env.JWT_SECRET,
      { expiresIn: -1 }
    );
    const forged = jwt.sign(
      { id: admin.id, email: admin.email, role: admin.role },
      "test-only-wrong-signing-key",
      { expiresIn: "1h" }
    );

    const expiredResponse = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${expired}`);
    const forgedResponse = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${forged}`);

    expect(expiredResponse.status).toBe(401);
    expect(forgedResponse.status).toBe(401);
    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it("scopes customer profile lookup to the authenticated identity", async () => {
    prismaMock.customer.findUnique.mockResolvedValue({
      id: 10,
      userId: customer.id,
      name: "Fake Customer",
      email: customer.email,
      phone: "0000000000",
      address: "Fake Address",
    });

    const response = await request(app)
      .get("/api/my/profile?userId=1")
      .set("Authorization", bearer(customer));

    expect(response.status).toBe(200);
    expect(prismaMock.customer.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: customer.id } })
    );
  });

  it("strips unauthorized properties from user create and update schemas", () => {
    const create = createUserSchema.parse({
      name: "Fake Staff",
      email: "staff@example.invalid",
      password: "FakePassword123!",
      role: "SALES",
      isActive: false,
      passwordHash: "attacker-value",
    });
    const update = updateUserSchema.parse({
      name: "Fake Staff",
      isAdmin: true,
      passwordHash: "attacker-value",
    });

    expect(create).not.toHaveProperty("isActive");
    expect(create).not.toHaveProperty("passwordHash");
    expect(update).not.toHaveProperty("isAdmin");
    expect(update).not.toHaveProperty("passwordHash");
  });

  it("TC-ADM-01 allows an admin to list staff users with pagination metadata", async () => {
    prismaMock.user.findMany.mockResolvedValue([
      { ...admin, createdAt: "2026-01-01T00:00:00.000Z" },
    ]);
    prismaMock.user.count.mockResolvedValue(1);

    const response = await request(app)
      .get("/api/users?page=1&limit=10")
      .set("Authorization", bearer(admin));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 10 })
    );
  });

  it("rejects malformed staff user pagination and oversized search values", async () => {
    const response = await request(app)
      .get("/api/users?page=not-a-number&limit=1000")
      .set("Authorization", bearer(admin));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(prismaMock.user.findMany).not.toHaveBeenCalled();

    const oversizedSearch = await request(app)
      .get("/api/users")
      .query({ search: "x".repeat(101) })
      .set("Authorization", bearer(admin));

    expect(oversizedSearch.status).toBe(400);
    expect(oversizedSearch.body.error.code).toBe("VALIDATION_ERROR");
    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it("rejects malformed staff user IDs before updating", async () => {
    const response = await request(app)
      .patch("/api/users/not-a-number")
      .set("Authorization", bearer(admin))
      .send({ isActive: false });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it("TC-ECA-01 lists active products with pagination metadata", async () => {
    prismaMock.product.findMany.mockResolvedValue([
      {
        id: 1,
        name: "Vanille Noire",
        brand: "VÉLORA Atelier",
        unitPrice: "150.00",
        stock: 10,
        reorderLevel: 5,
        isActive: true,
        category: { id: 3, name: "Oriental" },
      },
    ]);
    prismaMock.product.count.mockResolvedValue(12);

    const response = await request(app).get("/api/products?page=2&limit=9&sort=price_asc");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      meta: { page: 2, limit: 9, total: 12, totalPages: 2 },
    });
    expect(prismaMock.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ isActive: true }),
        orderBy: { unitPrice: "asc" },
        skip: 9,
        take: 9,
      })
    );
  });

  it("TC-ECA-03 and TC-ECA-04 fetch active product by id and return 404 when missing", async () => {
    prismaMock.product.findFirst
      .mockResolvedValueOnce({
        id: 1,
        name: "Vanille Noire",
        isActive: true,
        category: { id: 3, name: "Oriental" },
      })
      .mockResolvedValueOnce(null);

    const okResponse = await request(app).get("/api/products/1");
    expect(okResponse.status).toBe(200);
    expect(okResponse.body.data).toMatchObject({ id: 1, name: "Vanille Noire" });

    const missingResponse = await request(app).get("/api/products/999");
    expect(missingResponse.status).toBe(404);
    expect(missingResponse.body.error.code).toBe("NOT_FOUND");
  });

  it("lists public fragrance categories", async () => {
    prismaMock.category.findMany.mockResolvedValue([
      { id: 1, name: "Woody" },
      { id: 2, name: "Floral" },
    ]);

    const response = await request(app).get("/api/categories");
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
  });

  it("TC-SAL-02 allows admin/sales to create a walk-in customer and rejects inventory", async () => {
    const inventoryStaff = {
      id: 4,
      name: "Ian",
      email: "inv@example.com",
      role: "INVENTORY",
      isActive: true,
      tokenVersion: 0,
    };
    prismaMock.user.findUnique.mockImplementation(({ where }) => {
      if (where.id === admin.id) return Promise.resolve(admin);
      if (where.id === inventoryStaff.id) return Promise.resolve(inventoryStaff);
      return Promise.resolve(null);
    });
    prismaMock.customer.create.mockResolvedValue({
      id: 10,
      name: "Elena Santos",
      phone: "+639171234567",
      userId: null,
      _count: { orders: 0 },
    });

    const forbidden = await request(app)
      .post("/api/customers")
      .set("Authorization", bearer(inventoryStaff))
      .send({ name: "Elena Santos", phone: "+639171234567" });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post("/api/customers")
      .set("Authorization", bearer(admin))
      .send({ name: "Elena Santos", phone: "+639171234567" });
    expect(created.status).toBe(201);
    expect(created.body.data.name).toBe("Elena Santos");
  });

  it("TC-SAL-03 creates an INTERNAL walk-in order with recalculated total", async () => {
    prismaMock.customer.findUnique.mockResolvedValue({ id: 10, name: "Elena Santos", address: null });
    prismaMock.product.findMany.mockResolvedValue([
      { id: 1, name: "Vanille Noire", unitPrice: "150.00", stock: 5, isActive: true },
    ]);
    prismaMock.order.create.mockResolvedValue({
      id: 20,
      orderNumber: "VEL-20261126-ABCD",
      source: "INTERNAL",
      status: "PENDING",
      total: "300.00",
      items: [{ productId: 1, quantity: 2 }],
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", bearer(admin))
      .send({ customerId: 10, items: [{ productId: 1, quantity: 2 }] });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ source: "INTERNAL", status: "PENDING" });
  });

  it("TC-INV-03 records stock-in and logs STOCK_IN movement", async () => {
    prismaMock.product.findUnique.mockResolvedValue({ id: 1, name: "Vanille Noire", stock: 2 });
    prismaMock.product.update.mockResolvedValue({ id: 1, name: "Vanille Noire", stock: 12 });
    prismaMock.stockMovement.create.mockResolvedValue({ id: 5, type: "STOCK_IN", quantity: 10 });

    const response = await request(app)
      .post("/api/inventory/stock-in")
      .set("Authorization", bearer(admin))
      .send({ productId: 1, quantity: 10, unitCost: 45, supplierName: "Grasse Botanicals" });

    expect(response.status).toBe(201);
    expect(response.body.data.product.stock).toBe(12);
    expect(prismaMock.stockMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ productId: 1, type: "STOCK_IN", quantity: 10 }),
      })
    );
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: admin.id,
        action: "STOCK_IN_RECORDED",
        entityType: "StockMovement",
        entityId: "5",
        details: JSON.stringify({ productId: 1, quantity: 10 }),
      }),
    });
  });

  it("TC-INV-06 and TC-INV-07 fulfills PENDING order or rejects insufficient stock", async () => {
    prismaMock.order.findUnique.mockResolvedValue({
      id: 20,
      orderNumber: "VEL-20261126-ABCD",
      status: "PENDING",
      items: [{ productId: 1, productName: "Vanille Noire", quantity: 5 }],
    });
    prismaMock.product.findUnique.mockResolvedValueOnce({ id: 1, name: "Vanille Noire", stock: 2 });

    const shortRes = await request(app)
      .post("/api/orders/20/fulfill")
      .set("Authorization", bearer(admin));
    expect(shortRes.status).toBe(400);
    expect(shortRes.body.error.code).toBe("INSUFFICIENT_STOCK");

    prismaMock.product.findUnique.mockResolvedValueOnce({ id: 1, name: "Vanille Noire", stock: 10 });
    prismaMock.product.updateMany.mockResolvedValueOnce({ count: 0 });
    const changedStockRes = await request(app)
      .post("/api/orders/20/fulfill")
      .set("Authorization", bearer(admin));
    expect(changedStockRes.status).toBe(400);
    expect(changedStockRes.body.error.code).toBe("INSUFFICIENT_STOCK");
    expect(prismaMock.stockMovement.create).not.toHaveBeenCalled();

    prismaMock.product.findUnique.mockResolvedValueOnce({ id: 1, name: "Vanille Noire", stock: 10 });
    prismaMock.product.updateMany.mockResolvedValueOnce({ count: 1 });
    prismaMock.stockMovement.create.mockResolvedValue({ id: 6, type: "SALE", quantity: -5 });
    prismaMock.order.update.mockResolvedValue({ id: 20, status: "FULFILLED" });

    const okRes = await request(app)
      .post("/api/orders/20/fulfill")
      .set("Authorization", bearer(admin));
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.status).toBe("FULFILLED");
  });

  it("fulfills a fake order only once when duplicate requests race", async () => {
    let claimed = false;
    prismaMock.order.findUnique.mockResolvedValue({
      id: 20,
      orderNumber: "VEL-FAKE-ORDER",
      status: "PENDING",
      items: [{ productId: 1, productName: "Fake Fragrance", quantity: 2 }],
    });
    prismaMock.order.updateMany.mockImplementation(async () => {
      if (claimed) return { count: 0 };
      claimed = true;
      return { count: 1 };
    });
    prismaMock.product.findUnique.mockResolvedValue({ id: 1, name: "Fake Fragrance", stock: 10 });
    prismaMock.product.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.stockMovement.create.mockResolvedValue({ id: 10, type: "SALE", quantity: -2 });
    prismaMock.order.update.mockResolvedValue({ id: 20, status: "FULFILLED" });

    const fulfill = () =>
      request(app).post("/api/orders/20/fulfill").set("Authorization", bearer(admin));
    const responses = await Promise.all([fulfill(), fulfill()]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
    expect(prismaMock.order.updateMany).toHaveBeenCalledTimes(2);
    expect(prismaMock.product.updateMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.stockMovement.create).toHaveBeenCalledTimes(1);
  });

  it("TC-AUTH-01 sends a 6-digit registration code and rejects invalid codes", async () => {
    const sendRes = await request(app).post("/api/auth/register/send-code").send({
      email: "newcustomer@example.com",
    });

    expect(sendRes.status).toBe(200);
    expect(prismaMock.emailVerificationCode.create).toHaveBeenCalled();
    expect(sendVerificationCodeEmailMock).toHaveBeenCalledWith(
      "newcustomer@example.com",
      expect.stringMatching(/^\d{6}$/)
    );

    prismaMock.emailVerificationCode.findFirst.mockResolvedValue(null);
    const badRegRes = await request(app).post("/api/auth/register").send({
      name: "New Customer",
      email: "newcustomer@example.com",
      password: "Password123!",
      phone: "+639171234567",
      verificationCode: "123456",
    });

    expect(badRegRes.status).toBe(400);
    expect(badRegRes.body.error.code).toBe("INVALID_OR_EXPIRED_CODE");
  });

  it("TC-AUTH-08 resets customer password using a valid 6-digit code", async () => {
    prismaMock.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.passwordResetToken.findUnique.mockResolvedValue({
      id: 9,
      userId: customer.id,
      usedAt: null,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      user: customer,
    });

    const resetRes = await request(app).post("/api/auth/reset-password").send({
      email: customer.email,
      code: "654321",
      newPassword: "NewPassword123!",
    });

    expect(resetRes.status).toBe(200);
    expect(prismaMock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: customer.id } })
    );
    expect(prismaMock.passwordResetToken.update).not.toHaveBeenCalled();
    expect(prismaMock.passwordResetToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 9, usedAt: null }) })
    );
  });

  it("consumes a reset code once when two fake reset requests race", async () => {
    prismaMock.passwordResetToken.findUnique.mockResolvedValue({
      id: 10,
      userId: customer.id,
      usedAt: null,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      user: customer,
    });
    let consumed = false;
    prismaMock.passwordResetToken.updateMany.mockImplementation(async ({ where }) => {
      if (consumed || where.usedAt !== null) return { count: 0 };
      consumed = true;
      return { count: 1 };
    });

    const sendReset = () =>
      request(app).post("/api/auth/reset-password").send({
        email: customer.email,
        code: "123456",
        newPassword: "NewFakePassword123!",
      });
    const responses = await Promise.all([sendReset(), sendReset()]);
    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 400]);
    expect(prismaMock.user.update).toHaveBeenCalledTimes(1);
  });

  it("invalidates an existing fake access token after password reset", async () => {
    const oldToken = bearer(customer);
    prismaMock.passwordResetToken.findUnique.mockResolvedValue({
      id: 11,
      userId: customer.id,
      usedAt: null,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      user: customer,
    });
    prismaMock.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.user.update.mockImplementation(async ({ data }) => {
      if (data.tokenVersion?.increment) customer.tokenVersion += data.tokenVersion.increment;
      return customer;
    });
    prismaMock.customer.findUnique.mockResolvedValue({
      id: 10,
      userId: customer.id,
      name: "Fake Customer",
      email: customer.email,
      phone: "0000000000",
      address: "Fake Address",
    });

    const resetResponse = await request(app).post("/api/auth/reset-password").send({
      email: customer.email,
      code: "123456",
      newPassword: "NewFakePassword123!",
    });
    const oldTokenResponse = await request(app)
      .get("/api/my/profile")
      .set("Authorization", oldToken);

    expect(resetResponse.status).toBe(200);
    expect(oldTokenResponse.status).toBe(401);
  });
});
