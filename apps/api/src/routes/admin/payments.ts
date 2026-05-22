import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import { approveReviewPayment, rejectReviewPayment, scanWalletTransactions, matchTransactionsToPayments, expirePendingCryptoOrders } from '../../lib/crypto.js';
import { rateLimit, RATE_LIMITS } from '../../lib/rate-limit.js';
import { requireRole } from './middleware.js';
import { incrementCounter, setTimestamp } from '../../lib/metrics.js';

const prisma = new PrismaClient();

export async function adminPaymentsRoutes(app: FastifyInstance) {
  // List NEEDS_REVIEW crypto payments
  app.get('/admin/payments/needs-review', async (_request: FastifyRequest, reply: FastifyReply) => {
    const payments = await prisma.payment.findMany({
      where: { status: 'NEEDS_REVIEW', provider: 'CRYPTO_TRC20' },
      include: {
        order: {
          include: {
            product: true,
            customer: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const items = payments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      publicOrderNo: p.order.publicOrderNo,
      productTitle: p.order.product?.title,
      customerName: p.order.customer?.firstName,
      customerTelegramId: p.order.customer?.telegramUserId,
      expectedAmount: p.expectedAmount.toString(),
      paidAmount: p.paidAmount?.toString() ?? null,
      currency: p.currency,
      transactionHash: p.transactionHash,
      reviewNote: p.reviewNote,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));

    return reply.send({ data: items, meta: { total: items.length } });
  });

  // Approve a NEEDS_REVIEW payment
  app.post('/admin/payments/:id/approve', async (request: FastifyRequest<{ Params: { id: string }; Body: { reason: string } }>, reply: FastifyReply) => {
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || (request.headers['x-admin-id'] as string) || 'unknown';
    const { id } = request.params;
    const { reason } = request.body as { reason?: string };

    if (!reason || reason.trim().length === 0) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Approve reason is required' } });
    }

    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Payment not found' } });
    }
    if (payment.status !== 'NEEDS_REVIEW') {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Payment is not in NEEDS_REVIEW status' } });
    }

    try {
      await approveReviewPayment(id, adminId, reason.trim());
      return reply.send({ data: { success: true } });
    } catch (err) {
      return reply.status(400).send({ error: { code: 'ERROR', message: err instanceof Error ? err.message : 'Unknown error' } });
    }
  });

  // Reject a NEEDS_REVIEW payment
  app.post('/admin/payments/:id/reject', async (request: FastifyRequest<{ Params: { id: string }; Body: { reason: string } }>, reply: FastifyReply) => {
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || (request.headers['x-admin-id'] as string) || 'unknown';
    const { id } = request.params;
    const { reason } = request.body as { reason?: string };

    if (!reason || reason.trim().length === 0) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Reject reason is required' } });
    }

    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Payment not found' } });
    }
    if (payment.status !== 'NEEDS_REVIEW') {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'Payment is not in NEEDS_REVIEW status' } });
    }

    try {
      await rejectReviewPayment(id, adminId, reason.trim());
      return reply.send({ data: { success: true } });
    } catch (err) {
      return reply.status(400).send({ error: { code: 'ERROR', message: err instanceof Error ? err.message : 'Unknown error' } });
    }
  });

  // List recent crypto transactions
  app.get('/admin/payments/transactions', async (request: FastifyRequest<{ Querystring: { limit?: string } }>, reply: FastifyReply) => {
    const limit = parseInt(request.query.limit || '50', 10);

    const txs = await prisma.cryptoTransaction.findMany({
      orderBy: { timestamp: 'desc' },
      take: limit,
    });

    const items = txs.map((tx) => ({
      id: tx.id,
      network: tx.network,
      tokenSymbol: tx.tokenSymbol,
      tokenContract: tx.tokenContract,
      txHash: tx.txHash,
      fromAddress: tx.fromAddress,
      toAddress: tx.toAddress,
      amount: tx.amount.toString(),
      blockNumber: tx.blockNumber,
      confirmations: tx.confirmations,
      timestamp: tx.timestamp.toISOString(),
      matchedPaymentId: tx.matchedPaymentId,
    }));

    return reply.send({ data: items, meta: { total: items.length } });
  });

  // Trigger crypto scan (called by worker) — owner/admin only + rate limited
  app.post('/admin/crypto/scan', {
    preHandler: requireRole('OWNER', 'ADMIN'),
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || 'unknown';

      // Rate limit: 5 per minute per admin
      const rateLimitKey = `admin:cryptoscan:${adminId}`;
      const limitResult = await rateLimit(rateLimitKey, RATE_LIMITS.ADMIN_CRYPTO_SCAN.maxRequests, RATE_LIMITS.ADMIN_CRYPTO_SCAN.windowMs);
      if (!limitResult.allowed) {
        return reply.status(429).send({
          error: { code: 'RATE_LIMITED', message: 'Çok fazla tarama. Lütfen bekleyin.', retryAfterMs: limitResult.retryAfterMs },
        });
      }

      const txs = await scanWalletTransactions();
      const matchResults = txs.length > 0 ? await matchTransactionsToPayments() : [];
      const expired = await expirePendingCryptoOrders();
      incrementCounter('crypto_scans_total');
      setTimestamp('lastCryptoScan');
      return reply.send({
        data: {
          scanned: txs.length,
          matched: matchResults.filter((r) => r.type === 'CONFIRMED').length,
          reviews: matchResults.filter((r) => r.type === 'NEEDS_REVIEW').length,
          expired,
          results: matchResults,
        },
      });
    },
  });

  // Expire pending crypto orders (called by worker periodically)
  app.post('/admin/crypto/expire-orders', async (_request: FastifyRequest, reply: FastifyReply) => {
    const expired = await expirePendingCryptoOrders();
    return reply.send({ data: { expired } });
  });
}