import { Prisma } from "@prisma/client";
import prisma from "../../utils/prisma.js";

export async function getDashboardSummary() {
  const [payments, unpaidOrders, stockIns] = await Promise.all([
    prisma.payment.aggregate({ _sum: { amount: true } }),
    prisma.order.aggregate({
      where: { status: "FULFILLED", paymentStatus: "UNPAID" },
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.stockMovement.findMany({
      where: { type: "STOCK_IN" },
      select: { quantity: true, unitCost: true },
    }),
  ]);

  const inventoryPurchaseCost = stockIns.reduce((total, movement) => {
    if (!movement.unitCost) return total;
    return total.add(movement.unitCost.mul(movement.quantity));
  }, new Prisma.Decimal(0));

  return {
    paidRevenue: (payments._sum.amount || new Prisma.Decimal(0)).toFixed(2),
    unpaidReceivables: (unpaidOrders._sum.total || new Prisma.Decimal(0)).toFixed(2),
    unpaidOrderCount: unpaidOrders._count._all,
    inventoryPurchaseCost: inventoryPurchaseCost.toFixed(2),
    stockInCount: stockIns.length,
  };
}

export async function getActivitySummary(range = "30d") {
  const dayCount = Number.parseInt(range, 10);
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  end.setUTCDate(end.getUTCDate() + 1);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - dayCount);

  const [orders, payments] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: start, lt: end } },
      select: { createdAt: true },
    }),
    prisma.payment.findMany({
      where: { paidAt: { gte: start, lt: end } },
      select: { paidAt: true },
    }),
  ]);

  const days = new Map();
  for (let date = new Date(start); date < end; date.setUTCDate(date.getUTCDate() + 1)) {
    const key = date.toISOString().slice(0, 10);
    days.set(key, { date: key, orders: 0, payments: 0 });
  }

  for (const order of orders) {
    const day = days.get(order.createdAt.toISOString().slice(0, 10));
    if (day) day.orders += 1;
  }
  for (const payment of payments) {
    const day = days.get(payment.paidAt.toISOString().slice(0, 10));
    if (day) day.payments += 1;
  }

  return [...days.values()];
}
