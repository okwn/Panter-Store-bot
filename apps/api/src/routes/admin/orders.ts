import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import { markOrderPaid, updateDeliveryStatus } from '@parapanteri/db';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '@parapanteri/config';
import { DELIVERY_JOB_CONFIG, MAX_DELIVERY_RETRIES, QUEUE_NAMES, PERMISSIONS } from '@parapanteri/shared';
import { rateLimit, RATE_LIMITS } from '../../lib/rate-limit.js';

const prisma = new PrismaClient();

const redisConnection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
const deliveryQueue = new Queue(QUEUE_NAMES.DELIVERY, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: DELIVERY_JOB_CONFIG.MAX_ATTEMPTS,
    backoff: { type: 'exponential', delay: DELIVERY_JOB_CONFIG.INITIAL_DELAY_MS },
    removeOnComplete: true,
    removeOnFail: { count: 100 },
  },
});

export async function adminOrdersRoutes(app: FastifyInstance) {
  // GET /admin/orders
  app.get('/admin/orders', async (request: FastifyRequest<{
    Querystring: {
      status?: string;
      paymentMethod?: string;
      dateFrom?: string;
      dateTo?: string;
      page?: string;
      perPage?: string;
    }
  }>, reply: FastifyReply) => {
    const query = request.query;
    const page = parseInt(query.page || '1');
    const perPage = parseInt(query.perPage || '20');

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status as 'CREATED' | 'PENDING_PAYMENT' | 'PAID' | 'DELIVERED' | 'FAILED' | 'EXPIRED' | 'REFUNDED' | 'CANCELLED';
    if (query.paymentMethod) where.paymentMethod = query.paymentMethod as 'STRIPE' | 'CRYPTO_TRC20';
    if (query.dateFrom || query.dateTo) {
      (where as Record<string, Record<string, Date>>).createdAt = {};
      if (query.dateFrom) (where as Record<string, Record<string, Date>>).createdAt.gte = new Date(query.dateFrom);
      if (query.dateTo) (where as Record<string, Record<string, Date>>).createdAt.lte = new Date(query.dateTo);
    }

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, title: true, imageUrl: true, deliveryType: true } },
          customer: { select: { id: true, firstName: true, telegramUserId: true } },
          payments: true,
        },
      }),
      prisma.order.count({ where }),
    ]);

    return reply.send({ data: items, meta: { total, page, perPage } });
  });

  // GET /admin/orders/:id
  app.get('/admin/orders/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const order = await prisma.order.findUnique({
      where: { id: request.params.id },
      include: {
        product: true,
        customer: true,
        payments: { orderBy: { createdAt: 'desc' } },
        deliveryLogs: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });
    return reply.send({ data: order });
  });

  // POST /admin/orders/:id/mark-paid — requires ORDER_MANUAL_MARK_PAID permission
  app.post('/admin/orders/:id/mark-paid', {
    preHandler: async (request: FastifyRequest, reply: FastifyReply) => {
      // Check permission using requirePermission from middleware
      const admin = (request as FastifyRequest & { admin?: { id: string; permissions: string[] } }).admin;
      if (!admin) return reply.status(401).send({ error: { code: 'UNAUTHORIZED' } });
      if (!admin.permissions?.includes(PERMISSIONS.ORDER_MANUAL_MARK_PAID)) {
        return reply.status(403).send({ error: { code: 'FORBIDDEN', message: 'Bu işlem için yetkiniz yok' } });
      }
    },
    handler: async (request: FastifyRequest<{
      Params: { id: string };
      Body: { reason: string };
    }>, reply: FastifyReply) => {
      const { id } = request.params;
      const { reason } = request.body as { reason?: string };

      if (!reason || reason.trim().length === 0) {
        return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Reason is required' } });
      }

      const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || 'unknown';

      // Rate limit: 10 per minute per admin
      const rateLimitKey = `admin:markpaid:${adminId}`;
      const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.ADMIN_MARK_PAID.maxRequests, RATE_LIMITS.ADMIN_MARK_PAID.windowMs);
      if (!limitResult.allowed) {
        return reply.status(429).send({
          error: { code: 'RATE_LIMITED', message: 'Çok fazla işlem. Lütfen bekleyin.', retryAfterMs: limitResult.retryAfterMs },
        });
      }

      // Load order with payments
      const order = await prisma.order.findUnique({
        where: { id },
        include: { payments: { orderBy: { createdAt: 'desc' } } },
      });
      if (!order) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });

      // Block terminal states
      const terminalStatuses = ['DELIVERED', 'REFUNDED', 'CANCELLED', 'EXPIRED'];
      if (terminalStatuses.includes(order.status)) {
        return reply.status(400).send({ error: { code: 'INVALID_STATUS', message: `Sipariş zaten ${order.status} durumunda` } });
      }

      // Idempotency: if already PAID with CONFIRMED payment, return success without creating duplicate
      if (order.status === 'PAID') {
        const existingConfirmed = order.payments.some((p) => p.status === 'CONFIRMED');
        if (existingConfirmed) {
          return reply.send({ data: order, meta: { idempotent: true, message: 'Order already marked as paid' } });
        }
      }

      const previousStatus = order.status;

      // Use transaction to update order and create payment + audit log
      const result = await prisma.$transaction(async (tx) => {
        // Update order to PAID
        const updated = await tx.order.update({
          where: { id },
          data: { status: 'PAID' },
        });

        // Create or update payment record
        const pendingPayment = order.payments.find((p) => p.status === 'PENDING');
        if (pendingPayment) {
          await tx.payment.update({
            where: { id: pendingPayment.id },
            data: { status: 'CONFIRMED', paidAmount: order.totalAmount },
          });
        } else {
          await tx.payment.create({
            data: {
              orderId: id,
              provider: 'MANUAL' as 'STRIPE' | 'CRYPTO_TRC20' | 'MANUAL',
              expectedAmount: order.totalAmount,
              paidAmount: order.totalAmount,
              currency: order.currency,
              status: 'CONFIRMED',
            },
          });
        }

        // Audit log
        await tx.auditLog.create({
          data: {
            actorAdminId: adminId,
            action: 'MANUAL_PAYMENT_MARKED',
            entityType: 'Order',
            entityId: id,
            metadata: {
              orderId: id,
              publicOrderNo: order.publicOrderNo,
              amount: order.totalAmount.toString(),
              currency: order.currency,
              reason: reason.trim(),
              previousOrderStatus: previousStatus,
              newOrderStatus: 'PAID',
            },
          },
        });

        return updated;
      });

      return reply.send({ data: result });
    },
  });

  // POST /admin/orders/:id/retry-delivery
  app.post('/admin/orders/:id/retry-delivery', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const adminId = (request.headers['x-admin-id'] as string) || 'unknown';

    // Rate limit: 10 per minute per admin
    const rateLimitKey = `admin:retrydelivery:${adminId}`;
    const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.ADMIN_RETRY_DELIVERY.maxRequests, RATE_LIMITS.ADMIN_RETRY_DELIVERY.windowMs);
    if (!limitResult.allowed) {
      return reply.status(429).send({
        error: { code: 'RATE_LIMITED', message: 'Çok fazla işlem. Lütfen bekleyin.', retryAfterMs: limitResult.retryAfterMs },
      });
    }

    const order = await prisma.order.findUnique({ where: { id }, include: { product: true } });
    if (!order) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });
    if (order.status !== 'PAID') return reply.status(400).send({ error: { code: 'INVALID_STATUS', message: 'Sipariş henüz ödenmemiş' } });
    if (order.deliveryStatus === 'DELIVERED') return reply.status(400).send({ error: { code: 'INVALID_STATUS', message: 'Sipariş zaten teslim edilmiş' } });
    if (order.deliveryStatus === 'NEEDS_MANUAL_REVIEW') return reply.status(400).send({ error: { code: 'NEEDS_MANUAL_REVIEW', message: 'Bu sipariş manuel inceleme gerektiriyor. Lütfen önce sorunu çözün.' } });

    // Check max retry limit
    if (order.deliveryRetryCount >= MAX_DELIVERY_RETRIES) {
      await updateDeliveryStatus(id, 'NEEDS_MANUAL_REVIEW');
      return reply.status(400).send({ error: { code: 'MAX_RETRIES_EXCEEDED', message: `Maksimum retry sayısına (${MAX_DELIVERY_RETRIES}) ulaşıldı. Sipariş manuel inceleme gerektiriyor.` } });
    }

    await updateDeliveryStatus(id, 'READY');
    await deliveryQueue.add('retry', { orderId: id });
    // Increment retry count on order
    await prisma.order.update({ where: { id }, data: { deliveryRetryCount: { increment: 1 } } });
    await prisma.deliveryLog.create({
      data: {
        orderId: id,
        productId: order.productId,
        customerId: order.customerId,
        deliveryType: order.product?.deliveryType || 'SINGLE_TEXT',
        status: 'SUCCESS',
        message: `Manual delivery retry queued (attempt ${order.deliveryRetryCount + 1}/${MAX_DELIVERY_RETRIES})`,
      },
    });
    const updated = await prisma.order.findUnique({ where: { id }, include: { deliveryLogs: { orderBy: { createdAt: 'desc' } } } });
    return reply.send({ data: updated });
  });
}