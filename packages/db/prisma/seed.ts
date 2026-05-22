import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const ownerTgId = process.env['OWNER_TELEGRAM_ID'] ?? '123456789';

  // Create owner admin
  const owner = await prisma.adminUser.upsert({
    where: { telegramUserId: ownerTgId },
    update: {},
    create: {
      telegramUserId: ownerTgId,
      displayName: 'Owner',
      username: null,
      role: 'OWNER',
    },
  });
  console.log(`Created admin: ${owner.displayName} (${owner.role})`);

  // Sample product 1: Single text delivery
  const p1 = await prisma.product.upsert({
    where: { slug: 'premium-hesap-1-ay' },
    update: {},
    create: {
      title: 'Premium Hesap - 1 Ay',
      slug: 'premium-hesap-1-ay',
      shortDescription: '1 ay süresince tüm Premium özelliklere erişim',
      fullDescription: 'Tüm premium özelliklere 1 ay boyunca sınırsız erişim sağlar.',
      priceAmount: 9.99,
      currency: 'USD',
      status: 'ACTIVE',
      isFeatured: true,
      deliveryType: 'SINGLE_TEXT',
      sortOrder: 1,
      createdByAdminId: owner.id,
    },
  });

  await prisma.productDeliveryConfig.upsert({
    where: { productId: p1.id },
    update: {},
    create: {
      productId: p1.id,
      singleTextContent: 'PREMIUM-1MONTH-ABCD1234-TOKEN',
      deliveryMessageTemplate: '🎉 Premium hesabınız aktif! Token: {CODE}',
    },
  });

  // Sample product 2: File delivery
  const p2 = await prisma.product.upsert({
    where: { slug: 'steam-cuzdan-kodu-100-tl' },
    update: {},
    create: {
      title: 'Steam Cüzdan Kodu - 100 TL',
      slug: 'steam-cuzdan-kodu-100-tl',
      shortDescription: 'Steam cüzdanınıza anında 100 TL ekleyin',
      fullDescription: 'Türkiye Steam hesabınıza anında teslimat.',
      priceAmount: 100.00,
      currency: 'TRY',
      status: 'ACTIVE',
      isFeatured: true,
      deliveryType: 'FILE_DELIVERY',
      sortOrder: 2,
      createdByAdminId: owner.id,
    },
  });

  await prisma.productDeliveryConfig.upsert({
    where: { productId: p2.id },
    update: {},
    create: {
      productId: p2.id,
      fileName: 'steam_100tl.txt',
      fileMimeType: 'text/plain',
      deliveryMessageTemplate: '📦 Dosyanız hazır!',
    },
  });

  // Sample product 3: Stock pool
  const p3 = await prisma.product.upsert({
    where: { slug: 'spotify-premium-6-ay' },
    update: {},
    create: {
      title: 'Spotify Premium - 6 Ay',
      slug: 'spotify-premium-6-ay',
      shortDescription: '6 ay Spotify Premium hesabı',
      fullDescription: 'Spotify Premium 6 aylık abonelik. Reklam yok, offline dinleme.',
      priceAmount: 24.99,
      currency: 'USD',
      status: 'ACTIVE',
      isFeatured: false,
      deliveryType: 'STOCK_POOL',
      sortOrder: 3,
      createdByAdminId: owner.id,
    },
  });

  const demoKeys = ['SPOTIFY6M-KEY001', 'SPOTIFY6M-KEY002', 'SPOTIFY6M-KEY003', 'SPOTIFY6M-KEY004', 'SPOTIFY6M-KEY005'];
  for (const key of demoKeys) {
    await prisma.stockItem.upsert({
      where: { productId_content: { productId: p3.id, content: key } },
      update: {},
      create: { productId: p3.id, content: key, status: 'AVAILABLE' },
    });
  }
  console.log(`Created product 3 with ${demoKeys.length} stock keys`);

  console.log('Seed complete');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());