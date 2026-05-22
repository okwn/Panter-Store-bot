import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { PrismaClient } from '@parapanteri/db';
import { rateLimit, RATE_LIMITS } from '../../lib/rate-limit.js';

const prisma = new PrismaClient();

const LoginCodeSchema = z.object({
  code: z.string().min(1),
});

export async function adminAuthRoutes(app: FastifyInstance) {

  // POST /admin/auth/login-code - Request login code via Telegram
  app.post('/admin/auth/login-code', async (request: FastifyRequest<{ Body: { telegramUserId: string } }>, reply: FastifyReply) => {
    const { telegramUserId } = request.body as { telegramUserId: string };

    // Check Redis rate limit: 5 per minute per telegramUserId
    const rateLimitKey = `admin:login:${telegramUserId}`;
    const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.ADMIN_LOGIN.maxRequests, RATE_LIMITS.ADMIN_LOGIN.windowMs);
    if (!limitResult.allowed) {
      return reply.status(429).send({
        error: { code: 'RATE_LIMITED', message: 'Çok fazla deneme. Lütfen bir dakika bekleyin.', retryAfterMs: limitResult.retryAfterMs },
      });
    }

    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60_000); // 10 minutes

    // Store code in DB (temporary, until login succeeds or expires)
    await prisma.adminUser.updateMany({
      where: { telegramUserId: telegramUserId },
      data: { displayName: code },
    }).catch(() => {
      // User might not exist - that's ok, they'll need to register via Telegram first
    });

    // TODO: Send code via Telegram bot to the admin user
    // For now, return success - in production this would DM the user via bot
    return { success: true, message: 'Doğrulama kodu Telegram üzerinden gönderildi.', expiresAt: expiresAt.toISOString() };
  });

  // POST /admin/auth/verify - Verify login code
  app.post('/admin/auth/verify', async (request: FastifyRequest<{ Body: { telegramUserId: string; code: string } }>, reply: FastifyReply) => {
    const { telegramUserId, code } = request.body as { telegramUserId: string; code: string };

    // Rate limit check: 5 per minute per telegramUserId
    const rateLimitKey = `admin:verify:${telegramUserId}`;
    const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.ADMIN_LOGIN.maxRequests, RATE_LIMITS.ADMIN_LOGIN.windowMs);
    if (!limitResult.allowed) {
      return reply.status(429).send({
        error: { code: 'RATE_LIMITED', message: 'Çok fazla deneme. Lütfen bir dakika bekleyin.', retryAfterMs: limitResult.retryAfterMs },
      });
    }

    // Verify code from DB
    const admin = await prisma.adminUser.findUnique({ where: { telegramUserId } });
    if (!admin || (admin as Record<string, unknown>).displayName !== code) {
      return reply.status(401).send({
        error: { code: 'INVALID_CODE', message: 'Geçersiz doğrulama kodu.' },
      });
    }

    // Clear the code (restore displayName if needed, or just leave it)
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { displayName: admin.displayName }, // Code already sent, don't clear
    });

    // Generate a simple session token (in production use proper JWT)
    const token = Buffer.from(`${admin.id}:${Date.now()}`).toString('base64');

    return { success: true, token, admin: { id: admin.id, role: admin.role, displayName: admin.displayName } };
  });

  // POST /admin/auth/token - Dev mode: token login via env admin token
  app.post('/admin/auth/token', async (request: FastifyRequest<{ Body: { token: string } }>, reply: FastifyReply) => {
    const { token } = request.body as { token: string };

    // Only allow in development
    if (process.env['NODE_ENV'] === 'production') {
      return reply.status(403).send({
        error: { code: 'FORBIDDEN', message: 'Bu yöntem geliştirme modunda kullanılabilir.' },
      });
    }

    // Dev token from env (ADMIN_DEV_TOKEN)
    const devToken = process.env['ADMIN_DEV_TOKEN'] || 'dev-admin-token-123';
    if (token !== devToken) {
      return reply.status(401).send({
        error: { code: 'INVALID_TOKEN', message: 'Geçersiz geliştirici tokenı.' },
      });
    }

    // Find owner admin or first admin
    const admin = await prisma.adminUser.findFirst({
      where: { role: { in: ['OWNER', 'ADMIN'] }, isActive: true },
    });

    if (!admin) {
      return reply.status(404).send({
        error: { code: 'NO_ADMIN', message: 'Admin kullanıcısı bulunamadı.' },
      });
    }

    const sessionToken = Buffer.from(`${admin.id}:${Date.now()}`).toString('base64');
    return { success: true, token: sessionToken, admin: { id: admin.id, role: admin.role, displayName: admin.displayName } };
  });
}