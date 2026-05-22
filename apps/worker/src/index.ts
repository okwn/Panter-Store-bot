import { Redis } from 'ioredis';
import { Queue, Worker } from 'bullmq';
import { env } from '@parapanteri/config';
import { PrismaClient, releaseStaleReservedStock } from '@parapanteri/db';
import { DELIVERY_JOB_CONFIG, QUEUE_NAMES } from '@parapanteri/shared';

const prisma = new PrismaClient();

const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
});

// ===== Worker Heartbeat — writes to Redis every 15 seconds =====
const HEARTBEAT_KEY = 'worker:heartbeat';
const CRYPTO_SCANNER_KEY = 'crypto:scanner:lastRun';
const AD_SCHEDULER_KEY = 'ad:scheduler:lastRun';
const DELIVERY_LAST_KEY = 'delivery:lastProcessed';

let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

function writeHeartbeat() {
  const now = new Date().toISOString();
  redisConnection
    .multi()
    .set(HEARTBEAT_KEY, now)
    .set(CRYPTO_SCANNER_KEY, lastCryptoRun || now)
    .set(AD_SCHEDULER_KEY, lastAdRun || now)
    .set(DELIVERY_LAST_KEY, lastDeliveryRun || now)
    .exec()
    .catch(() => {});
}

let lastCryptoRun: string | null = null;
let lastAdRun: string | null = null;
let lastDeliveryRun: string | null = null;

// Queue definitions
const paymentCheckQueue = new Queue(QUEUE_NAMES.PAYMENT_CHECK, {
  connection: redisConnection,
});

const deliveryQueue = new Queue(QUEUE_NAMES.DELIVERY, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: DELIVERY_JOB_CONFIG.MAX_ATTEMPTS,
    backoff: { type: 'exponential', delay: DELIVERY_JOB_CONFIG.INITIAL_DELAY_MS },
    removeOnComplete: true,
    removeOnFail: { count: 100 },
  },
});

const adPostQueue = new Queue(QUEUE_NAMES.AD_POST, {
  connection: redisConnection,
});

const stockCheckQueue = new Queue(QUEUE_NAMES.STOCK_CHECK, {
  connection: redisConnection,
});

// Workers
const paymentWorker = new Worker(
  QUEUE_NAMES.PAYMENT_CHECK,
  async (job) => {
    console.log(`[PaymentCheck] Processing job ${job.id}`);
  },
  { connection: redisConnection }
);

const deliveryWorker = new Worker(
  QUEUE_NAMES.DELIVERY,
  async (job) => {
    console.log(`[Delivery] Processing job ${job.id}, attempt ${job.attemptsStarted + 1}/${DELIVERY_JOB_CONFIG.MAX_ATTEMPTS}`);
    const { orderId } = job.data;
    if (!orderId) throw new Error('orderId is required');
    // Disable auto-retry kill switch
    if (env.DISABLE_DELIVERY_AUTO_RETRY) {
      console.log('[Delivery] DISABLE_DELIVERY_AUTO_RETRY active — failing without retry');
      throw new Error('Delivery auto-retry disabled');
    }
    // Call delivery API endpoint
    const apiBase = env.API_BASE_URL || `http://localhost:${env.API_PORT || 8100}`;
    const res = await fetch(`${apiBase}/api/v1/admin/delivery/${orderId}/execute`, { method: 'POST' });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Delivery failed: ${err}`);
    }
    const data = await res.json() as { success: boolean; error?: string; deliveryType: string };
    if (!data.success) throw new Error(data.error || 'Delivery failed');
    console.log(`[Delivery] Order ${orderId} delivered successfully via ${data.deliveryType}`);
    lastDeliveryRun = new Date().toISOString();
    return { orderId, deliveryType: data.deliveryType };
  },
  {
    connection: redisConnection,
    removeOnFail: { count: 100 },
  }
);

const adPostWorker = new Worker(
  QUEUE_NAMES.AD_POST,
  async (job) => {
    console.log(`[AdPost] Processing job ${job.id}`);
    const { campaignId } = job.data;
    if (!campaignId) throw new Error('campaignId is required');
    const apiBase = env.API_BASE_URL || `http://localhost:${env.API_PORT || 8100}`;
    const res = await fetch(`${apiBase}/api/v1/admin/ads/campaigns/${campaignId}/execute`, { method: 'POST' });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Ad campaign failed: ${err}`);
    }
    const data = await res.json() as { success: boolean; sent?: number; failed?: number };
    console.log(`[AdPost] Campaign ${campaignId}: sent=${data.sent || 0}, failed=${data.failed || 0}`);
    return data;
  },
  { connection: redisConnection }
);

const stockCheckWorker = new Worker(
  QUEUE_NAMES.STOCK_CHECK,
  async (job) => {
    console.log(`[StockCheck] Processing job ${job.id}`);
  },
  { connection: redisConnection }
);

// Event handlers
[paymentWorker, deliveryWorker, adPostWorker, stockCheckWorker].forEach((worker) => {
  worker.on('completed', (job) => {
    console.log(`[${worker.name}] Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[${worker.name}] Job ${job?.id} failed:`, err.message);
  });

  worker.on('error', (err) => {
    console.error(`[${worker.name}] Worker error:`, err.message);
  });
});

async function start() {
  console.log('Starting worker...');
  await prisma.$connect();
  console.log('Worker connected to database');
  console.log('Worker is running and waiting for jobs');
  console.log(`Queues: ${QUEUE_NAMES.PAYMENT_CHECK}, ${QUEUE_NAMES.DELIVERY}, ${QUEUE_NAMES.AD_POST}, ${QUEUE_NAMES.STOCK_CHECK}`);

  // Start heartbeat — writes every 15 seconds
  writeHeartbeat();
  heartbeatInterval = setInterval(writeHeartbeat, 15_000);

  // Start crypto scanner loop
  startCryptoScanner();
  // Start order expiry checker
  startOrderExpiryChecker();
  // Start ad campaign scheduler
  startAdScheduler();
  // Start stock orphan recovery (every 5 minutes)
  startStockOrphanRecovery();
  // Start audit log cleanup (once per day at midnight)
  startAuditCleanup();
}

start().catch((err) => {
  console.error('Failed to start worker:', err);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down worker...');
  if (heartbeatInterval) clearInterval(heartbeatInterval);
  if (cryptoScanInterval) clearInterval(cryptoScanInterval);
  if (orderExpiryInterval) clearInterval(orderExpiryInterval);
  if (adScanInterval) clearInterval(adScanInterval);
  if (stockRecoveryInterval) clearInterval(stockRecoveryInterval);
  if (auditCleanupInterval) clearInterval(auditCleanupInterval);
  await prisma.$disconnect();
  await redisConnection.quit();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Shutting down worker...');
  if (heartbeatInterval) clearInterval(heartbeatInterval);
  if (cryptoScanInterval) clearInterval(cryptoScanInterval);
  if (orderExpiryInterval) clearInterval(orderExpiryInterval);
  if (adScanInterval) clearInterval(adScanInterval);
  if (stockRecoveryInterval) clearInterval(stockRecoveryInterval);
  if (auditCleanupInterval) clearInterval(auditCleanupInterval);
  await prisma.$disconnect();
  await redisConnection.quit();
  process.exit(0);
});

export { paymentCheckQueue, deliveryQueue, adPostQueue, stockCheckQueue };

// ===== Ad Campaign Scheduler =====
let adScanInterval: ReturnType<typeof setInterval> | null = null;

async function runAdScheduler() {
  const apiBase = env.API_BASE_URL || `http://localhost:${env.API_PORT || 8100}`;
  try {
    console.log('[AdScheduler] Checking campaigns...');
    const res = await fetch(`${apiBase}/api/v1/admin/ads/campaigns/due`, { method: 'GET' });
    if (res.ok) {
      const data = await res.json() as { dueCampaigns?: Array<{ id: string; name: string }> };
      const campaigns = data.dueCampaigns || [];
      console.log(`[AdScheduler] ${campaigns.length} campaigns due`);
      lastAdRun = new Date().toISOString();
      for (const c of campaigns) {
        await adPostQueue.add('ad', { campaignId: c.id }, { jobId: `ad-${c.id}-${Date.now()}` });
        console.log(`[AdScheduler] Queued campaign: ${c.name} (${c.id})`);
      }
    }
  } catch (err) {
    console.error('[AdScheduler] Error:', err);
  }
}

function startAdScheduler() {
  console.log('[AdScheduler] Starting ad scheduler');
  // Kill switch
  if (env.DISABLE_ADS) {
    console.log('[AdScheduler] DISABLE_ADS is active — ad scheduler disabled');
    return;
  }
  // Pilot mode: skip ad scheduler unless explicitly enabled
  if (env.PILOT_MODE && !env.PILOT_ADS_ENABLED) {
    console.log('[AdScheduler] Pilot mode — PILOT_ADS_ENABLED=false, ad scheduler disabled');
    return;
  }
  runAdScheduler();
  adScanInterval = setInterval(runAdScheduler, 60_000);
}

// ===== Crypto Scanner Loop =====
let cryptoScanInterval: ReturnType<typeof setInterval> | null = null;

async function runCryptoScan() {
  const apiBase = env.API_BASE_URL || `http://localhost:${env.API_PORT || 8100}`;
  try {
    console.log('[CryptoScanner] Scanning wallet...');
    const res = await fetch(`${apiBase}/api/v1/admin/crypto/scan`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json() as { scanned?: number; matched?: number; expired?: number; results?: Array<{ type: string; paymentId?: string; note?: string }> };
      console.log(`[CryptoScanner] Scanned: ${data.scanned || 0}, Matched: ${data.matched || 0}, Expired: ${data.expired || 0}`);
      lastCryptoRun = new Date().toISOString();
      if (data.results) {
        for (const r of data.results) {
          console.log(`[CryptoScanner] ${r.type}`, r.paymentId || '', r.note || '');
        }
      }
    } else {
      console.warn(`[CryptoScanner] Scan API returned ${res.status}`);
    }
  } catch (err) {
    console.error('[CryptoScanner] Scan error:', err);
  }
}

function startCryptoScanner() {
  if (!env.CRYPTO_TRC20_USDT_ADDRESS) {
    console.log('[CryptoScanner] CRYPTO_TRC20_USDT_ADDRESS not configured, scanner disabled');
    return;
  }
  // Kill switch
  if (env.DISABLE_CRYPTO) {
    console.log('[CryptoScanner] DISABLE_CRYPTO is active — crypto scanner disabled');
    return;
  }
  if (env.PILOT_MODE && !env.PILOT_CRYPTO_ENABLED) {
    console.log('[CryptoScanner] Pilot mode — PILOT_CRYPTO_ENABLED=false, scanner disabled');
    return;
  }
  const intervalSecs = env.CRYPTO_SCAN_INTERVAL_SECONDS || 30;
  console.log(`[CryptoScanner] Starting scan loop every ${intervalSecs}s`);
  runCryptoScan();
  cryptoScanInterval = setInterval(runCryptoScan, intervalSecs * 1000);
}

let orderExpiryInterval: ReturnType<typeof setInterval> | null = null;

async function runOrderExpiryCheck() {
  try {
    const apiBase = env.API_BASE_URL || `http://localhost:${env.API_PORT || 8100}`;
    const res = await fetch(`${apiBase}/api/v1/admin/crypto/expire-orders`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json() as { expired?: number };
      if (data.expired && data.expired > 0) {
        console.log(`[OrderExpiry] Expired ${data.expired} pending orders`);
      }
    }
  } catch (err) {
    console.error('[OrderExpiry] Error:', err);
  }
}

function startOrderExpiryChecker() {
  console.log('[OrderExpiry] Starting order expiry checker every 60s');
  runOrderExpiryCheck();
  orderExpiryInterval = setInterval(runOrderExpiryCheck, 60_000);
}

// ===== Stock Orphan Recovery =====
let stockRecoveryInterval: ReturnType<typeof setInterval> | null = null;
const STOCK_ORPHAN_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes

async function runStockOrphanRecovery() {
  try {
    console.log('[StockRecovery] Running stock orphan recovery...');
    const result = await releaseStaleReservedStock(STOCK_ORPHAN_THRESHOLD_MS);
    if (result.released > 0) {
      console.log(`[StockRecovery] Released ${result.released} stale stock reservations`);
    }
    if (result.errors > 0) {
      console.warn(`[StockRecovery] ${result.errors} items failed to release`);
    }
  } catch (err) {
    console.error('[StockRecovery] Error:', err);
  }
}

function startStockOrphanRecovery() {
  console.log('[StockRecovery] Starting stock orphan recovery every 5 minutes');
  runStockOrphanRecovery();
  stockRecoveryInterval = setInterval(runStockOrphanRecovery, 5 * 60 * 1000);
}

// ===== Audit Log Cleanup =====
let auditCleanupInterval: ReturnType<typeof setInterval> | null = null;

async function runAuditCleanup() {
  try {
    const retentionDays = env.AUDIT_RETENTION_DAYS || 365;
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    console.log(`[AuditCleanup] Running cleanup for logs older than ${retentionDays} days (before ${cutoff.toISOString()})`);

    // Only clean low-value non-payment logs older than retention
    // PaymentWebhookEvent and audit logs are NEVER deleted by default
    const result = await prisma.$executeRaw`
      DELETE FROM audit_logs
      WHERE created_at < ${cutoff}
      AND entity_type NOT IN ('Payment', 'Order', 'Customer')
      AND action NOT LIKE 'PAYMENT%'
      AND action NOT LIKE 'ORDER%'
    `;

    if (typeof result === 'number' && result > 0) {
      console.log(`[AuditCleanup] Deleted ${result} old low-priority audit logs`);
    } else if (typeof result === 'object' && 'count' in result) {
      const count = (result as { count: number }).count;
      if (count > 0) console.log(`[AuditCleanup] Deleted ${count} old low-priority audit logs`);
    }
  } catch (err) {
    console.error('[AuditCleanup] Error:', err);
  }
}

function startAuditCleanup() {
  // Run once at startup, then once per day
  console.log('[AuditCleanup] Scheduling audit log cleanup (daily)');
  runAuditCleanup();
  // Schedule for midnight
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const msUntilMidnight = midnight.getTime() - now.getTime();
  setTimeout(() => {
    runAuditCleanup();
    auditCleanupInterval = setInterval(runAuditCleanup, 24 * 60 * 60 * 1000);
  }, msUntilMidnight);
}