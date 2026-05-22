import { PrismaClient, AdCampaign, Product, AdDeliveryLog, AdDeliveryStatus } from '@parapanteri/db';
import { env } from '@parapanteri/config';
import { DEFAULT_AD_TEMPLATE, DEFAULT_BUY_BUTTON_TEXT } from '@parapanteri/shared';

const prisma = new PrismaClient();

export interface AdContext {
  storeName: string;
  productTitle: string;
  shortDescription: string;
  price: string;
  currency: string;
  stockStatus: string;
  buyButtonText: string;
}

export interface RenderedAd {
  text: string;
  buttonText: string;
  buttonUrl: string;
  imageFileId?: string;
  imageUrl?: string;
}

export function buildBuyUrl(productId: string): string {
  const botUsername = env.BOT_USERNAME;
  if (!botUsername) {
    if (env.NODE_ENV === 'production') {
      throw new Error('BOT_USERNAME is required in production for ad campaign deep links');
    }
    console.warn('[AdCampaign] BOT_USERNAME not set — using fallback "parapanteribot" for deep link');
    return `https://t.me/parapanteribot?start=product_${productId}`;
  }
  return `https://t.me/${botUsername}?start=product_${productId}`;
}

export function renderTemplate(template: string, ctx: AdContext): string {
  return template
    .replace(/\{\{storeName\}\}/g, ctx.storeName)
    .replace(/\{\{productTitle\}\}/g, ctx.productTitle)
    .replace(/\{\{shortDescription\}\}/g, ctx.shortDescription)
    .replace(/\{\{price\}\}/g, ctx.price)
    .replace(/\{\{currency\}\}/g, ctx.currency)
    .replace(/\{\{stockStatus\}\}/g, ctx.stockStatus)
    .replace(/\{\{buyButtonText\}\}/g, ctx.buyButtonText);
}

export function buildAdContext(product: Product, buttonText: string, storeName: string): AdContext {
  const priceStr = Number(product.priceAmount).toFixed(2);
  return {
    storeName,
    productTitle: product.title,
    shortDescription: product.shortDescription,
    price: priceStr,
    currency: product.currency,
    stockStatus: product.status === 'ACTIVE' ? 'Stokta var' : 'Tükendi',
    buyButtonText: buttonText,
  };
}

export function renderCampaignAd(campaign: AdCampaign, product: Product, storeName: string): RenderedAd {
  const ctx = buildAdContext(product, campaign.buttonText, storeName);
  const text = renderTemplate(campaign.messageTemplate, ctx);
  return {
    text,
    buttonText: campaign.buttonText,
    buttonUrl: buildBuyUrl(product.id),
    imageFileId: campaign.imageMode === 'PRODUCT_IMAGE' ? product.imageFileId ?? undefined : campaign.customImageFileId ?? undefined,
    imageUrl: campaign.imageMode === 'PRODUCT_IMAGE' ? product.imageUrl ?? undefined : undefined,
  };
}

export async function getNextFeaturedProduct(campaign: AdCampaign): Promise<Product | null> {
  const featured = await prisma.product.findMany({
    where: { isFeatured: true, status: 'ACTIVE' },
    orderBy: { sortOrder: 'asc' },
  });
  if (featured.length === 0) return null;

  const idx = campaign.lastFeaturedIndex ?? 0;
  const product = featured[idx % featured.length];
  return product;
}

export async function advanceFeaturedIndex(campaignId: string): Promise<number> {
  const featured = await prisma.product.findMany({
    where: { isFeatured: true, status: 'ACTIVE' },
    orderBy: { sortOrder: 'asc' },
  });
  const count = featured.length;
  if (count === 0) return 0;

  const campaign = await prisma.adCampaign.findUnique({ where: { id: campaignId } });
  const current = campaign?.lastFeaturedIndex ?? 0;
  const next = (current + 1) % count;

  await prisma.adCampaign.update({ where: { id: campaignId }, data: { lastFeaturedIndex: next } });
  return next;
}

export function calculateNextRun(intervalMinutes: number): Date {
  return new Date(Date.now() + intervalMinutes * 60 * 1000);
}

export async function resolveCampaignProduct(campaign: AdCampaign): Promise<Product | null> {
  if (campaign.mode === 'SINGLE_PRODUCT' && campaign.productId) {
    return prisma.product.findUnique({ where: { id: campaign.productId, status: 'ACTIVE' } });
  }
  if (campaign.mode === 'FEATURED_PRODUCTS') {
    return getNextFeaturedProduct(campaign);
  }
  return null;
}

export async function sendAdToGroup(
  campaign: AdCampaign,
  groupId: string,
  product: Product,
  storeName: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const rendered = renderCampaignAd(campaign, product, storeName);
  const chatId = groupId.replace('@', '');

  try {
    if (rendered.imageFileId || rendered.imageUrl) {
      const payload: Record<string, unknown> = {
        chat_id: chatId,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: rendered.buttonText, url: rendered.buttonUrl }]],
        },
      };
      let res: Response;
      if (rendered.imageFileId) {
        payload.document = rendered.imageFileId;
        res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        payload.photo = rendered.imageUrl;
        res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendPhoto`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      if (!res.ok) {
        const err = await res.text();
        return { success: false, error: err };
      }
      const data = await res.json() as { result?: { message_id?: number } };
      return { success: true, messageId: String(data.result?.message_id) };
    } else {
      const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: rendered.text,
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [[{ text: rendered.buttonText, url: rendered.buttonUrl }]],
          },
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        return { success: false, error: err };
      }
      const data = await res.json() as { result?: { message_id?: number } };
      return { success: true, messageId: String(data.result?.message_id) };
    }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

export async function logAdDelivery(params: {
  campaignId: string;
  groupId: string;
  productId?: string;
  telegramMessageId?: string;
  status: AdDeliveryStatus;
  errorMessage?: string;
}): Promise<AdDeliveryLog> {
  return prisma.adDeliveryLog.create({
    data: {
      campaignId: params.campaignId,
      groupId: params.groupId,
      productId: params.productId,
      telegramMessageId: params.telegramMessageId,
      status: params.status,
      errorMessage: params.errorMessage,
    },
  });
}

export async function executeCampaign(campaignId: string, lockKey: string): Promise<{ sent: number; failed: number }> {
  const lock = await prisma.adDeliveryLog.findFirst({
    where: {
      campaignId,
      createdAt: { gte: new Date(Date.now() - 60_000) },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (lock) {
    return { sent: 0, failed: 0 };
  }

  const campaign = await prisma.adCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign || !campaign.isActive) {
    return { sent: 0, failed: 0 };
  }

  const product = await resolveCampaignProduct(campaign);
  if (!product) {
    return { sent: 0, failed: 0 };
  }

  const storeName = env.STORE_NAME || 'Para Panteri';
  const result = await sendAdToGroup(campaign, campaign.groupId, product, storeName);

  await logAdDelivery({
    campaignId,
    groupId: campaign.groupId,
    productId: product.id,
    telegramMessageId: result.messageId,
    status: result.success ? 'SUCCESS' : 'FAILED',
    errorMessage: result.error,
  });

  if (result.success) {
    const nextRun = calculateNextRun(campaign.intervalMinutes);
    if (campaign.mode === 'FEATURED_PRODUCTS') {
      await advanceFeaturedIndex(campaignId);
    }
    await prisma.adCampaign.update({
      where: { id: campaignId },
      data: { lastRunAt: new Date(), nextRunAt: nextRun },
    });
  }

  return { sent: result.success ? 1 : 0, failed: result.success ? 0 : 1 };
}

export function createDefaultCampaign(groupId: string): Partial<AdCampaign> {
  return {
    messageTemplate: DEFAULT_AD_TEMPLATE,
    buttonText: DEFAULT_BUY_BUTTON_TEXT,
    intervalMinutes: 60,
    imageMode: 'PRODUCT_IMAGE',
  } as Partial<AdCampaign>;
}