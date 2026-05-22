import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';

const prisma = new PrismaClient();

export async function cancelRoutes(app: FastifyInstance) {
  app.get('/cancel', async (request: FastifyRequest<{ Querystring: { session_id?: string } }>, reply: FastifyReply) => {
    const { session_id: sessionId } = request.query;

    if (sessionId) {
      try {
        const payment = await prisma.payment.findFirst({
          where: { providerPaymentId: sessionId },
          include: { order: { include: { customer: true } } },
        });

        if (payment && payment.status === 'PENDING') {
          await prisma.payment.update({
            where: { id: payment.id },
            data: { status: 'CANCELLED' },
          });

          await prisma.order.update({
            where: { id: payment.orderId },
            data: { status: 'CANCELLED' },
          });

          await prisma.auditLog.create({
            data: {
              actorAdminId: 'system',
              action: 'STRIPE_SESSION_CANCELLED',
              entityType: 'Payment',
              entityId: payment.id,
              metadata: {
                sessionId,
                orderId: payment.orderId,
                reason: 'Customer cancelled at Stripe checkout',
              },
            },
          });

          const botUsername = process.env['BOT_USERNAME'] || 'parapanteribot';
          return reply.send({
            cancelled: true,
            orderNo: payment.order.publicOrderNo,
            message: 'Ödeme iptal edildi. Siparişiniz iptal edilmiştir.',
            botUrl: `https://t.me/${botUsername}?start=order_${payment.order.publicOrderNo}`,
          });
        }
      } catch (err) {
        console.error('[Cancel] Error handling Stripe cancellation:', err);
      }
    }

    return reply.send({
      cancelled: false,
      message: 'Ödeme iptal edildi. Mağazaya dönüp tekrar deneyebilirsiniz.',
    });
  });
}