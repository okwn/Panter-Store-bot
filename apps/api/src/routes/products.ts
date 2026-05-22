import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import {
  listActiveProducts,
  getProductById,
  createProduct,
  updateProduct,
  archiveProduct,
  listAllProducts,
} from '@parapanteri/db';
import {
  CreateProductSchema,
  UpdateProductSchema,
  PaginationSchema,
} from '@parapanteri/shared';

export async function productsRoutes(app: FastifyInstance) {
  // GET /api/v1/products - List active products
  app.get('/api/v1/products', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = PaginationSchema.parse(request.query);
    const products = await listActiveProducts();

    return reply.send({
      data: products,
      meta: {
        total: products.length,
        page: query.page,
        perPage: query.perPage,
      },
    });
  });

  // GET /api/v1/products/all - List all products (admin)
  app.get('/api/v1/products/all', async (request: FastifyRequest, reply: FastifyReply) => {
    const products = await listAllProducts();
    return reply.send({
      data: products,
      meta: { total: products.length },
    });
  });

  // GET /api/v1/products/:id - Get single product
  app.get('/api/v1/products/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const product = await getProductById(id);

    if (!product) {
      return reply.status(404).send({
        error: { code: 'NOT_FOUND', message: 'Ürün bulunamadı' },
      });
    }

    return reply.send({ data: product });
  });

  // POST /api/v1/products - Create product
  app.post('/api/v1/products', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = CreateProductSchema.parse(request.body);
    const product = await createProduct(data as Parameters<typeof createProduct>[0]);

    return reply.status(201).send({ data: product });
  });

  // PATCH /api/v1/products/:id - Update product
  app.patch('/api/v1/products/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const data = UpdateProductSchema.parse(request.body);

    const existing = await getProductById(id);
    if (!existing) {
      return reply.status(404).send({
        error: { code: 'NOT_FOUND', message: 'Ürün bulunamadı' },
      });
    }

    const product = await updateProduct(id, data as Parameters<typeof updateProduct>[1]);
    return reply.send({ data: product });
  });

  // DELETE /api/v1/products/:id - Deactivate product
  app.delete('/api/v1/products/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;

    const existing = await getProductById(id);
    if (!existing) {
      return reply.status(404).send({
        error: { code: 'NOT_FOUND', message: 'Ürün bulunamadı' },
      });
    }

    await archiveProduct(id);
    return reply.status(204).send();
  });
}