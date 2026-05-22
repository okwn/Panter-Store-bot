import { PrismaClient, AdCampaign } from '@prisma/client';

const prisma = new PrismaClient();

type CreateAdInput = {
  name: string;
  groupId: string;
  productId?: string | null;
  mode: 'FEATURED_PRODUCTS' | 'SINGLE_PRODUCT' | 'CUSTOM';
  isActive?: boolean;
  intervalMinutes: number;
  messageTemplate: string;
  buttonText: string;
  imageMode?: 'PRODUCT_IMAGE' | 'CUSTOM_IMAGE' | 'NONE';
  customImageFileId?: string | null;
};

export async function createAdCampaign(data: CreateAdInput): Promise<AdCampaign> {
  return prisma.adCampaign.create({
    data: {
      name: data.name,
      groupId: data.groupId,
      productId: data.productId ?? null,
      mode: data.mode,
      isActive: data.isActive ?? true,
      intervalMinutes: data.intervalMinutes,
      messageTemplate: data.messageTemplate,
      buttonText: data.buttonText,
      imageMode: data.imageMode ?? 'PRODUCT_IMAGE',
      customImageFileId: data.customImageFileId ?? null,
    },
  });
}

export async function getActiveCampaigns() {
  return prisma.adCampaign.findMany({ where: { isActive: true }, include: { product: true, group: true } });
}

export async function updateCampaignLastRun(id: string) {
  const next = new Date(Date.now() + 60 * 1000);
  return prisma.adCampaign.update({ where: { id }, data: { lastRunAt: new Date(), nextRunAt: next } });
}

export async function pauseCampaign(id: string) {
  return prisma.adCampaign.update({ where: { id }, data: { isActive: false } });
}

export async function resumeCampaign(id: string) {
  return prisma.adCampaign.update({ where: { id }, data: { isActive: true } });
}