import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient, IncidentType, IncidentSeverity, IncidentStatus } from '@parapanteri/db';
import { requireRole, type AdminContext } from './middleware.js';

const prisma = new PrismaClient();

export async function incidentRoutes(app: FastifyInstance) {
  // List incidents — OWNER or ADMIN
  app.get('/admin/incidents', async (request: FastifyRequest<{
    Querystring: { status?: IncidentStatus; type?: IncidentType; page?: number; perPage?: number }
  }>, reply: FastifyReply) => {
    const { status, type, page = 1, perPage = 20 } = request.query;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (type) where.type = type;

    const [incidents, total] = await Promise.all([
      prisma.incident.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
        include: {
          order: { select: { id: true, publicOrderNo: true } },
          payment: { select: { id: true } },
          customer: { select: { id: true, firstName: true, telegramUserId: true } },
          admin: { select: { id: true, displayName: true } },
        },
      }),
      prisma.incident.count({ where }),
    ]);

    return reply.send({
      data: incidents,
      meta: { total, page, perPage },
    });
  });

  // Get single incident
  app.get('/admin/incidents/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const incident = await prisma.incident.findUnique({
      where: { id: request.params.id },
      include: {
        order: { select: { id: true, publicOrderNo: true, totalAmount: true } },
        payment: { select: { id: true, provider: true, paidAmount: true, transactionHash: true } },
        customer: { select: { id: true, firstName: true, telegramUserId: true } },
        admin: { select: { id: true, displayName: true } },
      },
    });
    if (!incident) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Incident not found' } });
    return reply.send({ data: incident });
  });

  // Create incident — OWNER or ADMIN
  app.post('/admin/incidents', async (request: FastifyRequest<{
    Body: {
      type: IncidentType;
      severity: IncidentSeverity;
      orderId?: string;
      paymentId?: string;
      customerId?: string;
      notes?: string;
    }
  }>, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: AdminContext }).admin;
    if (!admin || (admin.role !== 'OWNER' && admin.role !== 'ADMIN')) {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } });
    }

    const { type, severity, orderId, paymentId, customerId, notes } = request.body;

    // Verify references exist
    if (orderId) {
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Order not found' } });
    }
    if (paymentId) {
      const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
      if (!payment) return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Payment not found' } });
    }

    const incident = await prisma.incident.create({
      data: {
        type,
        severity,
        status: 'OPEN',
        orderId: orderId ?? null,
        paymentId: paymentId ?? null,
        customerId: customerId ?? null,
        notes: notes ?? null,
        adminId: admin.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorAdminId: admin.id,
        action: 'INCIDENT_CREATED',
        entityType: 'Incident',
        entityId: incident.id,
        metadata: { type, severity, orderId, paymentId },
      },
    });

    return reply.status(201).send({ data: { id: incident.id, type, severity, status: 'OPEN' } });
  });

  // Update incident status/notes — OWNER or ADMIN
  app.patch('/admin/incidents/:id', async (request: FastifyRequest<{
    Params: { id: string };
    Body: { status?: IncidentStatus; notes?: string }
  }>, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: AdminContext }).admin;
    if (!admin || (admin.role !== 'OWNER' && admin.role !== 'ADMIN')) {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } });
    }

    const { status, notes } = request.body;
    const updateData: Record<string, unknown> = {};

    if (status) {
      updateData.status = status;
      if (status === 'RESOLVED') {
        updateData.resolvedAt = new Date();
      }
    }
    if (notes !== undefined) updateData.notes = notes;

    const updated = await prisma.incident.update({
      where: { id: request.params.id },
      data: updateData,
    });

    await prisma.auditLog.create({
      data: {
        actorAdminId: admin.id,
        action: 'INCIDENT_UPDATED',
        entityType: 'Incident',
        entityId: updated.id,
        metadata: { status, resolvedAt: updated.resolvedAt },
      },
    });

    return reply.send({ data: { id: updated.id, status: updated.status, resolvedAt: updated.resolvedAt } });
  });
}