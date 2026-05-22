import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import Stripe from 'stripe';
import { env } from '@parapanteri/config';

const prisma = new PrismaClient();

export async function successRoutes(app: FastifyInstance) {
  app.get('/success', async (request: FastifyRequest<{ Querystring: { session_id?: string } }>, reply: FastifyReply) => {
    const { session_id: sessionId } = request.query;

    if (sessionId) {
      // Look up payment status by session ID
      // IMPORTANT: Do NOT mark as paid here — only display status.
      // Actual payment confirmation comes ONLY through the Stripe webhook.
      const payment = await prisma.payment.findFirst({
        where: { providerPaymentId: sessionId },
        include: { order: { include: { product: true, deliveryLogs: { orderBy: { createdAt: 'desc' }, take: 1 } } } },
      });

      if (payment) {
        const order = payment.order;

        if (payment.status === 'CONFIRMED' || order.status === 'PAID') {
          // Already confirmed via webhook — show success
          const botUsername = env.BOT_USERNAME || 'parapanteribot';
          return reply.send({
            confirmed: true,
            orderNo: order.publicOrderNo,
            productTitle: order.product?.title,
            message: '✅ Ödemeniz başarıyla alındı!',
            subMessage: 'Siparişiniz en kısa sürede Telegram üzerinden teslim edilecektir.',
            deliveryStatus: order.deliveryStatus,
            botUrl: `https://t.me/${botUsername}?start=order_${order.publicOrderNo}`,
          });
        }

        if (payment.status === 'PENDING' || order.status === 'PENDING_PAYMENT') {
          // Payment still pending — redirect to payment
          return reply.send({
            pending: true,
            orderNo: order.publicOrderNo,
            message: '⏳ Ödemeniz henüz onaylanmadı.',
            subMessage: 'Ödeme onaylandığında Telegram botundan bilgi alacaksınız.',
            instruction: 'Lütfen sayfayı birkaç dakika içinde tekrar kontrol edin.',
          });
        }

        if (['FAILED', 'EXPIRED', 'CANCELLED'].includes(payment.status)) {
          return reply.send({
            failed: true,
            orderNo: order.publicOrderNo,
            message: '❌ Ödeme başarısız oldu veya iptal edildi.',
            subMessage: 'Yeni bir sipariş oluşturarak tekrar deneyebilirsiniz.',
            instruction: 'Sorun devam ederse mağaza ile iletişime geçin.',
          });
        }
      }

      // Payment not found — don't reveal details
      return reply.send({
        unknown: true,
        message: 'Siparişiniz alındı.',
        subMessage: 'Ödeme durumu hakkında bilgi Telegram botundan gönderilecektir.',
      });
    }

    // No session_id — generic success (e.g., direct navigation)
    return reply.send({
      generic: true,
      message: '✅ İşleminiz tamamlandı.',
      subMessage: 'Detaylı bilgi için Telegram botunu kullanın.',
    });
  });
}