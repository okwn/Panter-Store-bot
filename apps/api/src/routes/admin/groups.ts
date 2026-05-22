import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@parapanteri/db';

const prisma = new PrismaClient();

export async function adminGroupsRoutes(app: FastifyInstance) {
  // GET /admin/groups
  app.get('/admin/groups', async (request: FastifyRequest, reply: FastifyReply) => {
    const groups = await prisma.telegramGroup.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { adCampaigns: true } },
        adCampaigns: { where: { isActive: true }, select: { id: true, name: true } },
      },
    });
    return reply.send({ data: groups });
  });

  // PATCH /admin/groups/:id
  app.patch('/admin/groups/:id', async (request: FastifyRequest<{
    Params: { id: string };
    Body: { isActive?: boolean; title?: string };
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { isActive, title } = request.body as { isActive?: boolean; title?: string };
    const data: Record<string, unknown> = {};
    if (isActive !== undefined) data.isActive = isActive;
    if (title !== undefined) data.title = title;
    const group = await prisma.telegramGroup.update({ where: { id }, data });
    return reply.send({ data: group });
  });
}