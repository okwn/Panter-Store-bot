import { PrismaClient, Order, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

function generatePublicOrderNo(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PP-${ts}${rand}`;
}

type CreateOrderInput = {
  customerId: string;
  productId: string;
  quantity?: number;
  paymentMethod: 'STRIPE' | 'CRYPTO_TRC20';
};

export async function createOrder(data: CreateOrderInput): Promise<Order> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        publicOrderNo: generatePublicOrderNo(),
        customerId: data.customerId,
        productId: data.productId,
        quantity: data.quantity ?? 1,
        paymentMethod: data.paymentMethod,
        currency: 'USD',
        totalAmount: new Prisma.Decimal(0),
        status: 'CREATED',
        deliveryStatus: 'NOT_READY',
      },
    });
    const product = await tx.product.findUnique({ where: { id: data.productId } });
    if (product) {
      await tx.order.update({
        where: { id: order.id },
        data: { totalAmount: new Prisma.Decimal(product.priceAmount) },
      });
    }
    return order;
  });
}

export async function setOrderPaymentMethod(orderId: string, method: 'STRIPE' | 'CRYPTO_TRC20'): Promise<Order> {
  return prisma.order.update({
    where: { id: orderId },
    data: { paymentMethod: method, status: 'PENDING_PAYMENT' },
  });
}

export async function markOrderPaid(orderId: string): Promise<Order> {
  return prisma.order.update({
    where: { id: orderId },
    data: { status: 'PAID', deliveryStatus: 'READY' },
  });
}

export async function markOrderDelivered(orderId: string): Promise<Order> {
  return prisma.order.update({
    where: { id: orderId },
    data: { status: 'DELIVERED', deliveryStatus: 'DELIVERED' },
  });
}

export async function expireOrder(orderId: string): Promise<Order> {
  return prisma.order.update({ where: { id: orderId }, data: { status: 'EXPIRED' } });
}

export async function getOrderById(id: string) {
  return prisma.order.findUnique({ where: { id }, include: { product: true, customer: true, payments: true } });
}

export async function getOrderByPublicNo(no: string) {
  return prisma.order.findUnique({ where: { publicOrderNo: no } });
}

export async function getOrdersByCustomer(customerId: string) {
  return prisma.order.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' } });
}

export async function updateDeliveryStatus(orderId: string, status: 'NOT_READY' | 'READY' | 'PROCESSING' | 'DELIVERED' | 'FAILED' | 'NEEDS_MANUAL_REVIEW') {
  return prisma.order.update({ where: { id: orderId }, data: { deliveryStatus: status } });
}