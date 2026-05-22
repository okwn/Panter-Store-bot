const API_BASE = '/api';
export class ApiError extends Error {
    code;
    status;
    constructor(code, message, status) {
        super(message);
        this.code = code;
        this.status = status;
        this.name = 'ApiError';
    }
}
async function request(path, options) {
    const token = localStorage.getItem('admin_token');
    const headers = {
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
    return data;
}
// Auth
export const auth = {
    loginWithToken: (token) => request('/admin/auth/token', {
        method: 'POST',
        body: JSON.stringify({ token }),
    }),
    requestCode: (telegramUserId) => request('/admin/auth/login-code', {
        method: 'POST',
        body: JSON.stringify({ telegramUserId }),
    }),
    verifyCode: (telegramUserId, code) => request('/admin/auth/verify', {
        method: 'POST',
        body: JSON.stringify({ telegramUserId, code }),
    }),
};
// Dashboard
export const dashboard = {
    get: () => request('/admin/dashboard'),
};
// Products
export const products = {
    list: (params) => {
        const qs = new URLSearchParams();
        if (params?.status)
            qs.set('status', params.status);
        if (params?.deliveryType)
            qs.set('deliveryType', params.deliveryType);
        if (params?.isFeatured)
            qs.set('isFeatured', params.isFeatured);
        if (params?.page)
            qs.set('page', String(params.page));
        if (params?.perPage)
            qs.set('perPage', String(params.perPage));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/products${query}`);
    },
    get: (id) => request(`/admin/products/${id}`),
    create: (data) => request('/admin/products', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    activate: (id) => request(`/admin/products/${id}/activate`, { method: 'POST' }),
    pause: (id) => request(`/admin/products/${id}/pause`, { method: 'POST' }),
    archive: (id) => request(`/admin/products/${id}/archive`, { method: 'POST' }),
    setImage: (id, imageFileId) => request(`/admin/products/${id}/image`, { method: 'POST', body: JSON.stringify({ imageFileId }) }),
};
// Stock
export const stock = {
    list: (productId, params) => {
        const qs = new URLSearchParams();
        if (params?.status)
            qs.set('status', params.status);
        if (params?.search)
            qs.set('search', params.search);
        if (params?.page)
            qs.set('page', String(params.page));
        if (params?.perPage)
            qs.set('perPage', String(params.perPage));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/products/${productId}/stock${query}`);
    },
    add: (productId, items) => request(`/admin/products/${productId}/stock`, {
        method: 'POST',
        body: JSON.stringify({ items }),
    }),
    updateItem: (itemId, status) => request(`/admin/stock/${itemId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    exportCsv: (productId) => `${API_BASE}/admin/stock/export/${productId}`,
};
// Orders
export const orders = {
    list: (params) => {
        const qs = new URLSearchParams();
        if (params?.status)
            qs.set('status', params.status);
        if (params?.paymentMethod)
            qs.set('paymentMethod', params.paymentMethod);
        if (params?.dateFrom)
            qs.set('dateFrom', params.dateFrom);
        if (params?.dateTo)
            qs.set('dateTo', params.dateTo);
        if (params?.page)
            qs.set('page', String(params.page));
        if (params?.perPage)
            qs.set('perPage', String(params.perPage));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/orders${query}`);
    },
    get: (id) => request(`/admin/orders/${id}`),
    markPaid: (id) => request(`/admin/orders/${id}/mark-paid`, { method: 'POST' }),
    retryDelivery: (id) => request(`/admin/orders/${id}/retry-delivery`, { method: 'POST' }),
};
// Customers
export const customers = {
    list: (params) => {
        const qs = new URLSearchParams();
        if (params?.search)
            qs.set('search', params.search);
        if (params?.page)
            qs.set('page', String(params.page));
        if (params?.perPage)
            qs.set('perPage', String(params.perPage));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/customers${query}`);
    },
    get: (id) => request(`/admin/customers/${id}`),
};
// Groups
export const groups = {
    list: () => request('/admin/groups'),
    update: (id, data) => request(`/admin/groups/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};
// Campaigns
export const campaigns = {
    list: (params) => {
        const qs = new URLSearchParams();
        if (params?.groupId)
            qs.set('groupId', params.groupId);
        if (params?.isActive)
            qs.set('isActive', params.isActive);
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/ad-campaigns${query}`);
    },
    get: (id) => request(`/admin/ad-campaigns/${id}`),
    create: (data) => request('/admin/ad-campaigns', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/admin/ad-campaigns/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    pause: (id) => request(`/admin/ad-campaigns/${id}/pause`, { method: 'POST' }),
    resume: (id) => request(`/admin/ad-campaigns/${id}/resume`, { method: 'POST' }),
    delete: (id) => request(`/admin/ad-campaigns/${id}`, { method: 'DELETE' }),
    toggle: (id) => request(`/admin/ads/campaigns/${id}/toggle`, { method: 'POST' }),
    test: (id) => request(`/admin/ads/campaigns/${id}/test`, { method: 'POST' }),
    preview: (data) => request('/admin/ads/preview', { method: 'POST', body: JSON.stringify(data) }),
};
// Ad logs
export const ads = {
    logs: (params) => {
        const qs = new URLSearchParams();
        if (params?.campaignId)
            qs.set('campaignId', params.campaignId);
        if (params?.groupId)
            qs.set('groupId', params.groupId);
        if (params?.status)
            qs.set('status', params.status);
        if (params?.page)
            qs.set('page', String(params.page));
        if (params?.perPage)
            qs.set('perPage', String(params.perPage));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/ads/logs${query}`);
    },
};
// Settings
export const settings = {
    get: () => request('/admin/settings'),
    update: (data) => request('/admin/settings', { method: 'PUT', body: JSON.stringify(data) }),
};
// Incident management
export const incidents = {
    list: (params) => {
        const qs = new URLSearchParams();
        if (params?.status)
            qs.set('status', params.status);
        if (params?.type)
            qs.set('type', params.type);
        if (params?.page)
            qs.set('page', String(params.page));
        if (params?.perPage)
            qs.set('perPage', String(params.perPage));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/incidents${query}`);
    },
    get: (id) => request(`/admin/incidents/${id}`),
    create: (data) => request('/admin/incidents', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/admin/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};
// Admin management
export const admins = {
    list: () => request('/admin/admins'),
    get: (id) => request(`/admin/admins/${id}`),
    create: (data) => request('/admin/admins', { method: 'POST', body: JSON.stringify(data) }),
    updateRole: (id, role) => request(`/admin/admins/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
    deactivate: (id) => request(`/admin/admins/${id}`, { method: 'DELETE' }),
};
// Audit logs
export const auditLogs = {
    list: (params) => {
        const qs = new URLSearchParams();
        if (params?.entityType)
            qs.set('entityType', params.entityType);
        if (params?.entityId)
            qs.set('entityId', params.entityId);
        if (params?.page)
            qs.set('page', String(params.page));
        if (params?.perPage)
            qs.set('perPage', String(params.perPage));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return request(`/admin/audit-logs${query}`);
    },
};
// Payments review
export const paymentsReview = {
    list: () => request('/admin/payments/needs-review'),
    approve: (id, reason) => request(`/admin/payments/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
    }),
    reject: (id, reason) => request(`/admin/payments/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
    }),
    transactions: (limit) => {
        const qs = limit ? `?limit=${limit}` : '';
        return request(`/admin/payments/transactions${qs}`);
    },
};
// System status
export const system = {
    getStatus: () => request('/admin/system/status'),
};
