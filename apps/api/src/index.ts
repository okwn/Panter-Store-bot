import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from '@parapanteri/config';
import { PrismaClient } from '@parapanteri/db';
import { productsRoutes } from './routes/products.js';
import { ordersRoutes } from './routes/orders.js';
import { adminAuthPlugin } from './routes/admin/middleware.js';
import { adminAuthRoutes } from './routes/admin/auth.js';
import { dashboardRoutes } from './routes/admin/dashboard.js';
import { adminProductsRoutes } from './routes/admin/products.js';
import { adminOrdersRoutes } from './routes/admin/orders.js';
import { adminStockRoutes } from './routes/admin/stock.js';
import { adminCustomersRoutes } from './routes/admin/customers.js';
import { adminGroupsRoutes } from './routes/admin/groups.js';
import { adminCampaignsRoutes } from './routes/admin/campaigns.js';
import { adminAuditRoutes } from './routes/admin/audit.js';
import { adminSettingsRoutes } from './routes/admin/settings.js';
import { adminPaymentsRoutes } from './routes/admin/payments.js';
import { adminDeliveryRoutes } from './routes/admin/delivery.js';
import { adminAdRoutes } from './routes/admin/ads.js';
import { adminManagementRoutes } from './routes/admin/admins.js';
import { adminSystemRoutes } from './routes/admin/system.js';
import { incidentRoutes } from './routes/admin/incidents.js';
import { webhookRoutes } from './routes/webhooks.js';
import { paymentsRoutes } from './routes/payments.js';
import { successRoutes } from './routes/success.js';
import { cancelRoutes } from './routes/cancel.js';
import { redis } from './lib/redis.js';
import { requireRole } from './routes/admin/middleware.js';
import { applyRateLimit } from './lib/rate-limit.js';

const prisma = new PrismaClient();

async function buildApp() {
  const app = Fastify({ logger: { level: env.LOG_LEVEL } });
  await app.register(cors, { origin: true, credentials: true });

  // NG-3 & NG-4: Fail fast in production if critical env vars are missing
  if (env.NODE_ENV === 'production') {
    if (env.STRIPE_SECRET_KEY && !env.STRIPE_WEBHOOK_SECRET) {
      throw new Error('STRIPE_WEBHOOK_SECRET is required in production when Stripe is configured — set it in .env.production');
    }
    if (!env.BOT_USERNAME) {
      throw new Error('BOT_USERNAME is required in production — set it in .env.production');
    }
  }

  // NG-1: Apply global rate limit to all routes (100 req/min per IP)
  await applyRateLimit(app, {
    maxRequests: 100,
    windowMs: 60_000,
    keyPrefix: 'global',
  });

  // GET /health — lightweight liveness probe
  app.get('/health', async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', timestamp: new Date().toISOString() };
    } catch {
      return { status: 'degraded', timestamp: new Date().toISOString() };
    }
  });

  // GET /ready — full readiness check (DB + Redis + required env)
  app.get('/ready', async (_request, reply) => {
    const checks: Record<string, string> = {};
    let allHealthy = true;

    // DB check
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.db = 'ok';
    } catch {
      checks.db = 'error';
      allHealthy = false;
    }

    // Redis check
    try {
      const pong = await redis.ping();
      checks.redis = pong === 'PONG' ? 'ok' : 'error';
      if (pong !== 'PONG') allHealthy = false;
    } catch {
      checks.redis = 'error';
      allHealthy = false;
    }

    // Required env vars
    if (env.BOT_TOKEN) {
      checks.botToken = 'ok';
    } else {
      checks.botToken = 'missing';
      allHealthy = false;
    }

    if (env.NODE_ENV === 'production') {
      if (env.STRIPE_SECRET_KEY) {
        checks.stripeWebhookSecret = env.STRIPE_WEBHOOK_SECRET ? 'ok' : 'missing';
        if (!env.STRIPE_WEBHOOK_SECRET) allHealthy = false;
      }
      checks.botUsername = env.BOT_USERNAME ? 'ok' : 'missing';
      if (!env.BOT_USERNAME) allHealthy = false;
    }

    return reply.status(allHealthy ? 200 : 503).send({
      ready: allHealthy,
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  await app.register(productsRoutes, { prefix: '/api/v1' });
  await app.register(ordersRoutes, { prefix: '/api/v1' });
  await app.register(webhookRoutes, { prefix: '/api/v1' });
  await app.register(paymentsRoutes, { prefix: '/api/v1' });
  await app.register(successRoutes, { prefix: '/api/v1' });
  await app.register(cancelRoutes, { prefix: '/api/v1' });

  await app.register(adminAuthPlugin);
  await app.register(adminAuthRoutes);
  await app.register(dashboardRoutes);
  await app.register(adminProductsRoutes);
  await app.register(adminOrdersRoutes);
  await app.register(adminStockRoutes);
  await app.register(adminCustomersRoutes);
  await app.register(adminGroupsRoutes);
  await app.register(adminCampaignsRoutes);
  await app.register(adminAuditRoutes);
  await app.register(adminSettingsRoutes);
  await app.register(adminPaymentsRoutes);
  await app.register(adminDeliveryRoutes);
  await app.register(adminAdRoutes);
  await app.register(adminManagementRoutes);
  await app.register(adminSystemRoutes);
  await app.register(incidentRoutes);

  return app;
}

async function start() {
  const app = await buildApp();
  try {
    await app.listen({ port: env.API_PORT, host: '0.0.0.0' });
    app.log.info(`API on port ${env.API_PORT}`);
  } catch (err) { app.log.error(err); process.exit(1); }
}
start();
export { buildApp };