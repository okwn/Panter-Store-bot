import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import { getAuditLogs } from '@parapanteri/db';

const prisma = new PrismaClient();

export async function adminAuditRoutes(app: FastifyInstance) {
  // GET /admin/audit-logs
  app.get('/admin/audit-logs', async (request: FastifyRequest<{
    Querystring: { entityType?: string; entityId?: string; page?: string; perPage?: string }
  }>, reply: FastifyReply) => {
    const query = request.query;
    const page = parseInt(query.page || '1');
    const perPage = parseInt(query.perPage || '50');

    const where: Record<string, unknown> = {};
    if (query.entityType) where.entityType = query.entityType;
    if (query.entityId) where.entityId = query.entityId;

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        include: { actorAdmin: { select: { id: true, displayName: true, role: true } } },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return reply.send({ data: items, meta: { total, page, perPage } });
  });

  // GET /admin/audit-logs/export — OWNER only, CSV export
  app.get('/admin/audit-logs/export', async (request: FastifyRequest<{
    Querystring: { entityType?: string; fromDate?: string; toDate?: string }
  }>, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: { id: string; role: string } }).admin;
    if (!admin || admin.role !== 'OWNER') {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'OWNER only' } });
    }

    const where: Record<string, unknown> = {};
    if (request.query.entityType) where.entityType = request.query.entityType;
    if (request.query.fromDate || request.query.toDate) {
      where.createdAt = {};
      if (request.query.fromDate) (where.createdAt as Record<string, unknown>).gte = new Date(request.query.fromDate);
      if (request.query.toDate) (where.createdAt as Record<string, unknown>).lte = new Date(request.query.toDate);
    }

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10000,
      include: { actorAdmin: { select: { displayName: true } } },
    });

    const csv = [
      ['id', 'action', 'entityType', 'entityId', 'admin', 'timestamp', 'metadata'].join(','),
      ...logs.map((l) => [
        l.id,
        l.action,
        l.entityType,
        l.entityId,
        l.actorAdmin?.displayName || '',
        l.createdAt.toISOString(),
        JSON.stringify(l.metadata || {}).replace(/"/g, '""'),
      ].join(',')),
    ].join('\n');

    reply.header('Content-Type', 'text/csv');
    reply.header('Content-Disposition', 'attachment; filename="audit-logs.csv"');
    return reply.send(csv);
  });
}