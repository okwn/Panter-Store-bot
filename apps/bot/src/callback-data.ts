// ===== Callback Data Format =====
// Format: action:id or action:sub:id
// Keep action prefixes short (2-5 chars)
// Use numeric IDs where possible to minimize callback size

export const CB_ACTIONS = {
  // Products
  P_LIST: 'p:list',       // product list
  P_DETAIL: 'p',          // product detail (p:productId)
  P_BUY: 'buy',           // buy product (buy:productId)

  // Payment
  PAY_SEL: 'pay:sel',     // payment select (pay:sel:orderId)
  PAY_STRIPE: 'pay:s',    // pay with stripe (pay:s:orderId)
  PAY_CRYPTO: 'pay:c',    // pay with crypto (pay:c:orderId)
  PAY_CHK: 'pay:chk',     // check payment status (pay:chk:orderId)

  // Orders
  O_LIST: 'o:list',       // order list
  O_DETAIL: 'o',          // order detail (o:orderId)

  // Navigation
  HOME: 'home',           // go to home/menu
  BACK: 'back',           // go back
  CANCEL: 'cancel',       // cancel operation

  // Featured
  FEATURED: 'featured',   // featured products

  // Support
  SUPPORT: 'support',    // support contact
} as const;

export type CbAction = typeof CB_ACTIONS[keyof typeof CB_ACTIONS];

// Build callback data string
export function cb(action: string, id?: string): string {
  return id ? `${action}:${id}` : action;
}

// Parse callback data into action and id(s)
export interface ParsedCallback {
  action: string;
  ids: string[];
}

export function parseCallback(data: string): ParsedCallback | null {
  if (!data) return null;

  const parts = data.split(':');
  if (parts.length === 0) return null;

  const action = parts[0]!;
  const ids = parts.slice(1);

  return { action, ids };
}

// Match callback against a pattern
export function matchCallback(data: string, pattern: string | RegExp): boolean {
  if (typeof pattern === 'string') {
    return data === pattern || data.startsWith(`${pattern}:`);
  }
  return pattern.test(data);
}

// Format order for display
export function formatOrderNo(publicOrderNo: string): string {
  return `#${publicOrderNo}`;
}

// Get callback action from full callback data
export function getAction(data: string): string {
  return parseCallback(data)?.action ?? '';
}

// Get first ID from callback data
export function getId(data: string): string | undefined {
  return parseCallback(data)?.ids[0];
}

// Get second ID (for nested callbacks like pay:sel:orderId:method)
export function getId2(data: string): string | undefined {
  return parseCallback(data)?.ids[1];
}