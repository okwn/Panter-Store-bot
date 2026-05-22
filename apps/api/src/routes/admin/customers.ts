import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';

const prisma = new PrismaClient();

export async function adminCustomersRoutes(app: FastifyInstance) {
  // GET /admin/customers
  app.get('/admin/customers', async (request: FastifyRequest<{
    Querystring: { search?: string; page?: string; perPage?: string }
  }>, reply: FastifyReply) => {
    const query = request.query;
    const page = parseInt(query.page || '1');
    const perPage = parseInt(query.perPage || '20');

    const where: Record<string, unknown> = {};
    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { telegramUserId: { contains: query.search } },
        { username: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { orders: true } } },
      }),
      prisma.customer.count({ where }),
    ]);

    return reply.send({ data: items, meta: { total, page, perPage } });
  });

  // GET /admin/customers/:id
  app.get('/admin/customers/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const customer = await prisma.customer.findUnique({
      where: { id: request.params.id },
      include: { orders: { take: 20, orderBy: { createdAt: 'desc' }, include: { product: true } } },
    });
    if (!customer) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Müşteri bulunamadı' } });
    return reply.send({ data: customer });
  });
}