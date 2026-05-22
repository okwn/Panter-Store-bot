import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient, AdminRole } from '@parapanteri/db';
import { AdminRoleSchema } from '@parapanteri/shared';
import { requireRole, type AdminContext } from './middleware.js';

const prisma = new PrismaClient();

export async function adminManagementRoutes(app: FastifyInstance) {
  // List all admins — OWNER or ADMIN
  app.get('/admin/admins', async (request: FastifyRequest, reply: FastifyReply) => {
    const admins = await prisma.adminUser.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, telegramUserId: true, username: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
    return reply.send({ data: admins });
  });

  // Get single admin
  app.get('/admin/admins/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const admin = await prisma.adminUser.findUnique({
      where: { id: request.params.id },
      select: { id: true, telegramUserId: true, username: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
    if (!admin) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Admin not found' } });
    return reply.send({ data: admin });
  });

  // Add new admin — OWNER only
  app.post('/admin/admins', async (request: FastifyRequest<{
    Body: { telegramUserId: string; username?: string; displayName: string; role: AdminRole }
  }>, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: AdminContext }).admin;
    if (!admin || admin.role !== 'OWNER') {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Only OWNER can add admins' } });
    }

    const { telegramUserId, username, displayName, role } = request.body;

    const existing = await prisma.adminUser.findUnique({ where: { telegramUserId } });
    if (existing) {
      return reply.status(409).send({ error: { code: 'CONFLICT', message: 'Admin with this Telegram ID already exists' } });
    }

    const newAdmin = await prisma.adminUser.create({
      data: { telegramUserId, username: username ?? null, displayName, role, isActive: true },
    });

    await prisma.auditLog.create({
      data: {
        actorAdminId: admin.id,
        action: 'ADMIN_CREATED',
        entityType: 'AdminUser',
        entityId: newAdmin.id,
        metadata: { telegramUserId, role, displayName },
      },
    });

    return reply.status(201).send({ data: { id: newAdmin.id, telegramUserId, role } });
  });

  // Update admin role — OWNER only
  app.patch('/admin/admins/:id/role', async (request: FastifyRequest<{
    Params: { id: string };
    Body: { role: AdminRole }
  }>, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: AdminContext }).admin;
    if (!admin || admin.role !== 'OWNER') {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Only OWNER can change roles' } });
    }

    const { id } = request.params;
    const { role } = request.body;

    // Cannot demote last OWNER
    if (role !== 'OWNER') {
      const current = await prisma.adminUser.findUnique({ where: { id } });
      if (current?.role === 'OWNER') {
        const ownerCount = await prisma.adminUser.count({ where: { role: 'OWNER', isActive: true } });
        if (ownerCount <= 1) {
          return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Cannot demote the last OWNER' } });
        }
      }
    }

    const updated = await prisma.adminUser.update({ where: { id }, data: { role } });

    await prisma.auditLog.create({
      data: {
        actorAdminId: admin.id,
        action: 'ADMIN_ROLE_CHANGED',
        entityType: 'AdminUser',
        entityId: id,
        metadata: { newRole: role },
      },
    });

    return reply.send({ data: { id: updated.id, role: updated.role } });
  });

  // Deactivate admin — OWNER only
  app.delete('/admin/admins/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: AdminContext }).admin;
    if (!admin || admin.role !== 'OWNER') {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Only OWNER can remove admins' } });
    }

    const { id } = request.params;

    // Cannot remove last OWNER
    const target = await prisma.adminUser.findUnique({ where: { id } });
    if (target?.role === 'OWNER') {
      const ownerCount = await prisma.adminUser.count({ where: { role: 'OWNER', isActive: true } });
      if (ownerCount <= 1) {
        return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Cannot remove the last OWNER' } });
      }
    }

    // Cannot remove self
    if (id === admin.id) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Cannot remove yourself' } });
    }

    await prisma.adminUser.update({ where: { id }, data: { isActive: false } });

    await prisma.auditLog.create({
      data: {
        actorAdminId: admin.id,
        action: 'ADMIN_DEACTIVATED',
        entityType: 'AdminUser',
        entityId: id,
        metadata: { deactivatedBy: admin.id },
      },
    });

    return reply.status(204).send();
  });
}