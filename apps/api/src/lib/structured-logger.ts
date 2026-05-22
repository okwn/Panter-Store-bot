// Structured logging context - masks sensitive fields

export interface LogContext {
  requestId?: string;
  orderId?: string;
  publicOrderNo?: string;
  paymentId?: string;
  provider?: string;
  txHash?: string;
  campaignId?: string;
  adminId?: string;
  customerTelegramId?: string;
  [key: string]: string | number | boolean | undefined;
}

function maskTelegramId(id: string): string {
  if (!id || id.length < 6) return '****';
  return `${id.slice(0, 3)}***${id.slice(-3)}`;
}

function maskTxHash(hash: string): string {
  if (!hash || hash.length < 10) return '****';
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
}

export interface StructuredLogEntry {
  timestamp: string;
  level: string;
  message: string;
  context: Record<string, string | number | boolean>;
}

export function formatLog(
  level: string,
  message: string,
  ctx: LogContext = {}
): StructuredLogEntry {
  const sanitized: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(ctx)) {
    if (value === undefined) continue;
    if (key === 'customerTelegramId' && typeof value === 'string') {
      sanitized[key] = maskTelegramId(value);
    } else if (key === 'txHash' && typeof value === 'string') {
      sanitized[key] = maskTxHash(value);
    } else if (key === 'customerPassword' || key === 'password' || key === 'secret' || key === 'token') {
      sanitized[key] = '****';
    } else {
      sanitized[key] = value;
    }
  }

  return {
    timestamp: new Date().toISOString(),
    level,
    message,
    context: sanitized,
  };
}

// Fastify logger-compatible serialization for requestId tracking
export function createRequestContext(requestId: string): LogContext {
  return { requestId };
}