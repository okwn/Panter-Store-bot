// In-memory metrics store (Reset on restart - for Prometheus format /metrics endpoint)
// For production, these could be persisted to Redis for durability across restarts.

export interface MetricsCounters {
  orders_created_total: number;
  payments_confirmed_total: number;
  payments_failed_total: number;
  deliveries_success_total: number;
  deliveries_failed_total: number;
  crypto_scans_total: number;
  ad_posts_success_total: number;
  ad_posts_failed_total: number;
}

export interface MetricsState {
  counters: MetricsCounters;
  lastDeliveryProcessed: number | null;
  lastCryptoScan: number | null;
  lastAdSchedulerTick: number | null;
}

const state: MetricsState = {
  counters: {
    orders_created_total: 0,
    payments_confirmed_total: 0,
    payments_failed_total: 0,
    deliveries_success_total: 0,
    deliveries_failed_total: 0,
    crypto_scans_total: 0,
    ad_posts_success_total: 0,
    ad_posts_failed_total: 0,
  },
  lastDeliveryProcessed: null,
  lastCryptoScan: null,
  lastAdSchedulerTick: null,
};

export function incrementCounter(name: keyof MetricsCounters, value = 1): void {
  state.counters[name] += value;
}

export function setTimestamp(key: 'lastDeliveryProcessed' | 'lastCryptoScan' | 'lastAdSchedulerTick'): void {
  state[key] = Date.now();
}

export function getMetricsState(): MetricsState {
  return state;
}

export function getPrometheusMetrics(): string {
  const lines: string[] = [
    '# HELP orders_created_total Total orders created',
    '# TYPE orders_created_total counter',
    `orders_created_total ${state.counters.orders_created_total}`,
    '# HELP payments_confirmed_total Total payments confirmed',
    '# TYPE payments_confirmed_total counter',
    `payments_confirmed_total ${state.counters.payments_confirmed_total}`,
    '# HELP payments_failed_total Total payments failed',
    '# TYPE payments_failed_total counter',
    `payments_failed_total ${state.counters.payments_failed_total}`,
    '# HELP deliveries_success_total Total deliveries successful',
    '# TYPE deliveries_success_total counter',
    `deliveries_success_total ${state.counters.deliveries_success_total}`,
    '# HELP deliveries_failed_total Total deliveries failed',
    '# TYPE deliveries_failed_total counter',
    `deliveries_failed_total ${state.counters.deliveries_failed_total}`,
    '# HELP crypto_scans_total Total crypto scans performed',
    '# TYPE crypto_scans_total counter',
    `crypto_scans_total ${state.counters.crypto_scans_total}`,
    '# HELP ad_posts_success_total Total ad posts successful',
    '# TYPE ad_posts_success_total counter',
    `ad_posts_success_total ${state.counters.ad_posts_success_total}`,
    '# HELP ad_posts_failed_total Total ad posts failed',
    '# TYPE ad_posts_failed_total counter',
    `ad_posts_failed_total ${state.counters.ad_posts_failed_total}`,
  ];

  if (state.lastDeliveryProcessed !== null) {
    lines.push(`# HELP last_delivery_processed_timestamp Unix timestamp of last delivery processed`);
    lines.push(`# TYPE last_delivery_processed_timestamp gauge`);
    lines.push(`last_delivery_processed_timestamp ${state.lastDeliveryProcessed / 1000}`);
  }
  if (state.lastCryptoScan !== null) {
    lines.push(`# HELP last_crypto_scan_timestamp Unix timestamp of last crypto scan`);
    lines.push(`# TYPE last_crypto_scan_timestamp gauge`);
    lines.push(`last_crypto_scan_timestamp ${state.lastCryptoScan / 1000}`);
  }
  if (state.lastAdSchedulerTick !== null) {
    lines.push(`# HELP last_ad_scheduler_tick_timestamp Unix timestamp of last ad scheduler tick`);
    lines.push(`# TYPE last_ad_scheduler_tick_timestamp gauge`);
    lines.push(`last_ad_scheduler_tick_timestamp ${state.lastAdSchedulerTick / 1000}`);
  }

  return lines.join('\n') + '\n';
}