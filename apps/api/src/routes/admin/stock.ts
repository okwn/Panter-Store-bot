import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import { addStockItems, countStockByProductId } from '@parapanteri/db';

const prisma = new PrismaClient();

export async function adminStockRoutes(app: FastifyInstance) {
  // GET /admin/products/:id/stock
  app.get('/admin/products/:id/stock', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { status, search, page, perPage } = request.query as { status?: string; search?: string; page?: string; perPage?: string };
    const pageNum = parseInt(page || '1');
    const perPageNum = parseInt(perPage || '100');

    const where: Record<string, unknown> = { productId: id };
    if (status) where.status = status as 'AVAILABLE' | 'RESERVED' | 'DELIVERED' | 'DISABLED';
    if (search) where.content = { contains: search, mode: 'insensitive' };

    const [items, total, counts] = await Promise.all([
      prisma.stockItem.findMany({ where, skip: (pageNum - 1) * perPageNum, take: perPageNum, orderBy: { createdAt: 'asc' } }),
      prisma.stockItem.count({ where }),
      countStockByProductId(id),
    ]);

    return reply.send({ data: items, meta: { total, page: pageNum, perPage: perPageNum }, counts });
  });

  // POST /admin/products/:id/stock
  app.post('/admin/products/:id/stock', async (request: FastifyRequest<{
    Params: { id: string };
    Body: { items: Array<{ content: string }> };
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { items } = request.body as { items: Array<{ content: string }> };

    const existing = await prisma.stockItem.findMany({
      where: { productId: id, content: { in: items.map((i) => i.content) } },
      select: { content: true },
    });
    const existingContents = new Set(existing.map((e) => e.content));
    const newItems = items.filter((i) => !existingContents.has(i.content));

    if (newItems.length === 0) return reply.status(400).send({ error: { code: 'ALL_DUPLICATES', message: 'Tüm kodlar zaten mevcut' } });

    const created = await addStockItems(id, newItems);
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || null;
    await prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: 'STOCK_BULK_ADDED',
        entityType: 'Product',
        entityId: id,
        metadata: { addedCount: created.length, skippedCount: items.length - newItems.length, total: items.length },
      },
    });
    return reply.status(201).send({ data: created, meta: { added: created.length, skipped: items.length - newItems.length, total: items.length } });
  });

  // PATCH /admin/stock/:itemId
  app.patch('/admin/stock/:itemId', async (request: FastifyRequest<{
    Params: { itemId: string };
    Body: { status?: string };
  }>, reply: FastifyReply) => {
    const { itemId } = request.params;
    const { status } = request.body as { status?: string };
    if (!status) return reply.status(400).send({ error: { code: 'INVALID', message: 'Status required' } });

    const item = await prisma.stockItem.update({
      where: { id: itemId },
      data: { status: status as 'AVAILABLE' | 'DISABLED' },
    });
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || null;
    await prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: 'STOCK_ITEM_DISABLED',
        entityType: 'StockItem',
        entityId: itemId,
        metadata: { newStatus: status },
      },
    });
    return reply.send({ data: item });
  });

  // GET /admin/stock/export/:productId
  app.get('/admin/stock/export/:productId', async (request: FastifyRequest<{ Params: { productId: string } }>, reply: FastifyReply) => {
    const { productId } = request.params;
    const items = await prisma.stockItem.findMany({
      where: { productId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, content: true, status: true, createdAt: true },
    });
    const csv = ['ID,Content,Status,CreatedAt', ...items.map((i) => `"${i.id}","${i.content}","${i.status}","${i.createdAt.toISOString()}"`)].join('\n');
    reply.header('Content-Type', 'text/csv');
    reply.header('Content-Disposition', `attachment; filename="stock-${productId}.csv"`);
    return reply.send(csv);
  });
}