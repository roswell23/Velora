import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import prisma from "../../utils/prisma.js";
import { writeAuditLog } from "../../utils/auditLog.js";
import { paginationMeta, parsePagination } from "../../utils/response.js";

function createServiceError(statusCode, code, message, details) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  if (details) error.details = details;
  return error;
}

export async function getCustomerProfile(userId) {
  const customer = await prisma.customer.findUnique({
    where: { userId },
    select: { id: true, name: true, email: true, phone: true, address: true, createdAt: true },
  });

  if (!customer) {
    throw createServiceError(404, "CUSTOMER_NOT_FOUND", "Customer profile not found.");
  }

  return customer;
}

export async function updateCustomerProfile(userId, data) {
  const existing = await prisma.customer.findUnique({ where: { userId }, select: { id: true } });
  if (!existing) {
    throw createServiceError(404, "CUSTOMER_NOT_FOUND", "Customer profile not found.");
  }

  return prisma.$transaction(async (tx) => {
    const profile = await tx.customer.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        phone: data.phone,
        address: data.address || null,
      },
      select: { id: true, name: true, email: true, phone: true, address: true, createdAt: true },
    });
    await tx.user.update({ where: { id: userId }, data: { name: data.name } });
    return profile;
  });
}

export async function listCustomerOrders(userId, query) {
  const customer = await prisma.customer.findUnique({ where: { userId }, select: { id: true } });
  if (!customer) {
    throw createServiceError(404, "CUSTOMER_NOT_FOUND", "Customer profile not found.");
  }
  const { page, limit, skip } = parsePagination(query);
  const where = { customerId: customer.id, source: "ONLINE" };
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: { _count: { select: { items: true } } },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    items: orders.map(({ _count, ...order }) => ({ ...order, itemCount: _count.items })),
    meta: paginationMeta(page, limit, total),
  };
}

export async function getCustomerOrder(userId, orderId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: { select: { userId: true } },
      items: true,
      payment: { select: { amount: true, paidAt: true, method: true } },
    },
  });
  if (!order) {
    throw createServiceError(404, "NOT_FOUND", "Order not found.");
  }
  if (order.customer.userId !== userId || order.source !== "ONLINE") {
    throw createServiceError(403, "FORBIDDEN", "You do not have access to this order.");
  }
  const { customer, ...ownedOrder } = order;
  return ownedOrder;
}

export async function cancelCustomerOrder(userId, orderId) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { customer: { select: { userId: true } } },
    });
    if (!order) {
      throw createServiceError(404, "NOT_FOUND", "Order not found.");
    }
    if (order.customer.userId !== userId || order.source !== "ONLINE") {
      throw createServiceError(403, "FORBIDDEN", "You do not have access to this order.");
    }
    if (order.status !== "PENDING") {
      throw createServiceError(400, "ORDER_NOT_CANCELLABLE", "Only pending orders can be cancelled.");
    }

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
    if (updated.count !== 1) {
      throw createServiceError(400, "ORDER_NOT_CANCELLABLE", "Only pending orders can be cancelled.");
    }

    const cancelledOrder = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    await writeAuditLog(tx, {
      actorId: userId,
      action: "ORDER_CANCELLED",
      entityType: "Order",
      entityId: orderId,
      details: { source: "ONLINE", actor: "CUSTOMER" },
    });
    return cancelledOrder;
  });
}

export async function createOnlineOrder(userId, { items, deliveryAddress, phone }) {
  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({ where: { userId } });
    if (!customer) {
      throw createServiceError(404, "CUSTOMER_NOT_FOUND", "Customer profile not found.");
    }

    const productIds = items.map((item) => item.productId);
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, unitPrice: true, stock: true, isActive: true },
    });
    const productsById = new Map(products.map((product) => [product.id, product]));
    const orderLines = [];
    let total = new Prisma.Decimal(0);

    for (const item of items) {
      const product = productsById.get(item.productId);
      if (!product || !product.isActive) {
        throw createServiceError(
          400,
          "PRODUCT_UNAVAILABLE",
          "One or more selected fragrances are no longer available. Refresh the collection and try again."
        );
      }
      if (product.stock < item.quantity) {
        throw createServiceError(
          400,
          "INSUFFICIENT_STOCK",
          `${product.name} has only ${product.stock} available. Please adjust your bag.`
        );
      }

      const unitPrice = new Prisma.Decimal(product.unitPrice.toString());
      const lineTotal = unitPrice.mul(item.quantity);
      total = total.add(lineTotal);
      orderLines.push({
        productId: product.id,
        productName: product.name,
        unitPrice,
        quantity: item.quantity,
        lineTotal,
      });
    }

    await tx.customer.update({
      where: { id: customer.id },
      data: { phone, address: deliveryAddress },
    });

    const datePart = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    const orderNumber = `VEL-${datePart}-${randomBytes(8).toString("hex").toUpperCase()}`;

    return tx.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        source: "ONLINE",
        status: "PENDING",
        paymentStatus: "UNPAID",
        paymentMethod: "COD",
        deliveryAddress,
        total,
        items: { create: orderLines },
      },
      include: { items: true },
    });
  });
}
