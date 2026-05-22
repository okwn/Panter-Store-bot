import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import {
  createProduct,
  updateProduct,
  archiveProduct,
  activateProduct,
  pauseProduct,
} from '@parapanteri/db';
import { CreateProductSchema, UpdateProductSchema, PERMISSIONS } from '@parapanteri/shared';

const prisma = new PrismaClient();

function requirePermission(request: FastifyRequest, reply: FastifyReply, permission: string): boolean {
  const admin = (request as FastifyRequest & { admin?: { id: string; permissions: string[] } }).admin;
  if (!admin) { reply.status(401).send({ error: { code: 'UNAUTHORIZED' } }); return false; }
  if (!admin.permissions?.includes(permission)) {
    reply.status(403).send({ error: { code: 'FORBIDDEN', message: `Bu işlem için ${permission} yetkisi gerekli` } });
    return false;
  }
  return true;
}

export async function adminProductsRoutes(app: FastifyInstance) {
  // GET /admin/products - List all products with filters
  app.get('/admin/products', async (request: FastifyRequest<{
    Querystring: {
      status?: string;
      deliveryType?: string;
      isFeatured?: string;
      page?: string;
      perPage?: string;
    }
  }>, reply: FastifyReply) => {
    const query = request.query;
    const page = parseInt(query.page || '1');
    const perPage = parseInt(query.perPage || '20');

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status as 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
    if (query.deliveryType) where.deliveryType = query.deliveryType as 'SINGLE_TEXT' | 'FILE_DELIVERY' | 'STOCK_POOL';
    if (query.isFeatured === 'true') where.isFeatured = true;
    if (query.isFeatured === 'false') where.isFeatured = false;

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { stockItems: true } } },
      }),
      prisma.product.count({ where }),
    ]);

    return reply.send({ data: items, meta: { total, page, perPage } });
  });

  // GET /admin/products/:id - Get single product
  app.get('/admin/products/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const product = await prisma.product.findUnique({
      where: { id: request.params.id },
      include: { deliveryConfig: true, _count: { select: { stockItems: true } } },
    });
    if (!product) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Ürün bulunamadı' } });
    return reply.send({ data: product });
  });

  // POST /admin/products - Create product
  app.post('/admin/products', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = CreateProductSchema.parse(request.body);
    const product = await createProduct(data as Parameters<typeof createProduct>[0]);
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || null;
    await prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: 'PRODUCT_CREATED',
        entityType: 'Product',
        entityId: product.id,
        metadata: { title: product.title, deliveryType: product.deliveryType },
      },
    });
    return reply.status(201).send({ data: product });
  });

  // PATCH /admin/products/:id - Update product
  app.patch('/admin/products/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const data = UpdateProductSchema.parse(request.body);
    const product = await updateProduct(id, data as Parameters<typeof updateProduct>[1]);
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || null;
    await prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: 'PRODUCT_UPDATED',
        entityType: 'Product',
        entityId: id,
        metadata: { changes: Object.keys(data as object) },
      },
    });
    return reply.send({ data: product });
  });

  // POST /admin/products/:id/activate
  app.post('/admin/products/:id/activate', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const product = await activateProduct(request.params.id);
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || null;
    await prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: 'PRODUCT_ACTIVATED',
        entityType: 'Product',
        entityId: product.id,
        metadata: { title: product.title },
      },
    });
    return reply.send({ data: product });
  });

  // POST /admin/products/:id/pause
  app.post('/admin/products/:id/pause', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const product = await pauseProduct(request.params.id);
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || null;
    await prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: 'PRODUCT_PAUSED',
        entityType: 'Product',
        entityId: product.id,
        metadata: { title: product.title },
      },
    });
    return reply.send({ data: product });
  });

  // POST /admin/products/:id/archive
  app.post('/admin/products/:id/archive', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const product = await archiveProduct(request.params.id);
    const adminId = (request as FastifyRequest & { admin?: { id: string } }).admin?.id || null;
    await prisma.auditLog.create({
      data: {
        actorAdminId: adminId,
        action: 'PRODUCT_ARCHIVED',
        entityType: 'Product',
        entityId: product.id,
        metadata: { title: product.title },
      },
    });
    return reply.send({ data: product });
  });

  // POST /admin/products/:id/image
  app.post('/admin/products/:id/image', async (request: FastifyRequest<{
    Params: { id: string };
    Body: { imageFileId?: string; imageUrl?: string };
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { imageFileId, imageUrl } = request.body as { imageFileId?: string; imageUrl?: string };
    const product = await prisma.product.update({
      where: { id },
      data: { imageFileId: imageFileId ?? null, imageUrl: imageUrl ?? null },
    });
    return reply.send({ data: product });
  });
}