import { env } from '@parapanteri/config';

export interface OwnerAlert {
  message: string;
  severity: 'warning' | 'critical' | 'info';
  metadata?: Record<string, string>;
}

let lastAlertTime: Record<string, number> = {};

async function sendTelegramMessage(chatId: string, text: string): Promise<void> {
  if (!env.BOT_TOKEN || !chatId) return;
  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  }).catch(() => {});
}

export async function sendOwnerAlert(alert: OwnerAlert): Promise<void> {
  if (!env.OWNER_ALERTS_ENABLED) return;
  if (!env.OWNER_TELEGRAM_ID) return;

  const key = `${alert.severity}:${alert.message}`;
  const now = Date.now();
  const last = lastAlertTime[key] || 0;

  // Debounce: don't send same alert more than once per 5 minutes
  if (now - last < 5 * 60 * 1000) return;
  lastAlertTime[key] = now;

  const emoji = alert.severity === 'critical' ? '🚨' : alert.severity === 'warning' ? '⚠️' : 'ℹ️';
  let text = `${emoji} <b>${alert.severity.toUpperCase()}</b>\n\n${alert.message}`;
  if (alert.metadata) {
    for (const [k, v] of Object.entries(alert.metadata)) {
      text += `\n${k}: ${v}`;
    }
  }

  await sendTelegramMessage(env.OWNER_TELEGRAM_ID, text);
}

export async function alertDeliveryFailed(orderPublicNo: string, error: string, retryCount: number): Promise<void> {
  await sendOwnerAlert({
    message: `Delivery failed for order ${orderPublicNo} after ${retryCount} retries. Error: ${error}`,
    severity: retryCount >= 5 ? 'critical' : 'warning',
    metadata: { order: orderPublicNo, retries: String(retryCount) },
  });
}

export async function alertCryptoScannerFailed(error: string, consecutiveFailures: number): Promise<void> {
  await sendOwnerAlert({
    message: `Crypto scanner failed ${consecutiveFailures} consecutive times. Last error: ${error}`,
    severity: consecutiveFailures >= 3 ? 'critical' : 'warning',
    metadata: { consecutiveFailures: String(consecutiveFailures) },
  });
}

export async function alertStripeWebhookSignatureSpike(count: number, windowMinutes: number): Promise<void> {
  await sendOwnerAlert({
    message: `Stripe webhook signature verification failed ${count} times in the last ${windowMinutes} minutes. Possible attack.`,
    severity: 'critical',
    metadata: { count: String(count), windowMinutes: String(windowMinutes) },
  });
}

export async function alertRedisUnavailable(durationSeconds: number): Promise<void> {
  await sendOwnerAlert({
    message: `Redis was unavailable for ${durationSeconds} seconds. Queue processing may be affected.`,
    severity: durationSeconds >= 60 ? 'critical' : 'warning',
    metadata: { durationSeconds: String(durationSeconds) },
  });
}

export async function alertWorkerHeartbeatStale(heartbeatAgeSeconds: number): Promise<void> {
  await sendOwnerAlert({
    message: `Worker heartbeat is stale (${heartbeatAgeSeconds}s old). Worker may have crashed.`,
    severity: heartbeatAgeSeconds >= 120 ? 'critical' : 'warning',
    metadata: { heartbeatAgeSeconds: String(heartbeatAgeSeconds) },
  });
}