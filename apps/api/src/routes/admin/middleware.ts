import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient, AdminRole } from '@parapanteri/db';
import { ROLE_PERMISSIONS, PERMISSIONS, type Permission } from '@parapanteri/shared';

const prisma = new PrismaClient();

function parseToken(token: string): { adminId: string; timestamp: number } | null {
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    const parts = decoded.split(':');
    if (parts.length < 2) return null;
    return { adminId: parts[0], timestamp: parseInt(parts[1], 10) };
  } catch {
    return null;
  }
}

export interface AdminContext {
  id: string;
  role: AdminRole;
  displayName: string;
  permissions: Permission[];
}

function getPermissions(role: AdminRole): Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const authHeader = request.headers['authorization'];
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return reply.status(401).send({ error: { code: 'UNAUTHORIZED', message: 'Giriş yapmalısınız' } });
  }

  const parsed = parseToken(token);
  if (!parsed) {
    return reply.status(401).send({ error: { code: 'INVALID_TOKEN', message: 'Geçersiz oturum' } });
  }

  const maxAge = 24 * 60 * 60 * 1000;
  if (Date.now() - parsed.timestamp > maxAge) {
    return reply.status(401).send({ error: { code: 'TOKEN_EXPIRED', message: 'Oturum süresi dolmuş' } });
  }

  const admin = await prisma.adminUser.findUnique({ where: { id: parsed.adminId } });
  if (!admin || !admin.isActive) {
    return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Yetkiniz bulunmuyor' } });
  }

  const permissions = getPermissions(admin.role as AdminRole);
  (request as FastifyRequest & { admin?: AdminContext }).admin = {
    id: admin.id,
    role: admin.role as AdminRole,
    displayName: admin.displayName,
    permissions,
  };
}

export function requirePermission(permission: Permission) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: AdminContext }).admin;
    if (!admin) {
      return reply.status(401).send({ error: { code: 'UNAUTHORIZED', message: 'Giriş yapmalısınız' } });
    }
    if (!admin.permissions.includes(permission)) {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: `Bu işlem için ${permission} yetkisi gerekli` } });
    }
  };
}

export function requireRole(...roles: AdminRole[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const admin = (request as FastifyRequest & { admin?: AdminContext }).admin;
    if (!admin) {
      return reply.status(401).send({ error: { code: 'UNAUTHORIZED', message: 'Giriş yapmalısınız' } });
    }
    if (!roles.includes(admin.role)) {
      return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Bu işlem için yeterli rol yetkisi gerekli' } });
    }
  };
}

export async function adminAuthPlugin(app: FastifyInstance) {
  app.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.url.startsWith('/admin/') && !request.url.startsWith('/admin/auth')) {
      await requireAdmin(request, reply);
    }
  });
}