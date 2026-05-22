import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';
import { createAdCampaign, pauseCampaign, resumeCampaign } from '@parapanteri/db';
import { CreateAdCampaignSchema, UpdateAdCampaignSchema } from '@parapanteri/shared';

const prisma = new PrismaClient();

export async function adminCampaignsRoutes(app: FastifyInstance) {
  // GET /admin/ad-campaigns
  app.get('/admin/ad-campaigns', async (request: FastifyRequest<{
    Querystring: { groupId?: string; isActive?: string }
  }>, reply: FastifyReply) => {
    const query = request.query;
    const where: Record<string, unknown> = {};
    if (query.groupId) where.groupId = query.groupId;
    if (query.isActive === 'true') where.isActive = true;
    if (query.isActive === 'false') where.isActive = false;

    const campaigns = await prisma.adCampaign.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { group: true, product: { select: { id: true, title: true, imageUrl: true } } },
    });
    return reply.send({ data: campaigns });
  });

  // GET /admin/ad-campaigns/:id
  app.get('/admin/ad-campaigns/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const campaign = await prisma.adCampaign.findUnique({
      where: { id: request.params.id },
      include: { group: true, product: true },
    });
    if (!campaign) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Kampanya bulunamadı' } });
    return reply.send({ data: campaign });
  });

  // POST /admin/ad-campaigns
  app.post('/admin/ad-campaigns', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = CreateAdCampaignSchema.parse(request.body);
    const campaign = await createAdCampaign(data as Parameters<typeof createAdCampaign>[0]);
    return reply.status(201).send({ data: campaign });
  });

  // PATCH /admin/ad-campaigns/:id
  app.patch('/admin/ad-campaigns/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const data = UpdateAdCampaignSchema.parse(request.body);
    const campaign = await prisma.adCampaign.update({ where: { id }, data: data as Record<string, unknown> });
    return reply.send({ data: campaign });
  });

  // POST /admin/ad-campaigns/:id/pause
  app.post('/admin/ad-campaigns/:id/pause', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const campaign = await pauseCampaign(request.params.id);
    return reply.send({ data: campaign });
  });

  // POST /admin/ad-campaigns/:id/resume
  app.post('/admin/ad-campaigns/:id/resume', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const campaign = await resumeCampaign(request.params.id);
    return reply.send({ data: campaign });
  });

  // DELETE /admin/ad-campaigns/:id
  app.delete('/admin/ad-campaigns/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await prisma.adCampaign.delete({ where: { id: request.params.id } });
    return reply.status(204).send();
  });
}