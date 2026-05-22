/* eslint-disable @typescript-eslint/no-explicit-any */
import { env } from '@parapanteri/config';
import { PrismaClient, DeliveryType } from '@parapanteri/db';
import { decryptSecret, isEncryptedContent } from '@parapanteri/shared';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { DELIVERY_JOB_CONFIG, MAX_DELIVERY_RETRIES } from '@parapanteri/shared';

const prisma = new PrismaClient();

export interface DeliveryResult {
  success: boolean;
  deliveredContent?: string;
  stockItemId?: string;
  error?: string;
  deliveryType: DeliveryType;
}

// ===== Delivery State Machine =====

type DeliveryStatusValue = 'NOT_READY' | 'READY' | 'PROCESSING' | 'DELIVERED' | 'FAILED' | 'NEEDS_MANUAL_REVIEW';

// Valid state transitions
const VALID_TRANSITIONS: Record<DeliveryStatusValue, DeliveryStatusValue[]> = {
  NOT_READY: ['READY'],
  READY: ['PROCESSING', 'FAILED'],
  PROCESSING: ['DELIVERED', 'FAILED', 'NEEDS_MANUAL_REVIEW'],
  DELIVERED: [], // terminal
  FAILED: ['READY'], // can retry
  NEEDS_MANUAL_REVIEW: [], // only admin can change
};

function canTransition(from: DeliveryStatusValue, to: DeliveryStatusValue): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

function redactError(error: string): string {
  // Redact sensitive info from errors while keeping structure for debugging
  // e.g. "Invalid token abc123xyz" → "Invalid token [REDACTED]"
  // e.g. "API error: rate limit exceeded" → "API error: [REDACTED]"
  return error.replace(/(token|key|password|secret|api[_-]?key|bearer)[=:\s]*[a-zA-Z0-9_\-]{5,}/gi, '$1=[REDACTED]');
}

function redactStockContent(content: string): string {
  if (!content || content.length <= 8) return '[REDACTED]';
  const visible = 3;
  return content.slice(0, visible) + '*'.repeat(Math.min(content.length - visible * 2, 12)) + content.slice(-visible);
}

function buildDeliveryMessage(order: any, product: any, content: string): string {
  const tmpl = order.product?.deliveryConfig?.deliveryMessageTemplate || `✅ <b>Ödemeniz onaylandı!</b>\n\n📦 Ürününüz: {{productTitle}}\n🔢 Sipariş No: {{orderNo}}\n\n🔑 Teslimat:\n{{deliveryContent}}`;
  return tmpl.replace('{{productTitle}}', product.title).replace('{{orderNo}}', order.publicOrderNo).replace('{{deliveryContent}}', content);
}

async function logDeliveryResult(params: {
  orderId: string;
  productId: string;
  customerId: string;
  deliveryType: DeliveryType;
  status: 'SUCCESS' | 'FAILED';
  message: string;
  telegramMessageId?: string;
  retryCount?: number;
}): Promise<void> {
  const redactedMessage = params.status === 'FAILED' ? redactError(params.message) : params.message;
  await prisma.deliveryLog.create({
    data: {
      orderId: params.orderId,
      productId: params.productId,
      customerId: params.customerId,
      deliveryType: params.deliveryType,
      status: params.status,
      message: redactedMessage,
      telegramMessageId: params.telegramMessageId,
      retryCount: params.retryCount ?? 0,
      lastError: params.status === 'FAILED' ? redactError(params.message) : null,
    },
  });
}

async function sendTelegramMessage(telegramUserId: string, text: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: telegramUserId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => 'unknown');
      return { success: false, error: `Telegram API ${res.status}: ${body.slice(0, 100)}` };
    }
    const data = await res.json() as { ok: boolean; result?: { message_id: number } };
    return { success: data.ok, messageId: data.result?.message_id?.toString(), error: data.ok ? undefined : 'Telegram returned ok=false' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { success: false, error: msg };
  }
}

async function sendTelegramFile(telegramUserId: string, fileId: string, filename: string, caption: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: telegramUserId, document: fileId, filename, caption, parse_mode: 'HTML' }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => 'unknown');
      return { success: false, error: `Telegram API ${res.status}: ${body.slice(0, 100)}` };
    }
    const data = await res.json() as { ok: boolean; result?: { message_id: number } };
    return { success: data.ok, messageId: data.result?.message_id?.toString(), error: data.ok ? undefined : 'Telegram returned ok=false' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { success: false, error: msg };
  }
}

async function notifyAdmin(message: string): Promise<void> {
  const adminIds = env.ADMIN_TELEGRAM_IDS;
  if (!adminIds || adminIds.length === 0) return;
  for (const adminId of adminIds) {
    await sendTelegramMessage(adminId, `⚠️ [Delivery Alert]\n${message}`);
  }
}

export async function deliverOrder(orderId: string): Promise<DeliveryResult> {
  const order: any = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      product: { include: { deliveryConfig: true, stockItems: { where: { status: { in: ['AVAILABLE', 'RESERVED'] } } } } },
      customer: true,
      payments: true,
    },
  });

  if (!order) return { success: false, error: 'Order not found', deliveryType: 'SINGLE_TEXT' };

  // Validate order can be delivered
  if (order.status !== 'PAID') return { success: false, error: `Order not paid: ${order.status}`, deliveryType: order.product.deliveryType };
  if (order.deliveryStatus === 'DELIVERED') return { success: false, error: 'Already delivered', deliveryType: order.product.deliveryType };
  if (order.deliveryStatus === 'NEEDS_MANUAL_REVIEW') return { success: false, error: 'Order needs manual review', deliveryType: order.product.deliveryType };

  const deliveryType: DeliveryType = order.product.deliveryType;

  // State machine: transition from READY to PROCESSING
  if (order.deliveryStatus === 'READY' || order.deliveryStatus === 'FAILED') {
    await prisma.order.update({ where: { id: orderId }, data: { deliveryStatus: 'PROCESSING' } });
  } else if (order.deliveryStatus !== 'PROCESSING') {
    // Only READY, FAILED, or reprocessed PROCESSING orders should proceed
    return { success: false, error: `Invalid delivery state: ${order.deliveryStatus}`, deliveryType };
  }

  // Check retry count against max
  if (order.deliveryRetryCount >= MAX_DELIVERY_RETRIES) {
    await prisma.order.update({ where: { id: orderId }, data: { deliveryStatus: 'NEEDS_MANUAL_REVIEW' } });
    await logDeliveryResult({
      orderId, productId: order.productId, customerId: order.customerId, deliveryType,
      status: 'FAILED', message: `Max retries (${MAX_DELIVERY_RETRIES}) exceeded`, retryCount: order.deliveryRetryCount,
    });
    await notifyAdmin(`Order ${order.publicOrderNo} reached max retry count and needs manual review.`);
    return { success: false, error: `Max retries exceeded (${MAX_DELIVERY_RETRIES})`, deliveryType };
  }

  try {
    let result: DeliveryResult;
    switch (deliveryType) {
      case 'SINGLE_TEXT': result = await deliverSingleText(order); break;
      case 'FILE_DELIVERY': result = await deliverFile(order); break;
      case 'STOCK_POOL': result = await deliverStockPool(order); break;
      default: result = { success: false, error: `Unknown type: ${deliveryType}`, deliveryType };
    }

    if (result.success) {
      await prisma.order.update({ where: { id: orderId }, data: { deliveryStatus: 'DELIVERED', status: 'DELIVERED' } });
      await logDeliveryResult({
        orderId, productId: order.productId, customerId: order.customerId, deliveryType,
        status: 'SUCCESS', message: `Delivery completed via ${deliveryType}`, retryCount: order.deliveryRetryCount,
      });
    } else {
      // Telegram send failed - keep order PAID, mark delivery FAILED, stock stays RESERVED
      const newStatus = order.deliveryRetryCount + 1 >= MAX_DELIVERY_RETRIES ? 'NEEDS_MANUAL_REVIEW' : 'FAILED';
      await prisma.order.update({ where: { id: orderId }, data: { deliveryStatus: newStatus } });
      await logDeliveryResult({
        orderId, productId: order.productId, customerId: order.customerId, deliveryType,
        status: 'FAILED', message: result.error || 'Telegram delivery failed', retryCount: order.deliveryRetryCount,
      });
      if (newStatus === 'NEEDS_MANUAL_REVIEW') {
        await notifyAdmin(`Order ${order.publicOrderNo} delivery failed permanently. Needs manual review. Error: ${redactError(result.error || 'unknown')}`);
      }
    }
    return result;
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Delivery failed';
    const redactedError = redactError(error);
    const newStatus = order.deliveryRetryCount + 1 >= MAX_DELIVERY_RETRIES ? 'NEEDS_MANUAL_REVIEW' : 'FAILED';
    await prisma.order.update({ where: { id: orderId }, data: { deliveryStatus: newStatus } });
    await logDeliveryResult({
      orderId, productId: order.productId, customerId: order.customerId, deliveryType,
      status: 'FAILED', message: redactedError, retryCount: order.deliveryRetryCount,
    });
    return { success: false, error: redactedError, deliveryType };
  }
}

async function deliverSingleText(order: any): Promise<DeliveryResult> {
  const content = order.product.deliveryConfig?.singleTextContent || '';
  const template = order.product.deliveryConfig?.deliveryMessageTemplate;
  let message: string;
  if (template) {
    message = buildDeliveryMessage(order, order.product, content);
  } else {
    message = `✅ <b>Ödemeniz onaylandı!</b>\n\n📦 Ürününüz: <b>${order.product.title}</b>\n\n🔑 Teslimat:\n${content}`;
  }
  const sendResult = await sendTelegramMessage(order.customer.telegramUserId, message);
  if (!sendResult.success) return { success: false, error: sendResult.error || 'Telegram send failed', deliveryType: 'SINGLE_TEXT' };
  return { success: true, deliveredContent: content, deliveryType: 'SINGLE_TEXT' };
}

async function deliverFile(order: any): Promise<DeliveryResult> {
  const config = order.product.deliveryConfig;
  if (!config?.fileTelegramFileId) return { success: false, error: 'No file configured (fileTelegramFileId missing)', deliveryType: 'FILE_DELIVERY' };
  const template = config.deliveryMessageTemplate;
  let message = template ? buildDeliveryMessage(order, order.product, '') : `✅ <b>Ödemeniz onaylandı!</b>\n\n📦 Ürününüz: <b>${order.product.title}</b>\n\n📎 Dosya gönderiliyor...`;
  const sendResult = await sendTelegramFile(order.customer.telegramUserId, config.fileTelegramFileId, config.fileName || order.product.title, message);
  if (!sendResult.success) return { success: false, error: sendResult.error || 'Telegram file send failed', deliveryType: 'FILE_DELIVERY' };
  return { success: true, deliveryType: 'FILE_DELIVERY' };
}

async function deliverStockPool(order: any): Promise<DeliveryResult> {
  // Check if this order already has a reserved item (from a previous failed attempt)
  const existingReservation = await prisma.stockItem.findFirst({
    where: { reservedOrderId: order.id, status: { in: ['RESERVED'] } },
  });

  let stockItem: any;
  if (existingReservation) {
    // Reuse the previously reserved item
    stockItem = existingReservation;
  } else {
    // Atomic reservation: UPDATE ... WHERE status = AVAILABLE prevents race conditions
    const result = await prisma.$transaction(async (tx: any) => {
      const res = await tx.$executeRaw`
        UPDATE stock_items
        SET status = 'RESERVED', reserved_at = NOW(), reserved_order_id = ${order.id}
        WHERE id = (
          SELECT id FROM stock_items
          WHERE product_id = ${order.productId} AND status = 'AVAILABLE'
          ORDER BY created_at ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        RETURNING id, content
      `;
      if (!res || res.length === 0) return null;
      return { id: res[0].id, content: res[0].content };
    });
    if (!result) return { success: false, error: 'No available stock', deliveryType: 'STOCK_POOL' };
    stockItem = result;
  }

  const secret = env.STOCK_SECRET_KEY || '';
  let content = stockItem.content;
  if (secret && isEncryptedContent(content)) {
    try {
      content = decryptSecret(content, secret);
    } catch {
      // If decryption fails and this is not a retry, the content may be corrupt or wrong key
      content = '[DECRYPTION_FAILED]';
    }
  }

  const template = order.product.deliveryConfig?.deliveryMessageTemplate;
  let message = template ? buildDeliveryMessage(order, order.product, content) : `✅ <b>Ödemeniz onaylandı!</b>\n\n📦 Ürününüz: <b>${order.product.title}</b>\n\n🔑 Teslimat:\n${content}`;

  const sendResult = await sendTelegramMessage(order.customer.telegramUserId, message);
  if (!sendResult.success) {
    // Do NOT mark stock DELIVERED - keep it RESERVED so it can be retried with the same item
    return { success: false, error: sendResult.error || 'Telegram send failed', deliveryType: 'STOCK_POOL', stockItemId: stockItem.id };
  }

  // Delivery succeeded - mark stock as DELIVERED
  await prisma.stockItem.update({ where: { id: stockItem.id }, data: { status: 'DELIVERED' } });
  return { success: true, deliveredContent: content, stockItemId: stockItem.id, deliveryType: 'STOCK_POOL' };
}

export async function retryDelivery(orderId: string): Promise<DeliveryResult> {
  return deliverOrder(orderId);
}

export async function encryptStockContent(content: string): Promise<string> {
  const { encryptSecret } = await import('@parapanteri/shared');
  return encryptSecret(content, env.STOCK_SECRET_KEY);
}