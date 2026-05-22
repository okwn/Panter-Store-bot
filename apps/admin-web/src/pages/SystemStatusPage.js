import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { system } from '../lib/api';
function timeAgo(dateStr) {
    if (!dateStr)
        return '—';
    const diff = Date.now() - new Date(dateStr).getTime();
    const secs = Math.floor(diff / 1000);
    if (secs < 60)
        return `${secs}s ago`;
    const mins = Math.floor(secs / 60);
    if (mins < 60)
        return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    return `${hours}h ago`;
}
function ServiceBadge({ label, status }) {
    const color = status === 'connected' || status === 'ok' ? '#22c55e' : status === 'error' || status === 'disconnected' ? '#ef4444' : '#f59e0b';
    return (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [_jsx("span", { style: { color, fontWeight: 600 }, children: label }), _jsx("span", { style: { width: 8, height: 8, borderRadius: '50%', background: color } })] }));
}
export function SystemStatusPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [refreshKey, setRefreshKey] = useState(0);
    useEffect(() => {
        setLoading(true);
        setError(null);
        system.getStatus()
            .then((res) => { setData(res.data); setLoading(false); })
            .catch((err) => { setError(err.message); setLoading(false); });
    }, [refreshKey]);
    if (loading)
        return _jsx("div", { className: "page-loading", children: _jsx("div", { className: "loading-spinner" }) });
    if (error)
        return _jsxs("div", { className: "page-error", children: ["Y\u00FCklenemedi: ", error] });
    if (!data)
        return null;
    const statusTime = new Date(data.timestamp).toLocaleString('tr-TR');
    return (_jsxs("div", { className: "page", children: [_jsxs("div", { className: "page-header", children: [_jsxs("div", { children: [_jsx("h1", { children: "System Status" }), _jsxs("p", { style: { color: '#6b7280', fontSize: 14 }, children: ["Son g\u00FCncelleme: ", statusTime] })] }), _jsx("button", { className: "btn btn-secondary", onClick: () => setRefreshKey((k) => k + 1), children: "Yenile" })] }), _jsxs("div", { className: "card", children: [_jsx("h3", { style: { marginBottom: 16 }, children: "Servisler" }), _jsxs("div", { style: { display: 'flex', gap: 32 }, children: [_jsx(ServiceBadge, { label: `DB: ${data.services.db}`, status: data.services.db }), _jsx(ServiceBadge, { label: `Redis: ${data.services.redis}`, status: data.services.redis }), _jsx(ServiceBadge, { label: `Stripe: ${data.config.stripe ? '✓' : '✗'}`, status: data.config.stripe ? 'ok' : 'error' }), _jsx(ServiceBadge, { label: `Crypto: ${data.config.cryptoScanner ? '✓' : '✗'}`, status: data.config.cryptoScanner ? 'ok' : 'error' }), _jsxs("span", { style: { color: '#6b7280' }, children: ["Bot: ", data.config.botUsername || '—'] })] })] }), _jsxs("div", { className: "card", children: [_jsx("h3", { style: { marginBottom: 16 }, children: "Worker Heartbeat" }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }, children: [_jsxs("div", { children: [_jsx("div", { style: { color: '#6b7280', fontSize: 12, marginBottom: 4 }, children: "Son Heartbeat" }), _jsx("div", { style: { fontWeight: 600 }, children: timeAgo(data.worker.heartbeat) })] }), _jsxs("div", { children: [_jsx("div", { style: { color: '#6b7280', fontSize: 12, marginBottom: 4 }, children: "Son Crypto Tarama" }), _jsx("div", { style: { fontWeight: 600 }, children: timeAgo(data.worker.cryptoScanner.lastRun) })] }), _jsxs("div", { children: [_jsx("div", { style: { color: '#6b7280', fontSize: 12, marginBottom: 4 }, children: "Son Ad Scheduler" }), _jsx("div", { style: { fontWeight: 600 }, children: timeAgo(data.worker.adScheduler.lastRun) })] }), _jsxs("div", { children: [_jsx("div", { style: { color: '#6b7280', fontSize: 12, marginBottom: 4 }, children: "Son Teslimat" }), _jsx("div", { style: { fontWeight: 600 }, children: timeAgo(data.worker.delivery.lastProcessed) })] })] })] }), _jsxs("div", { className: "card", children: [_jsx("h3", { style: { marginBottom: 16 }, children: "Kuyruklar" }), _jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }, children: [
                            { name: 'Delivery', q: data.queue.delivery },
                            { name: 'Ad Post', q: data.queue.adPost },
                        ].map(({ name, q }) => (_jsxs("div", { style: { padding: 12, background: '#f9fafb', borderRadius: 8 }, children: [_jsx("div", { style: { fontWeight: 600, marginBottom: 8 }, children: name }), _jsxs("div", { style: { display: 'flex', gap: 12, fontSize: 13 }, children: [_jsxs("span", { style: { color: '#f59e0b' }, children: ["Bekleyen: ", q.waiting] }), _jsxs("span", { style: { color: '#3b82f6' }, children: ["Aktif: ", q.active] }), _jsxs("span", { style: { color: '#ef4444' }, children: ["Ba\u015Far\u0131s\u0131z: ", q.failed] })] })] }, name))) })] }), _jsxs("div", { className: "card", children: [_jsx("h3", { style: { marginBottom: 16 }, children: "Metrikler" }), _jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }, children: [
                            { label: 'Siparişler', value: data.metrics.ordersCreatedTotal },
                            { label: 'Ödemeler (Başarılı)', value: data.metrics.paymentsConfirmedTotal, color: '#22c55e' },
                            { label: 'Ödemeler (Başarısız)', value: data.metrics.paymentsFailedTotal, color: '#ef4444' },
                            { label: 'Teslimat (Başarılı)', value: data.metrics.deliveriesSuccessTotal, color: '#22c55e' },
                            { label: 'Teslimat (Başarısız)', value: data.metrics.deliveriesFailedTotal, color: '#ef4444' },
                            { label: 'Kripto Tarama', value: data.metrics.cryptoScansTotal },
                            { label: 'Reklam (Başarılı)', value: data.metrics.adPostsSuccessTotal, color: '#22c55e' },
                            { label: 'Reklam (Başarısız)', value: data.metrics.adPostsFailedTotal, color: '#ef4444' },
                        ].map(({ label, value, color }) => (_jsxs("div", { style: { padding: 12, background: '#f9fafb', borderRadius: 8, textAlign: 'center' }, children: [_jsx("div", { style: { fontSize: 24, fontWeight: 700, color: color || '#1f2937' }, children: value.toLocaleString('tr-TR') }), _jsx("div", { style: { fontSize: 12, color: '#6b7280', marginTop: 4 }, children: label })] }, label))) })] }), data.recentFailedDeliveries.length > 0 && (_jsxs("div", { className: "card", children: [_jsx("h3", { style: { marginBottom: 16, color: '#ef4444' }, children: "Son Ba\u015Far\u0131s\u0131z Teslimatlar" }), _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Sipari\u015F No" }), _jsx("th", { children: "Durum" }), _jsx("th", { children: "Hata" }), _jsx("th", { children: "Deneme" }), _jsx("th", { children: "Tarih" })] }) }), _jsx("tbody", { children: data.recentFailedDeliveries.map((d) => (_jsxs("tr", { children: [_jsx("td", { style: { fontFamily: 'monospace' }, children: d.publicOrderNo }), _jsx("td", { children: _jsx("span", { className: "badge badge-error", children: d.status }) }), _jsx("td", { style: { maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: d.message }), _jsx("td", { children: d.retryCount }), _jsx("td", { children: new Date(d.createdAt).toLocaleString('tr-TR') })] }, d.orderId))) })] })] })), data.recentNeedsReviewPayments.length > 0 && (_jsxs("div", { className: "card", children: [_jsx("h3", { style: { marginBottom: 16, color: '#f59e0b' }, children: "Son \u0130nceleme Bekleyen \u00D6demeler" }), _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Sipari\u015F No" }), _jsx("th", { children: "Beklenen" }), _jsx("th", { children: "TX Hash" }), _jsx("th", { children: "Tarih" })] }) }), _jsx("tbody", { children: data.recentNeedsReviewPayments.map((p) => (_jsxs("tr", { children: [_jsx("td", { style: { fontFamily: 'monospace' }, children: p.publicOrderNo }), _jsxs("td", { children: [p.expectedAmount, " USDT"] }), _jsx("td", { style: { fontFamily: 'monospace', fontSize: 12 }, children: p.transactionHash || '—' }), _jsx("td", { children: new Date(p.updatedAt).toLocaleString('tr-TR') })] }, p.paymentId))) })] })] }))] }));
}
