import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient, AdCampaign, AdMode, AdImageMode } from '@parapanteri/db';
import { env } from '@parapanteri/config';
import { renderCampaignAd, createDefaultCampaign } from '../../lib/ad-campaign.js';
import { executeCampaign } from '../../lib/ad-campaign.js';
import { DEFAULT_AD_TEMPLATE, DEFAULT_BUY_BUTTON_TEXT, MIN_AD_INTERVAL_MINUTES } from '@parapanteri/shared';
import { incrementCounter } from '../../lib/metrics.js';

const prisma = new PrismaClient();

export async function adminAdRoutes(app: FastifyInstance) {
  // GET /admin/ads/campaigns
  app.get('/admin/ads/campaigns', async (request: FastifyRequest<{
    Querystring: { groupId?: string; isActive?: string; page?: string; perPage?: string; }
  }>, reply: FastifyReply) => {
    const { groupId, isActive, page = '1', perPage = '20' } = request.query;
    const where: Record<string, unknown> = {};
    if (groupId) where.groupId = groupId;
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const skip = (parseInt(page) - 1) * parseInt(perPage);
    const [items, total] = await Promise.all([
      prisma.adCampaign.findMany({
        where,
        skip,
        take: parseInt(perPage),
        orderBy: { createdAt: 'desc' },
        include: { group: true, product: true },
      }),
      prisma.adCampaign.count({ where }),
    ]);
    return reply.send({ data: items, meta: { total, page: parseInt(page), perPage: parseInt(perPage) } });
  });

  // GET /admin/ads/campaigns/:id
  app.get('/admin/ads/campaigns/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const campaign = await prisma.adCampaign.findUnique({
      where: { id: request.params.id },
      include: { group: true, product: true, deliveryLogs: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });
    if (!campaign) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Kampanya bulunamadı' } });
    return reply.send({ data: campaign });
  });

  // POST /admin/ads/campaigns
  app.post('/admin/ads/campaigns', async (request: FastifyRequest<{
    Body: {
      name: string; groupId: string; productId?: string; mode: AdMode;
      intervalMinutes: number; messageTemplate?: string; buttonText?: string;
      imageMode?: AdImageMode; customImageFileId?: string;
    }
  }>, reply: FastifyReply) => {
    const body = request.body;
    const minInterval = env.MIN_AD_INTERVAL_MINUTES ?? MIN_AD_INTERVAL_MINUTES;
    if (body.intervalMinutes < minInterval) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: `Minimum interval is ${minInterval} minutes` } });
    }
    const defaults = createDefaultCampaign(body.groupId);
    const campaign = await prisma.adCampaign.create({
      data: {
        name: body.name,
        groupId: body.groupId,
        productId: body.productId,
        mode: body.mode,
        intervalMinutes: body.intervalMinutes,
        messageTemplate: body.messageTemplate ?? defaults.messageTemplate!,
        buttonText: body.buttonText ?? defaults.buttonText!,
        imageMode: body.imageMode ?? defaults.imageMode!,
        customImageFileId: body.customImageFileId,
      },
    });
    return reply.status(201).send({ data: campaign });
  });

  // PATCH /admin/ads/campaigns/:id
  app.patch('/admin/ads/campaigns/:id', async (request: FastifyRequest<{
    Params: { id: string };
    Body: {
      name?: string; productId?: string; mode?: AdMode; intervalMinutes?: number;
      messageTemplate?: string; buttonText?: string; imageMode?: AdImageMode;
      customImageFileId?: string; isActive?: boolean;
    }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const body = request.body;
    const minInterval = env.MIN_AD_INTERVAL_MINUTES ?? MIN_AD_INTERVAL_MINUTES;
    if (body.intervalMinutes && body.intervalMinutes < minInterval) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: `Minimum interval is ${minInterval} minutes` } });
    }
    const campaign = await prisma.adCampaign.findUnique({ where: { id } });
    if (!campaign) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Kampanya bulunamadı' } });

    const updated = await prisma.adCampaign.update({
      where: { id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.productId !== undefined && { productId: body.productId }),
        ...(body.mode && { mode: body.mode }),
        ...(body.intervalMinutes && { intervalMinutes: body.intervalMinutes }),
        ...(body.messageTemplate && { messageTemplate: body.messageTemplate }),
        ...(body.buttonText && { buttonText: body.buttonText }),
        ...(body.imageMode && { imageMode: body.imageMode }),
        ...(body.customImageFileId !== undefined && { customImageFileId: body.customImageFileId }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
      },
    });
    return reply.send({ data: updated });
  });

  // POST /admin/ads/campaigns/:id/toggle
  app.post('/admin/ads/campaigns/:id/toggle', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const campaign = await prisma.adCampaign.findUnique({ where: { id: request.params.id } });
    if (!campaign) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Kampanya bulunamadı' } });
    const updated = await prisma.adCampaign.update({ where: { id: campaign.id }, data: { isActive: !campaign.isActive } });
    return reply.send({ data: updated });
  });

  // POST /admin/ads/campaigns/:id/test
  app.post('/admin/ads/campaigns/:id/test', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const campaign = await prisma.adCampaign.findUnique({
      where: { id: request.params.id },
      include: { group: true, product: true },
    });
    if (!campaign) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Kampanya bulunamadı' } });

    const storeName = env.STORE_NAME || 'Para Panteri';
    const { executeCampaign: exec } = await import('../../lib/ad-campaign.js');
    const result = await exec(campaign.id, `test-${campaign.id}`);
    return reply.send({ data: { sent: result.sent, failed: result.failed } });
  });

  // GET /admin/ads/campaigns/due
  app.get('/admin/ads/campaigns/due', async (request, reply) => {
    const now = new Date();
    const campaigns = await prisma.adCampaign.findMany({
      where: { isActive: true, nextRunAt: { lte: now } },
    });
    return reply.send({ dueCampaigns: campaigns.map(c => ({ id: c.id, name: c.name })) });
  });

  // POST /admin/ads/campaigns/:id/execute
  app.post('/admin/ads/campaigns/:id/execute', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const campaign = await prisma.adCampaign.findUnique({ where: { id: request.params.id } });
    if (!campaign) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Kampanya bulunamadı' } });
    if (!campaign.isActive) return reply.status(400).send({ error: { code: 'INACTIVE', message: 'Kampanya aktif değil' } });

    const { executeCampaign } = await import('../../lib/ad-campaign.js');
    const result = await executeCampaign(campaign.id, `lock-${campaign.id}`);
    if (result.failed > 0) {
      incrementCounter('ad_posts_failed_total', result.failed);
    }
    if (result.sent > 0) {
      incrementCounter('ad_posts_success_total', result.sent);
    }
    return reply.send({ success: result.sent > 0, sent: result.sent, failed: result.failed });
  });

  // GET /admin/ads/groups
  app.get('/admin/ads/groups', async (request: FastifyRequest<{
    Querystring: { isActive?: string; page?: string; perPage?: string; }
  }>, reply: FastifyReply) => {
    const { isActive, page = '1', perPage = '20' } = request.query;
    const where: Record<string, unknown> = {};
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const skip = (parseInt(page) - 1) * parseInt(perPage);
    const [items, total] = await Promise.all([
      prisma.telegramGroup.findMany({
        where,
        skip,
        take: parseInt(perPage),
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { adCampaigns: true } } },
      }),
      prisma.telegramGroup.count({ where }),
    ]);
    return reply.send({ data: items, meta: { total, page: parseInt(page), perPage: parseInt(perPage) } });
  });

  // POST /admin/ads/groups
  app.post('/admin/ads/groups', async (request: FastifyRequest<{
    Body: { chatId: string; title: string; username?: string; addedByAdminId?: string; }
  }>, reply: FastifyReply) => {
    const { chatId, title, username, addedByAdminId } = request.body;
    const group = await prisma.telegramGroup.upsert({
      where: { chatId },
      update: { title, username, isActive: true },
      create: { chatId, title, username, addedByAdminId },
    });
    return reply.status(201).send({ data: group });
  });

  // PATCH /admin/ads/groups/:id
  app.patch('/admin/ads/groups/:id', async (request: FastifyRequest<{
    Params: { id: string }; Body: { isActive?: boolean; title?: string; }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const group = await prisma.telegramGroup.update({
      where: { id },
      data: request.body,
    });
    return reply.send({ data: group });
  });

  // DELETE /admin/ads/groups/:id
  app.delete('/admin/ads/groups/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await prisma.telegramGroup.update({ where: { id: request.params.id }, data: { isActive: false } });
    return reply.status(204).send();
  });

  // GET /admin/ads/logs
  app.get('/admin/ads/logs', async (request: FastifyRequest<{
    Querystring: { campaignId?: string; groupId?: string; status?: string; page?: string; perPage?: string; }
  }>, reply: FastifyReply) => {
    const { campaignId, groupId, status, page = '1', perPage = '20' } = request.query;
    const where: Record<string, unknown> = {};
    if (campaignId) where.campaignId = campaignId;
    if (groupId) where.groupId = groupId;
    if (status) where.status = status as 'SUCCESS' | 'FAILED';

    const skip = (parseInt(page) - 1) * parseInt(perPage);
    const [items, total] = await Promise.all([
      prisma.adDeliveryLog.findMany({
        where,
        skip,
        take: parseInt(perPage),
        orderBy: { createdAt: 'desc' },
        include: { campaign: true, group: true },
      }),
      prisma.adDeliveryLog.count({ where }),
    ]);
    return reply.send({ data: items, meta: { total, page: parseInt(page), perPage: parseInt(perPage) } });
  });

  // POST /admin/ads/preview
  app.post('/admin/ads/preview', async (request: FastifyRequest<{
    Body: { campaignId?: string; mode?: AdMode; productId?: string; messageTemplate?: string; buttonText?: string; }
  }>, reply: FastifyReply) => {
    const { campaignId, mode, productId, messageTemplate, buttonText } = request.body;

    let campaign: Partial<AdCampaign> = {};
    let product;

    if (campaignId) {
      campaign = await prisma.adCampaign.findUnique({ where: { id: campaignId } }) as AdCampaign;
      if (!campaign) return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Kampanya bulunamadı' } });
      if (campaign.productId) product = await prisma.product.findUnique({ where: { id: campaign.productId } });
    } else {
      campaign = {
        mode: mode || 'SINGLE_PRODUCT',
        messageTemplate: messageTemplate || DEFAULT_AD_TEMPLATE,
        buttonText: buttonText || DEFAULT_BUY_BUTTON_TEXT,
      } as Partial<AdCampaign>;
      if (productId) product = await prisma.product.findUnique({ where: { id: productId } });
    }

    if (!product && (campaign.mode === 'SINGLE_PRODUCT' || !campaign.mode)) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'No product selected' } });
    }

    if (product && campaign.mode === 'FEATURED_PRODUCTS') {
      const featured = await prisma.product.findMany({ where: { isFeatured: true, status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' } });
      product = featured[0] || null;
    }

    if (!product) {
      return reply.status(400).send({ error: { code: 'BAD_REQUEST', message: 'No active featured products' } });
    }

    const storeName = env.STORE_NAME || 'Para Panteri';
    const rendered = renderCampaignAd(campaign as AdCampaign, product, storeName);
    return reply.send({ data: { text: rendered.text, buttonText: rendered.buttonText, buttonUrl: rendered.buttonUrl, product } });
  });
}