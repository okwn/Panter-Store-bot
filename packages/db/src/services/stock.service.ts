import { PrismaClient, StockItem, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

type BulkStockInput = {
  productId: string;
  items: { content: string }[];
};

export async function addStockItems(productId: string, items: { content: string }[]): Promise<StockItem[]> {
  return prisma.$transaction(async (tx) => {
    const created = await Promise.all(
      items.map((item) =>
        tx.stockItem.create({
          data: { productId, content: item.content, status: 'AVAILABLE' },
        })
      )
    );
    const count = await tx.stockItem.count({ where: { productId, status: 'AVAILABLE' } });
    if (count > 0) {
      await tx.product.update({ where: { id: productId }, data: { status: 'ACTIVE' } });
    }
    return created;
  });
}

export async function countStockByProductId(productId: string) {
  const [available, reserved, delivered] = await Promise.all([
    prisma.stockItem.count({ where: { productId, status: 'AVAILABLE' } }),
    prisma.stockItem.count({ where: { productId, status: 'RESERVED' } }),
    prisma.stockItem.count({ where: { productId, status: 'DELIVERED' } }),
  ]);
  return { available, reserved, delivered };
}

export async function reserveStockItemForOrder(productId: string, orderId: string): Promise<StockItem | null> {
  return prisma.$transaction(async (tx) => {
    const item = await tx.stockItem.findFirst({
      where: { productId, status: 'AVAILABLE' },
      orderBy: { createdAt: 'asc' },
    });
    if (!item) return null;
    return tx.stockItem.update({
      where: { id: item.id },
      data: { status: 'RESERVED', reservedOrderId: orderId, reservedAt: new Date() },
    });
  });
}

export async function markStockDelivered(itemId: string, orderId: string): Promise<StockItem> {
  return prisma.stockItem.update({
    where: { id: itemId },
    data: { status: 'DELIVERED', deliveredOrderId: orderId, deliveredAt: new Date() },
  });
}

export async function releaseStockReservation(itemId: string): Promise<StockItem> {
  return prisma.stockItem.update({
    where: { id: itemId },
    data: { status: 'AVAILABLE', reservedOrderId: null, reservedAt: null },
  });
}

export async function releaseStockByOrderId(orderId: string): Promise<void> {
  await prisma.stockItem.updateMany({
    where: { reservedOrderId: orderId, status: 'RESERVED' },
    data: { status: 'AVAILABLE', reservedOrderId: null, reservedAt: null },
  });
}

export async function releaseExpiredReservations(orderId: string): Promise<void> {
  await prisma.stockItem.updateMany({
    where: { reservedOrderId: orderId, status: 'RESERVED' },
    data: { status: 'AVAILABLE', reservedOrderId: null, reservedAt: null },
  });
}

export async function releaseStaleReservedStock(staleThresholdMs: number): Promise<{ released: number; errors: number }> {
  const threshold = new Date(Date.now() - staleThresholdMs);
  const staleItems = await prisma.stockItem.findMany({
    where: {
      status: 'RESERVED',
      reservedAt: { lt: threshold },
    },
  });

  let released = 0;
  let errors = 0;

  for (const item of staleItems) {
    try {
      // Look up the associated order
      const order = item.reservedOrderId
        ? await prisma.order.findUnique({ where: { id: item.reservedOrderId } })
        : null;

      // Never release if order is DELIVERED (item was already delivered)
      if (order?.status === 'DELIVERED') {
        continue;
      }

      // If order is PAID but stuck in FAILED delivery, mark for manual review
      // Keep reserved — delivery retry may still work
      if (order?.status === 'PAID') {
        continue;
      }

      // If order is EXPIRED, CANCELLED, or FAILED — release stock back to AVAILABLE
      if (order && ['EXPIRED', 'CANCELLED', 'FAILED'].includes(order.status)) {
        await prisma.stockItem.update({
          where: { id: item.id },
          data: { status: 'AVAILABLE', reservedOrderId: null, reservedAt: null },
        });
        released++;
        continue;
      }

      // If order doesn't exist or is in an unexpected state, release to be safe
      if (!order) {
        await prisma.stockItem.update({
          where: { id: item.id },
          data: { status: 'AVAILABLE', reservedOrderId: null, reservedAt: null },
        });
        released++;
      }
    } catch {
      errors++;
    }
  }

  return { released, errors };
}