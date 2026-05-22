import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { products } from '../lib/api';
const statusBadge = (s) => {
    const map = { DRAFT: 'muted', ACTIVE: 'success', PAUSED: 'warning', ARCHIVED: 'danger' };
    return _jsx("span", { className: `badge ${map[s] || 'muted'}`, children: s });
};
export function ProductsPage() {
    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 20 });
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const navigate = useNavigate();
    const load = (page = 1) => {
        setLoading(true);
        products.list({ status: statusFilter || undefined, page, perPage: 20 }).then((r) => {
            setItems(r.data);
            setMeta({ ...r.meta, page });
        }).catch(console.error).finally(() => setLoading(false));
    };
    useEffect(() => { load(); }, [statusFilter]);
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsxs("div", { children: [_jsx("h1", { className: "page-title", children: "\u00DCr\u00FCnler" }), _jsxs("p", { className: "page-subtitle", children: [meta.total, " \u00FCr\u00FCn"] })] }), _jsx(Link, { to: "/products/new", className: "btn btn-primary", children: "+ Yeni \u00DCr\u00FCn" })] }), _jsx("div", { className: "filters-bar", children: _jsxs("select", { className: "form-select", value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), children: [_jsx("option", { value: "", children: "T\u00FCm Durumlar" }), _jsx("option", { value: "ACTIVE", children: "Aktif" }), _jsx("option", { value: "DRAFT", children: "Taslak" }), _jsx("option", { value: "PAUSED", children: "Duraklat\u0131lm\u0131\u015F" }), _jsx("option", { value: "ARCHIVED", children: "Ar\u015Fivlenmi\u015F" })] }) }), _jsxs("div", { className: "table-container", children: [_jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "\u00DCr\u00FCn" }), _jsx("th", { children: "Fiyat" }), _jsx("th", { children: "Durum" }), _jsx("th", { children: "\u00D6ne \u00C7\u0131kan" }), _jsx("th", { children: "Stok" }), _jsx("th", {})] }) }), _jsx("tbody", { children: loading ? (_jsx("tr", { children: _jsx("td", { colSpan: 6, className: "text-center", children: _jsx("div", { className: "loading-spinner", style: { margin: '0 auto' } }) }) })) : items.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 6, className: "empty-state", children: _jsx("p", { children: "\u00DCr\u00FCn bulunamad\u0131" }) }) })) : items.map((p) => (_jsxs("tr", { children: [_jsx("td", { children: _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: '12px' }, children: [p.imageUrl && _jsx("img", { src: p.imageUrl, alt: "", style: { width: 40, height: 40, borderRadius: 4, objectFit: 'cover' } }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: p.title }), _jsxs("div", { style: { fontSize: '0.75rem', color: 'var(--text-muted)' }, children: [p.shortDescription.slice(0, 50), "..."] })] })] }) }), _jsxs("td", { children: [Number(p.priceAmount).toFixed(2), " ", p.currency] }), _jsx("td", { children: statusBadge(p.status) }), _jsx("td", { children: p.isFeatured ? _jsx("span", { className: "badge accent", children: "\u00D6ne \u00C7\u0131kan" }) : '-' }), _jsx("td", { children: p._count?.stockItems ?? '-' }), _jsx("td", { children: _jsx("button", { className: "btn btn-ghost btn-sm", onClick: () => navigate(`/products/${p.id}`), children: "D\u00FCzenle" }) })] }, p.id))) })] }), _jsxs("div", { className: "pagination", children: [_jsx("button", { className: "page-btn", disabled: meta.page === 1, onClick: () => load(meta.page - 1), children: "\u00D6nceki" }), _jsxs("span", { className: "page-info", children: [meta.page, " / ", Math.ceil(meta.total / meta.perPage) || 1] }), _jsx("button", { className: "page-btn", disabled: meta.page >= Math.ceil(meta.total / meta.perPage), onClick: () => load(meta.page + 1), children: "Sonraki" })] })] })] }));
}
