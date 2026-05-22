import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import { env } from '@parapanteri/config';

const prisma = new PrismaClient();

export async function dashboardRoutes(app: FastifyInstance) {
  app.get('/admin/dashboard', async (request: FastifyRequest, reply: FastifyReply) => {
    const results = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { status: 'ACTIVE' } }),
      prisma.order.count({ where: { status: { in: ['CREATED', 'PENDING_PAYMENT'] } } }),
      prisma.order.count({ where: { status: 'PAID' } }),
      prisma.order.count({ where: { status: 'DELIVERED' } }),
      prisma.order.findMany({ take: 10, orderBy: { createdAt: 'desc' }, include: { product: true, customer: true } }),
      prisma.adCampaign.count({ where: { isActive: true } }),
      prisma.customer.count(),
      prisma.order.aggregate({ where: { status: 'DELIVERED', updatedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } }, _sum: { totalAmount: true } }),
      prisma.order.aggregate({ where: { status: 'DELIVERED', updatedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }, _sum: { totalAmount: true } }),
      prisma.product.findMany({ where: { status: 'ACTIVE', deliveryType: 'STOCK_POOL' }, include: { _count: { select: { stockItems: { where: { status: 'AVAILABLE' } } } } } }),
      // Pilot stats
      env.PILOT_MODE ? prisma.order.count({ where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }) : Promise.resolve(0),
      env.PILOT_MODE ? prisma.order.count({ where: { status: 'FAILED', createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }) : Promise.resolve(0),
      env.PILOT_MODE ? prisma.payment.count({ where: { status: 'NEEDS_REVIEW', createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }) : Promise.resolve(0),
    ]);

    const totalProducts = results[0] as number;
    const activeProducts = results[1] as number;
    const pendingOrders = results[2] as number;
    const paidOrders = results[3] as number;
    const deliveredOrders = results[4] as number;
    const recentOrders = results[5] as unknown as Array<{ id: string; publicOrderNo: string; status: string; totalAmount: unknown; createdAt: Date; product: { title: string }; customer: { firstName: string } }>;
    const activeCampaigns = results[6] as number;
    const totalCustomers = results[7] as number;
    const todayRevenue = results[8] as { _sum: { totalAmount: number | null } };
    const last30DaysRevenue = results[9] as { _sum: { totalAmount: number | null } };
    const lowStockProductsRaw = results[10] as unknown as Array<{ id: string; title: string; _count: { stockItems: number } }>;
    const pilotOrdersToday = results[11] as number;
    const pilotFailedToday = results[12] as number;
    const pilotPaymentsReview = results[13] as number;

    const lowStockProducts = lowStockProductsRaw
      .filter((p) => p._count.stockItems < 5)
      .map((p) => ({ id: p.id, title: p.title, availableStock: p._count.stockItems }));

    return reply.send({
      data: {
        products: { total: totalProducts, active: activeProducts },
        orders: { pending: pendingOrders, paid: paidOrders, delivered: deliveredOrders },
        revenue: {
          today: todayRevenue._sum.totalAmount ? Number(todayRevenue._sum.totalAmount) : 0,
          last30Days: last30DaysRevenue._sum.totalAmount ? Number(last30DaysRevenue._sum.totalAmount) : 0,
        },
        customers: totalCustomers,
        lowStockProducts,
        recentOrders: recentOrders.map((o) => ({
          id: o.id, publicOrderNo: o.publicOrderNo, productTitle: o.product?.title, status: o.status,
          totalAmount: Number(o.totalAmount), createdAt: o.createdAt, customerName: o.customer?.firstName,
        })),
        activeCampaigns,
        pilot: env.PILOT_MODE ? {
          enabled: true,
          allowedUsers: env.PILOT_ALLOWED_TELEGRAM_IDS.length,
          maxDailyOrders: env.PILOT_MAX_DAILY_ORDERS,
          maxOrderAmount: env.PILOT_MAX_ORDER_AMOUNT,
          cryptoEnabled: env.PILOT_CRYPTO_ENABLED,
          adsEnabled: env.PILOT_ADS_ENABLED,
          ordersToday: pilotOrdersToday,
          failedToday: pilotFailedToday,
          paymentsReview: pilotPaymentsReview,
        } : { enabled: false },
      },
    });
  });
}