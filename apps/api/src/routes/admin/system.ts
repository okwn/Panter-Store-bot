import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import { redis } from '../../lib/redis.js';
import { getMetricsState, getPrometheusMetrics } from '../../lib/metrics.js';
import { requireRole } from './middleware.js';
import { env } from '@parapanteri/config';
import { QUEUE_NAMES } from '@parapanteri/shared';

const prisma = new PrismaClient();

interface WorkerHeartbeat {
  'worker:heartbeat': string;
  'crypto:scanner:lastRun': string;
  'ad:scheduler:lastRun': string;
  'delivery:lastProcessed': string;
}

interface QueueInfo {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
}

export async function adminSystemRoutes(app: FastifyInstance) {
  // GET /admin/system/status — protected, owner/admin only
  app.get(
    '/admin/system/status',
    { preHandler: requireRole('OWNER', 'ADMIN') },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const metrics = getMetricsState();

      // Parallel health checks
      const [dbResult, redisResult, queueInfo, recentDeliveries, recentReviews] = await Promise.allSettled([
        // DB check
        prisma.$queryRaw`SELECT 1`,
        // Redis check
        redis.ping(),
        // Queue depths
        getQueueDepths(),
        // Recent failed deliveries
        prisma.deliveryLog.findMany({
          where: { status: 'FAILED' },
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: { order: { select: { publicOrderNo: true, id: true } } },
        }),
        // Recent NEEDS_REVIEW payments
        prisma.payment.findMany({
          where: { status: 'NEEDS_REVIEW', provider: 'CRYPTO_TRC20' },
          orderBy: { updatedAt: 'desc' },
          take: 5,
          include: { order: { select: { publicOrderNo: true, id: true } } },
        }),
      ]);

      const dbConnected = dbResult.status === 'fulfilled';
      const redisConnected = redisResult.status === 'fulfilled' && redisResult.value === 'PONG';

      // Worker heartbeat from Redis
      let workerHeartbeat: Partial<WorkerHeartbeat> = {};
      if (redisConnected) {
        try {
          const [hb, cryptoScan, adRun, deliveryProc] = await Promise.all([
            redis.get('worker:heartbeat'),
            redis.get('crypto:scanner:lastRun'),
            redis.get('ad:scheduler:lastRun'),
            redis.get('delivery:lastProcessed'),
          ]);
          workerHeartbeat = {
            'worker:heartbeat': hb ?? undefined,
            'crypto:scanner:lastRun': cryptoScan ?? undefined,
            'ad:scheduler:lastRun': adRun ?? undefined,
            'delivery:lastProcessed': deliveryProc ?? undefined,
          };
        } catch {
          // ignore
        }
      }

      const queueDepths: Record<string, QueueInfo> = queueInfo.status === 'fulfilled' ? queueInfo.value : {};

      const recentFailedDeliveries = recentDeliveries.status === 'fulfilled'
        ? recentDeliveries.value.map((d) => ({
            orderId: d.orderId,
            publicOrderNo: d.order.publicOrderNo,
            status: d.status,
            message: d.message,
            retryCount: d.retryCount,
            createdAt: d.createdAt.toISOString(),
          }))
        : [];

      const recentNeedsReview = recentReviews.status === 'fulfilled'
        ? recentReviews.value.map((p) => ({
            paymentId: p.id,
            orderId: p.orderId,
            publicOrderNo: p.order.publicOrderNo,
            expectedAmount: p.expectedAmount.toString(),
            transactionHash: p.transactionHash ? `${p.transactionHash.slice(0, 6)}...${p.transactionHash.slice(-4)}` : null,
            updatedAt: p.updatedAt.toISOString(),
          }))
        : [];

      return reply.send({
        data: {
          timestamp: new Date().toISOString(),
          services: {
            db: dbConnected ? 'connected' : 'disconnected',
            redis: redisConnected ? 'connected' : 'disconnected',
          },
          queue: {
            delivery: queueDepths[QUEUE_NAMES.DELIVERY] || { waiting: 0, active: 0, completed: 0, failed: 0 },
            adPost: queueDepths[QUEUE_NAMES.AD_POST] || { waiting: 0, active: 0, completed: 0, failed: 0 },
          },
          worker: {
            heartbeat: workerHeartbeat['worker:heartbeat'] || null,
            cryptoScanner: {
              lastRun: workerHeartbeat['crypto:scanner:lastRun'] || null,
            },
            adScheduler: {
              lastRun: workerHeartbeat['ad:scheduler:lastRun'] || null,
            },
            delivery: {
              lastProcessed: workerHeartbeat['delivery:lastProcessed'] || null,
            },
          },
          config: {
            stripe: !!env.STRIPE_SECRET_KEY,
            cryptoScanner: !!env.CRYPTO_TRC20_USDT_ADDRESS,
            botUsername: env.BOT_USERNAME || null,
          },
          metrics: {
            ordersCreatedTotal: metrics.counters.orders_created_total,
            paymentsConfirmedTotal: metrics.counters.payments_confirmed_total,
            paymentsFailedTotal: metrics.counters.payments_failed_total,
            deliveriesSuccessTotal: metrics.counters.deliveries_success_total,
            deliveriesFailedTotal: metrics.counters.deliveries_failed_total,
            cryptoScansTotal: metrics.counters.crypto_scans_total,
            adPostsSuccessTotal: metrics.counters.ad_posts_success_total,
            adPostsFailedTotal: metrics.counters.ad_posts_failed_total,
          },
          recentFailedDeliveries,
          recentNeedsReviewPayments: recentNeedsReview,
        },
      });
    }
  );

  // GET /metrics — Prometheus format, no auth required (internal use)
  app.get('/metrics', async (_request: FastifyRequest, reply: FastifyReply) => {
    // Get queue depths for metrics
    const queueDepths = await getQueueDepthsForMetrics();
    reply.header('Content-Type', 'text/plain; charset=utf-8');
    return reply.send(getPrometheusMetrics() + queueDepths);
  });
}

async function getQueueDepths(): Promise<Record<string, QueueInfo>> {
  const result: Record<string, QueueInfo> = {};
  try {
    for (const name of Object.values(QUEUE_NAMES)) {
      const counts = await redis.hgetall(`bull:${name}:meta`);
      result[name] = {
        waiting: parseInt(counts.waiting || '0', 10),
        active: parseInt(counts.active || '0', 10),
        completed: parseInt(counts.completed || '0', 10),
        failed: parseInt(counts.failed || '0', 10),
      };
    }
  } catch {
    // Redis may not have queue metadata in this format
  }
  return result;
}

async function getQueueDepthsForMetrics(): Promise<string> {
  const lines: string[] = [];
  try {
    for (const name of Object.values(QUEUE_NAMES)) {
      const counts = await redis.hgetall(`bull:${name}:meta`);
      const waiting = parseInt(counts.waiting || '0', 10);
      const active = parseInt(counts.active || '0', 10);
      const failed = parseInt(counts.failed || '0', 10);
      lines.push(`# HELP queue_depth_${name.replace(/-/g, '_')}_waiting Pending jobs in ${name} queue`);
      lines.push(`# TYPE queue_depth_${name.replace(/-/g, '_')}_waiting gauge`);
      lines.push(`queue_depth_${name.replace(/-/g, '_')}_waiting ${waiting}`);
      lines.push(`# HELP queue_depth_${name.replace(/-/g, '_')}_active Active jobs in ${name} queue`);
      lines.push(`# TYPE queue_depth_${name.replace(/-/g, '_')}_active gauge`);
      lines.push(`queue_depth_${name.replace(/-/g, '_')}_active ${active}`);
      lines.push(`# HELP queue_depth_${name.replace(/-/g, '_')}_failed Failed jobs in ${name} queue`);
      lines.push(`# TYPE queue_depth_${name.replace(/-/g, '_')}_failed gauge`);
      lines.push(`queue_depth_${name.replace(/-/g, '_')}_failed ${failed}`);
    }
  } catch {
    // ignore
  }
  return lines.join('\n') + '\n';
}
