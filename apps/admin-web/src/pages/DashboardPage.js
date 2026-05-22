import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboard } from '../lib/api';
const statusBadge = (status) => {
    const map = {
        CREATED: 'info',
        PENDING_PAYMENT: 'warning',
        PAID: 'accent',
        DELIVERED: 'success',
        FAILED: 'danger',
        EXPIRED: 'muted',
        CANCELLED: 'muted',
    };
    const cls = map[status] || 'muted';
    const labels = {
        CREATED: 'Oluşturuldu',
        PENDING_PAYMENT: 'Ödeme Bekliyor',
        PAID: 'Ödendi',
        DELIVERED: 'Teslim Edildi',
        FAILED: 'Başarısız',
        EXPIRED: 'Süresi Doldu',
        CANCELLED: 'İptal Edildi',
    };
    return _jsx("span", { className: `badge ${cls}`, children: labels[status] || status });
};
export function DashboardPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    useEffect(() => {
        dashboard.get().then((res) => setData(res.data)).catch((e) => setError(e.message)).finally(() => setLoading(false));
    }, []);
    if (loading)
        return _jsx("div", { className: "loading-page", children: _jsx("div", { className: "loading-spinner" }) });
    if (error)
        return _jsx("div", { className: "empty-state", children: _jsxs("p", { children: ["Hata: ", error] }) });
    if (!data)
        return null;
    const fmt = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsx("h1", { className: "page-title", children: "Dashboard" }), _jsx("p", { className: "page-subtitle", children: "Ma\u011Faza performans\u0131na genel bak\u0131\u015F" })] }), _jsxs("div", { className: "stats-grid", children: [_jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Toplam \u00DCr\u00FCn" }), _jsx("div", { className: "stat-value", children: data.products.total }), _jsxs("div", { className: "stat-change", children: [data.products.active, " aktif"] })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Bekleyen Sipari\u015Fler" }), _jsx("div", { className: "stat-value warning", children: data.orders.pending })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "\u00D6denen Sipari\u015Fler" }), _jsx("div", { className: "stat-value accent", children: data.orders.paid })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Teslim Edilen" }), _jsx("div", { className: "stat-value success", children: data.orders.delivered })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Bug\u00FCnk\u00FC Ciro" }), _jsx("div", { className: "stat-value", children: fmt(data.revenue.today) })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "30 G\u00FCnl\u00FCk Ciro" }), _jsx("div", { className: "stat-value", children: fmt(data.revenue.last30Days) })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "M\u00FC\u015Fteriler" }), _jsx("div", { className: "stat-value", children: data.customers })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Aktif Kampanyalar" }), _jsx("div", { className: "stat-value accent", children: data.activeCampaigns })] })] }), data.pilot?.enabled && (_jsxs("div", { className: "pilot-banner", children: [_jsxs("div", { className: "pilot-banner-header", children: [_jsx("span", { className: "badge warning", children: "P\u0130LOT MODE" }), _jsxs("span", { style: { fontSize: '0.875rem', marginLeft: '8px' }, children: [data.pilot.allowedUsers, " kullan\u0131c\u0131 \u00B7 G\u00FCnl\u00FCk limit: ", data.pilot.maxDailyOrders, " sipari\u015F \u00B7 Maks tutar: $", data.pilot.maxOrderAmount] })] }), _jsxs("div", { className: "pilot-stats", children: [_jsxs("div", { className: "pilot-stat", children: [_jsx("div", { className: "pilot-stat-value", children: data.pilot.ordersToday }), _jsx("div", { className: "pilot-stat-label", children: "Bug\u00FCnk\u00FC Sipari\u015Fler" })] }), _jsxs("div", { className: "pilot-stat", children: [_jsx("div", { className: "pilot-stat-value danger", children: data.pilot.failedToday }), _jsx("div", { className: "pilot-stat-label", children: "Ba\u015Far\u0131s\u0131z Teslimat" })] }), _jsxs("div", { className: "pilot-stat", children: [_jsx("div", { className: "pilot-stat-value warning", children: data.pilot.paymentsReview }), _jsx("div", { className: "pilot-stat-label", children: "\u0130nceleme Bekleyen \u00D6deme" })] }), _jsxs("div", { className: "pilot-stat", children: [_jsx("div", { className: "pilot-stat-value", children: data.pilot.cryptoEnabled ? 'Açık' : 'Kapalı' }), _jsx("div", { className: "pilot-stat-label", children: "Kripto \u00D6deme" })] }), _jsxs("div", { className: "pilot-stat", children: [_jsx("div", { className: "pilot-stat-value", children: data.pilot.adsEnabled ? 'Açık' : 'Kapalı' }), _jsx("div", { className: "pilot-stat-label", children: "Reklamlar" })] })] })] })), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }, children: [_jsxs("div", { className: "card", children: [_jsxs("div", { className: "card-header", children: [_jsx("h3", { className: "card-title", children: "D\u00FC\u015F\u00FCk Stok" }), _jsx(Link, { to: "/products", className: "btn btn-ghost btn-sm", children: "T\u00FCm\u00FC" })] }), data.lowStockProducts.length === 0 ? (_jsx("p", { className: "text-muted", style: { fontSize: '0.875rem' }, children: "Stok seviyesi iyi durumda." })) : (_jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: '8px' }, children: data.lowStockProducts.map((p) => (_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }, children: [_jsx("span", { style: { fontSize: '0.875rem' }, children: p.title }), _jsxs("span", { className: `badge ${p.availableStock === 0 ? 'danger' : 'warning'}`, children: [p.availableStock, " adet"] })] }, p.id))) }))] }), _jsxs("div", { className: "card", children: [_jsxs("div", { className: "card-header", children: [_jsx("h3", { className: "card-title", children: "Son Sipari\u015Fler" }), _jsx(Link, { to: "/orders", className: "btn btn-ghost btn-sm", children: "T\u00FCm\u00FC" })] }), data.recentOrders.length === 0 ? (_jsx("p", { className: "text-muted", style: { fontSize: '0.875rem' }, children: "Hen\u00FCz sipari\u015F yok." })) : (_jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: '8px' }, children: data.recentOrders.slice(0, 5).map((o) => (_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: '0.875rem' }, children: o.publicOrderNo }), _jsxs("div", { style: { fontSize: '0.75rem', color: 'var(--text-muted)' }, children: [o.productTitle || 'Ürün', " \u00B7 ", o.customerName || 'Müşteri'] })] }), _jsxs("div", { style: { textAlign: 'right' }, children: [statusBadge(o.status), _jsx("div", { style: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }, children: fmt(o.totalAmount) })] })] }, o.id))) }))] })] })] }));
}
