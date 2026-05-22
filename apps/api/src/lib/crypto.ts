import { env } from '@parapanteri/config';
import { PrismaClient } from '@parapanteri/db';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';

const prisma = new PrismaClient();

// USDT TRC20 contract address on Tron mainnet
const USDT_TRC20_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

// Local transaction type (since CryptoTransaction is runtime only)
interface StoredTx {
  id: string;
  txHash: string;
  toAddress: string;
  amount: unknown;
  timestamp: Date;
  confirmations: number | null;
}

// TronGrid API response types
interface TronTxInfo {
  tx_id: string;
  block_number: number;
  block_timestamp: number;
  from: string;
  to: string;
  value: number; // in sun (1 TRX = 1,000,000 sun)
  contract_type: string;
  token_info?: {
    symbol: string;
    decimals: number;
    contract_address: string;
  };
  token_id: string;
}

interface TronTxListResponse {
  data: TronTxInfo[];
  success: boolean;
  meta: {
    page_size: number;
    fingerprint: string;
    links: { next: string };
  };
}

export interface CreateCryptoPaymentInput {
  orderId: string;
  publicOrderNo: string;
  expectedAmount: number;
  currency: string;
  customerTelegramId: string;
}

export interface MatchResult {
  type: 'CONFIRMED' | 'NEEDS_REVIEW' | 'NO_MATCH';
  paymentId?: string;
  transactionId?: string;
  note?: string;
}

export async function createCryptoPayment(input: CreateCryptoPaymentInput): Promise<{
  destinationAddress: string;
  expectedAmount: number;
  expiresAt: Date;
}> {
  const destinationAddress = env.CRYPTO_TRC20_USDT_ADDRESS || '';
  if (!destinationAddress) {
    throw new Error('CRYPTO_TRC20_USDT_ADDRESS is not configured');
  }

  const expiresAt = new Date(Date.now() + (env.CRYPTO_PAYMENT_EXPIRY_MINUTES || 60) * 60 * 1000);

  await prisma.payment.create({
    data: {
      orderId: input.orderId,
      provider: 'CRYPTO_TRC20',
      expectedAmount: input.expectedAmount as unknown as Parameters<typeof prisma.payment.create>[0]['data']['expectedAmount'],
      currency: input.currency as 'USD' | 'EUR' | 'TRY' | 'USDT',
      network: 'TRON',
      destinationAddress,
      status: 'PENDING',
      expiresAt,
    },
  });

  await prisma.order.update({
    where: { id: input.orderId },
    data: { expiresAt },
  });

  return { destinationAddress, expectedAmount: input.expectedAmount, expiresAt };
}

export async function scanWalletTransactions(): Promise<StoredTx[]> {
  const destinationAddress = env.CRYPTO_TRC20_USDT_ADDRESS;
  if (!destinationAddress) return [];

  const minConfirmations = env.CRYPTO_MIN_CONFIRMATIONS ?? 19;
  const apiBase = env.TRON_API_BASE_URL || 'https://api.trongrid.io';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (env.TRON_API_KEY) {
    headers['TRON-PRO-API-KEY'] = env.TRON_API_KEY;
  }

  // Fetch recent transactions to the wallet address
  // Using TronGrid v1 API - get transactions to an address
  const url = `${apiBase}/v1/accounts/${destinationAddress}/transactions?only_confirmed=true&limit=200`;

  let allTransactions: TronTxInfo[] = [];

  try {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      console.error(`[CryptoScanner] TronGrid API error: ${response.status}`);
      return [];
    }

    const data = (await response.json()) as { data?: TronTxInfo[]; success?: boolean };
    if (!data?.data) return [];

    // Filter for USDT TRC20 transfers only
    const usdtTxs = data.data.filter(
      (tx) => tx.to === destinationAddress && tx.token_info?.contract_address === USDT_TRC20_CONTRACT
    );

    for (const tx of usdtTxs) {
      // Calculate confirmations (need current block - tx block)
      const currentBlockRes = await fetch(`${apiBase}/wallet/getnowblock`, { headers });
      let confirmations = 0;
      if (currentBlockRes.ok) {
        const currentBlock = (await currentBlockRes.json()) as { block_header?: { raw_data?: { number?: number } } };
        const currentBlockNum = currentBlock?.block_header?.raw_data?.number || 0;
        confirmations = currentBlockNum - tx.block_number;
      }

      // Store transaction (skip if already stored)
      const existing = await prisma.cryptoTransaction.findUnique({ where: { txHash: tx.tx_id } });
      if (existing) continue;

      const tokenDecimals = tx.token_info?.decimals ?? 6;
      const amount = tx.value / Math.pow(10, tokenDecimals);

      const stored = await prisma.cryptoTransaction.create({
        data: {
          network: 'TRON',
          tokenSymbol: 'USDT',
          tokenContract: USDT_TRC20_CONTRACT,
          txHash: tx.tx_id,
          fromAddress: tx.from,
          toAddress: tx.to,
          amount: amount as unknown as Parameters<typeof prisma.cryptoTransaction.create>[0]['data']['amount'],
          blockNumber: tx.block_number,
          confirmations,
          timestamp: new Date(tx.block_timestamp),
          rawPayload: tx as unknown as object,
        },
      });

      allTransactions.push(tx);
    }
  } catch (err) {
    console.error('[CryptoScanner] Failed to scan wallet:', err);
  }

  return allTransactions as unknown as StoredTx[];
}

export async function matchTransactionsToPayments(): Promise<MatchResult[]> {
  const results: MatchResult[] = [];

  // Get all pending crypto payments ordered by creation time
  const pendingPayments = await prisma.payment.findMany({
    where: {
      provider: 'CRYPTO_TRC20',
      status: 'PENDING',
    },
    include: { order: true },
    orderBy: { createdAt: 'asc' },
  });

  // Get un-matched transactions
  const unmatchedTxs = await prisma.cryptoTransaction.findMany({
    where: { matchedPaymentId: null },
    orderBy: { timestamp: 'asc' },
  });

  for (const tx of unmatchedTxs) {
    // Find matching payments by destination address and timing
    const matchingPayments = pendingPayments.filter((p) => {
      if (p.destinationAddress !== tx.toAddress) return false;
      if (!p.expiresAt || new Date(p.expiresAt) < new Date()) return false;
      if (p.order.createdAt > tx.timestamp) return false; // tx before order creation
      return true;
    });

    if (matchingPayments.length === 0) {
      continue; // No matching pending payment
    }

    const txAmt = Number(tx.amount);

    if (matchingPayments.length === 1) {
      const payment = matchingPayments[0];
      const expectedAmt = Number(payment.expectedAmount);
      const diff = txAmt - expectedAmt;

      // Check minimum confirmations
      const minConfs = env.CRYPTO_MIN_CONFIRMATIONS ?? 19;
      if (tx.confirmations !== null && tx.confirmations < minConfs) {
        results.push({
          type: 'NO_MATCH',
          note: `Insufficient confirmations: ${tx.confirmations}/${minConfs}`,
        });
        continue;
      }

      // Determine payment category based on amount
      const TOLERANCE = 0.01; // 1 cent tolerance for rounding
      const isExact = Math.abs(diff) < TOLERANCE;
      const isUnderpaid = diff < -TOLERANCE;
      const isOverpaid = diff > TOLERANCE;

      if (isExact) {
        // Exact match — auto confirm and deliver
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'CONFIRMED',
            transactionHash: tx.txHash,
            paidAmount: tx.amount as unknown as Parameters<typeof prisma.payment.update>[0]['data']['paidAmount'],
          },
        });

        await prisma.order.update({
          where: { id: payment.orderId },
          data: { status: 'PAID', deliveryStatus: 'READY' },
        });

        await prisma.cryptoTransaction.update({
          where: { id: tx.id },
          data: { matchedPaymentId: payment.id },
        });

        await enqueueDelivery(payment.orderId);

        results.push({ type: 'CONFIRMED', paymentId: payment.id, transactionId: tx.id });
      } else if (isUnderpaid) {
        // Underpaid — mark NEEDS_REVIEW, do NOT deliver
        const shortfall = expectedAmt - txAmt;
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'NEEDS_REVIEW',
            reviewNote: `UNDERPAID: received ${txAmt} ${payment.currency}, expected ${expectedAmt} ${payment.currency}. Shortfall: ${shortfall.toFixed(2)}. TX: ${tx.txHash}`,
            transactionHash: tx.txHash,
            paidAmount: tx.amount as unknown as Parameters<typeof prisma.payment.update>[0]['data']['paidAmount'],
          },
        });

        await prisma.cryptoTransaction.update({
          where: { id: tx.id },
          data: { matchedPaymentId: payment.id },
        });

        results.push({
          type: 'NEEDS_REVIEW',
          paymentId: payment.id,
          transactionId: tx.id,
          note: `UNDERPAID: shortfall ${shortfall.toFixed(2)} ${payment.currency}`,
        });
      } else if (isOverpaid) {
        // Overpaid — mark NEEDS_REVIEW, do NOT auto-refund
        const excess = txAmt - expectedAmt;
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'NEEDS_REVIEW',
            reviewNote: `OVERPAID: received ${txAmt} ${payment.currency}, expected ${expectedAmt} ${payment.currency}. Excess: ${excess.toFixed(2)} ${payment.currency}. TX: ${tx.txHash}`,
            transactionHash: tx.txHash,
            paidAmount: tx.amount as unknown as Parameters<typeof prisma.payment.update>[0]['data']['paidAmount'],
          },
        });

        await prisma.cryptoTransaction.update({
          where: { id: tx.id },
          data: { matchedPaymentId: payment.id },
        });

        results.push({
          type: 'NEEDS_REVIEW',
          paymentId: payment.id,
          transactionId: tx.id,
          note: `OVERPAID: excess ${excess.toFixed(2)} ${payment.currency}`,
        });
      }
    } else {
      // Multiple pending orders match - mark all as NEEDS_REVIEW (AMBIGUOUS)
      for (const payment of matchingPayments) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'NEEDS_REVIEW',
            reviewNote: `AMBIGUOUS: tx ${tx.txHash} (${txAmt}) matches multiple pending orders. Expected: ${Number(payment.expectedAmount)}`,
            transactionHash: tx.txHash,
            paidAmount: tx.amount as unknown as Parameters<typeof prisma.payment.update>[0]['data']['paidAmount'],
          },
        });

        await prisma.cryptoTransaction.update({
          where: { id: tx.id },
          data: { matchedPaymentId: payment.id },
        });
      }

      results.push({
        type: 'NEEDS_REVIEW',
        transactionId: tx.id,
        note: `AMBIGUOUS: tx matches ${matchingPayments.length} pending payments`,
      });
    }
  }

  return results;
}

export async function expirePendingCryptoOrders(): Promise<number> {
  const now = new Date();

  const expiredPayments = await prisma.payment.findMany({
    where: {
      provider: 'CRYPTO_TRC20',
      status: 'PENDING',
      expiresAt: { lt: now },
    },
  });

  for (const payment of expiredPayments) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'EXPIRED' },
    });

    // Release stock reservation
    try {
      const { releaseStockByOrderId } = await import('@parapanteri/db');
      await releaseStockByOrderId(payment.orderId);
    } catch {
      // Service might not be available
    }

    // Update order status
    await prisma.order.update({
      where: { id: payment.orderId },
      data: { status: 'EXPIRED' },
    });
  }

  return expiredPayments.length;
}

export async function approveReviewPayment(paymentId: string, adminId: string, reason: string): Promise<void> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { order: { include: { deliveryLogs: true } } },
  });

  if (!payment || payment.status !== 'NEEDS_REVIEW') {
    throw new Error('Payment not in NEEDS_REVIEW status');
  }

  if (!payment.transactionHash) {
    throw new Error('No transaction hash attached');
  }

  // Safety: block if order is already delivered/cancelled/refunded
  const terminalOrderStatuses = ['DELIVERED', 'CANCELLED', 'REFUNDED', 'EXPIRED'];
  if (terminalOrderStatuses.includes(payment.order.status)) {
    throw new Error(`Cannot approve payment: order is already ${payment.order.status}`);
  }

  // Safety: block if payment is already CONFIRMED or REFUNDED
  const terminalPaymentStatuses = ['CONFIRMED', 'REFUNDED', 'EXPIRED'];
  if (terminalPaymentStatuses.includes(payment.status)) {
    throw new Error(`Cannot approve: payment is already ${payment.status}`);
  }

  // Check txHash is not already assigned to another confirmed payment
  if (payment.transactionHash) {
    const conflictingPayment = await prisma.payment.findFirst({
      where: {
        transactionHash: payment.transactionHash,
        status: 'CONFIRMED',
        id: { not: paymentId },
      },
    });
    if (conflictingPayment) {
      throw new Error(`Transaction ${payment.transactionHash} already assigned to another confirmed payment`);
    }
  }

  // Mark as confirmed
  await prisma.payment.update({
    where: { id: paymentId },
    data: { status: 'CONFIRMED', reviewNote: `Approved by admin ${adminId}: ${reason}` },
  });

  await prisma.order.update({
    where: { id: payment.orderId },
    data: { status: 'PAID', deliveryStatus: 'READY' },
  });

  // Audit log with full details
  await prisma.auditLog.create({
    data: {
      actorAdminId: adminId,
      action: 'CRYPTO_PAYMENT_APPROVED',
      entityType: 'Payment',
      entityId: paymentId,
      metadata: {
        transactionHash: payment.transactionHash,
        expectedAmount: payment.expectedAmount.toString(),
        paidAmount: payment.paidAmount?.toString() ?? 'unknown',
        difference: payment.paidAmount
          ? (Number(payment.paidAmount) - Number(payment.expectedAmount)).toFixed(4)
          : 'unknown',
        reason,
        orderId: payment.orderId,
      },
    },
  });

  // Enqueue delivery exactly once
  const alreadyHasDelivery = payment.order.deliveryLogs.some(
    (log) => log.status === 'SUCCESS' && log.message.includes('Manual approve')
  );
  if (!alreadyHasDelivery) {
    await enqueueDelivery(payment.orderId);
  }
}

export async function rejectReviewPayment(paymentId: string, adminId: string, reason: string): Promise<void> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { order: true },
  });

  if (!payment || payment.status !== 'NEEDS_REVIEW') {
    throw new Error('Payment not in NEEDS_REVIEW status');
  }

  await prisma.payment.update({
    where: { id: paymentId },
    data: {
      status: 'FAILED',
      reviewNote: `Rejected by admin ${adminId}: ${reason}`,
    },
  });

  await prisma.order.update({
    where: { id: payment.orderId },
    data: { status: 'FAILED' },
  });

  // Release stock reservation
  try {
    const { releaseStockByOrderId } = await import('@parapanteri/db');
    await releaseStockByOrderId(payment.orderId);
  } catch { /* ignore */ }

  // Audit log
  await prisma.auditLog.create({
    data: {
      actorAdminId: adminId,
      action: 'CRYPTO_PAYMENT_REJECTED',
      entityType: 'Payment',
      entityId: paymentId,
      metadata: {
        transactionHash: payment.transactionHash ?? 'unknown',
        expectedAmount: payment.expectedAmount.toString(),
        paidAmount: payment.paidAmount?.toString() ?? 'unknown',
        reason,
        orderId: payment.orderId,
      },
    },
  });
}

async function enqueueDelivery(orderId: string): Promise<void> {
  try {
    const redis = new (IORedis as unknown as { new(url: string): object })(env.REDIS_URL || 'redis://localhost:6380');
    const q = new Queue('delivery', { connection: redis });
    await q.add('deliver', { orderId }, { removeOnComplete: true });
  } catch {
    // Fallback to worker HTTP
    const port = process.env['WORKER_PORT'] || '8102';
    fetch(`http://localhost:${port}/deliver/${orderId}`, { method: 'POST' }).catch(() => {});
  }
}

export async function getCryptoPaymentStatus(orderId: string): Promise<string> {
  const payment = await prisma.payment.findFirst({
    where: { orderId, provider: 'CRYPTO_TRC20' },
  });
  return payment?.status || 'UNKNOWN';
}
