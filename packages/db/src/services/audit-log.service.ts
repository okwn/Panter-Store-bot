import { PrismaClient, AuditLog, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

export async function logAudit(data: {
  actorAdminId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
}): Promise<AuditLog> {
  return prisma.auditLog.create({
    data: {
      actorAdminId: data.actorAdminId ?? null,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      metadata: (data.metadata ?? null) as Prisma.InputJsonValue,
    },
  });
}

export async function getAuditLogs(entityType?: string, entityId?: string) {
  const where: Prisma.AuditLogWhereInput = {};
  if (entityType) where.entityType = entityType;
  if (entityId) where.entityId = entityId;

  return prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}