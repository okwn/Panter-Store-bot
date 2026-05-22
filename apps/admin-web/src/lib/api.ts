const API_BASE = '/api';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: string;
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options?: RequestOptions): Promise<T> {
  const token = localStorage.getItem('admin_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options?.headers,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method: options?.method || 'GET',
    headers,
    body: options?.body,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new ApiError(data.error?.code || 'UNKNOWN', data.error?.message || 'Bir hata oluştu', res.status);
  }

  return data as T;
}

// Auth
export const auth = {
  loginWithToken: (token: string) =>
    request<{ success: boolean; token: string; admin: { id: string; role: string; displayName: string } }>('/admin/auth/token', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  requestCode: (telegramUserId: string) =>
    request<{ success: boolean; message: string; expiresAt: string }>('/admin/auth/login-code', {
      method: 'POST',
      body: JSON.stringify({ telegramUserId }),
    }),
  verifyCode: (telegramUserId: string, code: string) =>
    request<{ success: boolean; token: string; admin: { id: string; role: string; displayName: string } }>('/admin/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ telegramUserId, code }),
    }),
};

// Dashboard
export const dashboard = {
  get: () => request<{
    data: {
      products: { total: number; active: number };
      orders: { pending: number; paid: number; delivered: number };
      revenue: { today: number; last30Days: number };
      customers: number;
      lowStockProducts: Array<{ id: string; title: string; availableStock: number }>;
      recentOrders: Array<{ id: string; publicOrderNo: string; productTitle: string | null; status: string; totalAmount: number; createdAt: string; customerName: string | null }>;
      activeCampaigns: number;
    };
  }>('/admin/dashboard'),
};

// Products
export const products = {
  list: (params?: { status?: string; deliveryType?: string; isFeatured?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.deliveryType) qs.set('deliveryType', params.deliveryType);
    if (params?.isFeatured) qs.set('isFeatured', params.isFeatured);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.perPage) qs.set('perPage', String(params.perPage));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[]; meta: { total: number; page: number; perPage: number } }>(`/admin/products${query}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/admin/products/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/admin/products', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: unknown) => request<{ data: unknown }>(`/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  activate: (id: string) => request<{ data: unknown }>(`/admin/products/${id}/activate`, { method: 'POST' }),
  pause: (id: string) => request<{ data: unknown }>(`/admin/products/${id}/pause`, { method: 'POST' }),
  archive: (id: string) => request<{ data: unknown }>(`/admin/products/${id}/archive`, { method: 'POST' }),
  setImage: (id: string, imageFileId: string) => request<{ data: unknown }>(`/admin/products/${id}/image`, { method: 'POST', body: JSON.stringify({ imageFileId }) }),
};

// Stock
export const stock = {
  list: (productId: string, params?: { status?: string; search?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.perPage) qs.set('perPage', String(params.perPage));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[]; meta: { total: number }; counts: { available: number; reserved: number; delivered: number } }>(`/admin/products/${productId}/stock${query}`);
  },
  add: (productId: string, items: Array<{ content: string }>) =>
    request<{ data: unknown[]; meta: { added: number; skipped: number } }>(`/admin/products/${productId}/stock`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  updateItem: (itemId: string, status: string) =>
    request<{ data: unknown }>(`/admin/stock/${itemId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  exportCsv: (productId: string) => `${API_BASE}/admin/stock/export/${productId}`,
};

// Orders
export const orders = {
  list: (params?: { status?: string; paymentMethod?: string; dateFrom?: string; dateTo?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
    if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params?.dateTo) qs.set('dateTo', params.dateTo);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.perPage) qs.set('perPage', String(params.perPage));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[]; meta: { total: number; page: number; perPage: number } }>(`/admin/orders${query}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/admin/orders/${id}`),
  markPaid: (id: string) => request<{ data: unknown }>(`/admin/orders/${id}/mark-paid`, { method: 'POST' }),
  retryDelivery: (id: string) => request<{ data: unknown }>(`/admin/orders/${id}/retry-delivery`, { method: 'POST' }),
};

// Customers
export const customers = {
  list: (params?: { search?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.perPage) qs.set('perPage', String(params.perPage));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[]; meta: { total: number; page: number; perPage: number } }>(`/admin/customers${query}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/admin/customers/${id}`),
};

// Groups
export const groups = {
  list: () => request<{ data: unknown[] }>('/admin/groups'),
  update: (id: string, data: { isActive?: boolean; title?: string }) =>
    request<{ data: unknown }>(`/admin/groups/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

// Campaigns
export const campaigns = {
  list: (params?: { groupId?: string; isActive?: string }) => {
    const qs = new URLSearchParams();
    if (params?.groupId) qs.set('groupId', params.groupId);
    if (params?.isActive) qs.set('isActive', params.isActive);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[] }>(`/admin/ad-campaigns${query}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/admin/ad-campaigns/${id}`),
  create: (data: unknown) => request<{ data: unknown }>('/admin/ad-campaigns', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: unknown) => request<{ data: unknown }>(`/admin/ad-campaigns/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  pause: (id: string) => request<{ data: unknown }>(`/admin/ad-campaigns/${id}/pause`, { method: 'POST' }),
  resume: (id: string) => request<{ data: unknown }>(`/admin/ad-campaigns/${id}/resume`, { method: 'POST' }),
  delete: (id: string) => request<void>(`/admin/ad-campaigns/${id}`, { method: 'DELETE' }),
  toggle: (id: string) => request<{ data: unknown }>(`/admin/ads/campaigns/${id}/toggle`, { method: 'POST' }),
  test: (id: string) => request<{ data: unknown }>(`/admin/ads/campaigns/${id}/test`, { method: 'POST' }),
  preview: (data: unknown) => request<{ data: unknown }>('/admin/ads/preview', { method: 'POST', body: JSON.stringify(data) }),
};

// Ad logs
export const ads = {
  logs: (params?: { campaignId?: string; groupId?: string; status?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params?.campaignId) qs.set('campaignId', params.campaignId);
    if (params?.groupId) qs.set('groupId', params.groupId);
    if (params?.status) qs.set('status', params.status);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.perPage) qs.set('perPage', String(params.perPage));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[]; meta: { total: number; page: number; perPage: number } }>(`/admin/ads/logs${query}`);
  },
};

// Settings
export const settings = {
  get: () => request<{ data: unknown }>('/admin/settings'),
  update: (data: unknown) => request<{ data: unknown }>('/admin/settings', { method: 'PUT', body: JSON.stringify(data) }),
};

// Incident management
export const incidents = {
  list: (params?: { status?: string; type?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.type) qs.set('type', params.type);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.perPage) qs.set('perPage', String(params.perPage));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[]; meta: { total: number; page: number; perPage: number } }>(`/admin/incidents${query}`);
  },
  get: (id: string) => request<{ data: unknown }>(`/admin/incidents/${id}`),
  create: (data: { type: string; severity: string; orderId?: string; paymentId?: string; customerId?: string; notes?: string }) =>
    request<{ data: { id: string; type: string; severity: string; status: string } }>('/admin/incidents', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: { status?: string; notes?: string }) =>
    request<{ data: { id: string; status: string; resolvedAt: string | null } }>(`/admin/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

// Admin management
export const admins = {
  list: () => request<{ data: unknown[] }>('/admin/admins'),
  get: (id: string) => request<{ data: unknown }>(`/admin/admins/${id}`),
  create: (data: { telegramUserId: string; username?: string; displayName: string; role: string }) =>
    request<{ data: { id: string; telegramUserId: string; role: string } }>('/admin/admins', { method: 'POST', body: JSON.stringify(data) }),
  updateRole: (id: string, role: string) =>
    request<{ data: { id: string; role: string } }>(`/admin/admins/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  deactivate: (id: string) => request<void>(`/admin/admins/${id}`, { method: 'DELETE' }),
};

// Audit logs
export const auditLogs = {
  list: (params?: { entityType?: string; entityId?: string; page?: number; perPage?: number }) => {
    const qs = new URLSearchParams();
    if (params?.entityType) qs.set('entityType', params.entityType);
    if (params?.entityId) qs.set('entityId', params.entityId);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.perPage) qs.set('perPage', String(params.perPage));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: unknown[]; meta: { total: number; page: number; perPage: number } }>(`/admin/audit-logs${query}`);
  },
};

// Payments review
export const paymentsReview = {
  list: () => request<{ data: unknown[] }>('/admin/payments/needs-review'),
  approve: (id: string, reason: string) =>
    request<{ data: { success: boolean } }>(`/admin/payments/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  reject: (id: string, reason: string) =>
    request<{ data: { success: boolean } }>(`/admin/payments/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  transactions: (limit?: number) => {
    const qs = limit ? `?limit=${limit}` : '';
    return request<{ data: unknown[] }>(`/admin/payments/transactions${qs}`);
  },
};

// Types helper
export type ApiResponse<T> = { data: T; meta?: { total?: number; page?: number; perPage?: number } };

// System status
export const system = {
  getStatus: () => request<{
    data: {
      timestamp: string;
      services: { db: string; redis: string };
      queue: {
        delivery: { waiting: number; active: number; completed: number; failed: number };
        adPost: { waiting: number; active: number; completed: number; failed: number };
      };
      worker: {
        heartbeat: string | null;
        cryptoScanner: { lastRun: string | null };
        adScheduler: { lastRun: string | null };
        delivery: { lastProcessed: string | null };
      };
      config: { stripe: boolean; cryptoScanner: boolean; botUsername: string | null };
      metrics: {
        ordersCreatedTotal: number;
        paymentsConfirmedTotal: number;
        paymentsFailedTotal: number;
        deliveriesSuccessTotal: number;
        deliveriesFailedTotal: number;
        cryptoScansTotal: number;
        adPostsSuccessTotal: number;
        adPostsFailedTotal: number;
      };
      recentFailedDeliveries: Array<{ orderId: string; publicOrderNo: string; status: string; message: string; retryCount: number; createdAt: string }>;
      recentNeedsReviewPayments: Array<{ paymentId: string; orderId: string; publicOrderNo: string; expectedAmount: string; transactionHash: string | null; updatedAt: string }>;
    };
  }>('/admin/system/status'),
};