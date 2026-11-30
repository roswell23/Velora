import prisma from "../../utils/prisma.js";
import { hashPassword } from "../../utils/password.js";
import { writeAuditLog } from "../../utils/auditLog.js";

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
};

export async function listUsers({ search, limit, skip }) {
  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ],
        role: { not: "CUSTOMER" },
      }
    : { role: { not: "CUSTOMER" } };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: USER_SELECT,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count({ where }),
  ]);
  return { users, total };
}

export async function createUser({ name, email, password, role }, actorUserId) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const err = new Error("An account with that email already exists.");
    err.statusCode = 409;
    err.code = "EMAIL_EXISTS";
    throw err;
  }
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name, email, passwordHash, role },
      select: USER_SELECT,
    });
    await writeAuditLog(tx, {
      actorId: actorUserId,
      action: "USER_CREATED",
      entityType: "User",
      entityId: user.id,
      details: { role },
    });
    return user;
  });
}

export async function updateUser(id, data, actorUserId) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id } });
    if (!user) {
      const err = new Error("User not found.");
      err.statusCode = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    const updatedUser = await tx.user.update({ where: { id }, data, select: USER_SELECT });
    await writeAuditLog(tx, {
      actorId: actorUserId,
      action: "USER_UPDATED",
      entityType: "User",
      entityId: id,
      details: Object.keys(data),
    });
    return updatedUser;
  });
}
