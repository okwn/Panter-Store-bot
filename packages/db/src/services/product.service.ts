import { PrismaClient, Product, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

type CreateProductInput = {
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription?: string | null;
  imageFileId?: string | null;
  imageUrl?: string | null;
  priceAmount: number;
  currency: string;
  status?: string;
  isFeatured?: boolean;
  deliveryType: string;
  sortOrder?: number;
  createdByAdminId?: string | null;
};

type UpdateProductInput = {
  title?: string;
  shortDescription?: string;
  fullDescription?: string | null;
  imageFileId?: string | null;
  imageUrl?: string | null;
  priceAmount?: number;
  currency?: string;
  status?: string;
  isFeatured?: boolean;
  deliveryType?: string;
  sortOrder?: number;
};

function mapStatus(s: string | undefined) {
  return (s ?? 'DRAFT') as 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
}
function mapDelivery(s: string) {
  return s as 'SINGLE_TEXT' | 'FILE_DELIVERY' | 'STOCK_POOL';
}
function mapCurrency(s: string) {
  return s as 'USD' | 'EUR' | 'TRY' | 'USDT';
}

export async function createProduct(data: CreateProductInput): Promise<Product> {
  return prisma.product.create({
    data: {
      title: data.title,
      slug: data.slug,
      shortDescription: data.shortDescription,
      fullDescription: data.fullDescription ?? null,
      imageFileId: data.imageFileId ?? null,
      imageUrl: data.imageUrl ?? null,
      priceAmount: new Prisma.Decimal(data.priceAmount),
      currency: mapCurrency(data.currency),
      status: mapStatus(data.status),
      isFeatured: data.isFeatured ?? false,
      deliveryType: mapDelivery(data.deliveryType),
      sortOrder: data.sortOrder ?? 0,
      createdByAdminId: data.createdByAdminId ?? null,
    },
  });
}

export async function updateProduct(id: string, data: UpdateProductInput): Promise<Product> {
  const updateData: Prisma.ProductUpdateInput = {};
  if (data.title !== undefined) updateData.title = data.title;
  if (data.shortDescription !== undefined) updateData.shortDescription = data.shortDescription;
  if (data.fullDescription !== undefined) updateData.fullDescription = data.fullDescription;
  if (data.imageFileId !== undefined) updateData.imageFileId = data.imageFileId;
  if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl;
  if (data.priceAmount !== undefined) (updateData as Record<string, unknown>)['priceAmount'] = new Prisma.Decimal(data.priceAmount);
  if (data.currency !== undefined) updateData.currency = mapCurrency(data.currency);
  if (data.status !== undefined) updateData.status = mapStatus(data.status);
  if (data.isFeatured !== undefined) updateData.isFeatured = data.isFeatured;
  if (data.deliveryType !== undefined) updateData.deliveryType = mapDelivery(data.deliveryType);
  if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

  return prisma.product.update({ where: { id }, data: updateData });
}

export async function activateProduct(id: string): Promise<Product> {
  const product = await prisma.product.findUnique({ where: { id }, include: { deliveryConfig: true } });
  if (!product) throw new Error('Product not found');
  if (product.deliveryType === 'FILE_DELIVERY' && !product.deliveryConfig?.fileTelegramFileId) {
    throw new Error('FILE_DELIVERY product requires a valid fileTelegramFileId before activation');
  }
  return prisma.product.update({ where: { id }, data: { status: 'ACTIVE' } });
}

export async function pauseProduct(id: string): Promise<Product> {
  return prisma.product.update({ where: { id }, data: { status: 'PAUSED' } });
}

export async function archiveProduct(id: string): Promise<Product> {
  return prisma.product.update({ where: { id }, data: { status: 'ARCHIVED' } });
}

export async function listActiveProducts(): Promise<Product[]> {
  return prisma.product.findMany({
    where: { status: 'ACTIVE' },
    orderBy: [{ isFeatured: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
}

export async function listFeaturedProducts(): Promise<Product[]> {
  return prisma.product.findMany({
    where: { status: 'ACTIVE', isFeatured: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
}

export async function getProductById(id: string): Promise<Product | null> {
  return prisma.product.findUnique({ where: { id } });
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  return prisma.product.findUnique({ where: { slug } });
}

export async function listAllProducts(): Promise<Product[]> {
  return prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
}