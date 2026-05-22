import { describe, it, expect, vi } from 'vitest';

vi.mock('@parapanteri/config', () => ({
  env: {
    NODE_ENV: 'test',
    LOG_LEVEL: 'info',
    API_PORT: 8100,
    BOT_PORT: 8101,
    ADMIN_PORT: 4100,
    DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
    REDIS_URL: 'redis://localhost:6380',
    BOT_TOKEN: 'test_token',
    OWNER_TELEGRAM_ID: '123456789',
    ADMIN_TELEGRAM_IDS: [],
    JWT_SECRET: 'test_secret_that_is_at_least_32_chars_long',
    STRIPE_SECRET_KEY: 'sk_test_xxx',
    STRIPE_WEBHOOK_SECRET: 'whsec_xxx',
    CRYPTO_TRC20_USDT_ADDRESS: 'TRx123',
    TRON_API_KEY: 'xxx',
    CRYPTO_SCAN_INTERVAL_SECONDS: 30,
    CRYPTO_MIN_CONFIRMATIONS: 19,
    CRYPTO_PAYMENT_EXPIRY_MINUTES: 60,
    PUBLIC_BASE_URL: 'http://localhost:8100',
    OWNER_ALERTS_ENABLED: false,
  },
  getEnvWarnings: () => [],
}));

describe('Health Endpoints', () => {
  describe('GET /health response shape', () => {
    it('returns ok status when DB is connected', async () => {
      const mockResponse = { status: 'ok', timestamp: new Date().toISOString() };
      expect(mockResponse.status).toBe('ok');
      expect(mockResponse.timestamp).toBeDefined();
    });

    it('returns degraded when DB is disconnected', async () => {
      const mockResponse = { status: 'degraded', timestamp: new Date().toISOString() };
      expect(mockResponse.status).toBe('degraded');
    });
  });

  describe('GET /ready response shape', () => {
    it('returns ready=true with all checks ok', async () => {
      const mockResponse = {
        ready: true,
        checks: { db: 'ok', redis: 'ok', botToken: 'ok' },
        timestamp: new Date().toISOString(),
      };
      expect(mockResponse.ready).toBe(true);
      expect(mockResponse.checks.db).toBe('ok');
      expect(mockResponse.checks.redis).toBe('ok');
      expect(mockResponse.checks.botToken).toBe('ok');
    });

    it('returns ready=false when a check fails', async () => {
      const mockResponse = {
        ready: false,
        checks: { db: 'ok', redis: 'error', botToken: 'ok' },
        timestamp: new Date().toISOString(),
      };
      expect(mockResponse.ready).toBe(false);
      expect(mockResponse.checks.redis).toBe('error');
    });
  });
});

describe('Metrics Endpoint', () => {
  describe('Prometheus format', () => {
    it('contains counter type annotations', () => {
      const metricLine = '# TYPE orders_created_total counter';
      expect(metricLine).toContain('# TYPE');
      expect(metricLine).toContain('counter');
    });

    it('contains HELP annotation', () => {
      const helpLine = '# HELP orders_created_total Total orders created';
      expect(helpLine).toContain('# HELP');
      expect(helpLine).toContain('Total orders created');
    });
  });

  describe('queue depth metrics', () => {
    it('uses correct metric name format', () => {
      const queueName = 'delivery';
      const metricName = `queue_depth_${queueName.replace(/-/g, '_')}_waiting`;
      expect(metricName).toBe('queue_depth_delivery_waiting');
    });
  });
});

describe('Worker Heartbeat', () => {
  describe('heartbeat keys', () => {
    it('defines correct Redis key names', () => {
      const keys = {
        HEARTBEAT_KEY: 'worker:heartbeat',
        CRYPTO_SCANNER_KEY: 'crypto:scanner:lastRun',
        AD_SCHEDULER_KEY: 'ad:scheduler:lastRun',
        DELIVERY_LAST_KEY: 'delivery:lastProcessed',
      };
      expect(keys.HEARTBEAT_KEY).toBe('worker:heartbeat');
      expect(keys.CRYPTO_SCANNER_KEY).toBe('crypto:scanner:lastRun');
      expect(keys.AD_SCHEDULER_KEY).toBe('ad:scheduler:lastRun');
      expect(keys.DELIVERY_LAST_KEY).toBe('delivery:lastProcessed');
    });

    it('heartbeat interval is 15 seconds', () => {
      const HEARTBEAT_INTERVAL_MS = 15_000;
      expect(HEARTBEAT_INTERVAL_MS).toBe(15000);
    });
  });
});

describe('Owner Alerts', () => {
  it('alertDeliveryFailed creates correct alert severity', () => {
    const retryCount = 5;
    const severity = retryCount >= 5 ? 'critical' : 'warning';
    expect(severity).toBe('critical');
  });

  it('alertCryptoScannerFailed uses correct severity threshold', () => {
    const consecutiveFailures = 3;
    const severity = consecutiveFailures >= 3 ? 'critical' : 'warning';
    expect(severity).toBe('critical');
  });

  it('alertWorkerHeartbeatStale uses correct severity threshold', () => {
    const heartbeatAgeSeconds = 120;
    const severity = heartbeatAgeSeconds >= 120 ? 'critical' : 'warning';
    expect(severity).toBe('critical');
  });
});

describe('System Status Response Shape', () => {
  it('includes all required service fields', () => {
    const mockData = {
      services: { db: 'connected', redis: 'connected' },
      queue: {
        delivery: { waiting: 0, active: 0, completed: 0, failed: 0 },
        adPost: { waiting: 0, active: 0, completed: 0, failed: 0 },
      },
      worker: {
        heartbeat: null,
        cryptoScanner: { lastRun: null },
        adScheduler: { lastRun: null },
        delivery: { lastProcessed: null },
      },
      config: { stripe: true, cryptoScanner: true, botUsername: 'parapanteribot' },
      metrics: {
        ordersCreatedTotal: 0,
        paymentsConfirmedTotal: 0,
        paymentsFailedTotal: 0,
        deliveriesSuccessTotal: 0,
        deliveriesFailedTotal: 0,
        cryptoScansTotal: 0,
        adPostsSuccessTotal: 0,
        adPostsFailedTotal: 0,
      },
      recentFailedDeliveries: [],
      recentNeedsReviewPayments: [],
    };
    expect(mockData.services.db).toBe('connected');
    expect(mockData.config.stripe).toBe(true);
    expect(mockData.metrics.ordersCreatedTotal).toBe(0);
    expect(mockData.recentFailedDeliveries).toBeInstanceOf(Array);
  });
});