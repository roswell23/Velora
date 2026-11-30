export async function writeAuditLog(tx, { actorId, action, entityType, entityId, details }) {
  return tx.auditLog.create({
    data: {
      actorId,
      action,
      entityType,
      entityId: String(entityId),
      details: details ? JSON.stringify(details) : null,
    },
  });
}
