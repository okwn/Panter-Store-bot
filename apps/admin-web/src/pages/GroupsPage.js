import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { groups as groupsApi } from '../lib/api';
export function GroupsPage() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const load = () => groupsApi.list().then((r) => setItems(r.data)).catch((e) => {
        console.error(e);
        setError(e.message || 'Gruplar yüklenemedi');
    }).finally(() => setLoading(false));
    useEffect(() => { load(); }, []);
    const toggle = async (id, isActive) => {
        await groupsApi.update(id, { isActive: !isActive });
        load();
    };
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsx("h1", { className: "page-title", children: "Gruplar" }), _jsxs("p", { className: "page-subtitle", children: [items.length, " grup"] })] }), error && _jsx("div", { className: "empty-state", style: { padding: '20px' }, children: _jsxs("p", { style: { color: 'var(--danger)' }, children: ["Hata: ", error] }) }), _jsx("div", { className: "table-container", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Grup" }), _jsx("th", { children: "Kullan\u0131c\u0131 Ad\u0131" }), _jsx("th", { children: "Durum" }), _jsx("th", { children: "Kampanyalar" }), _jsx("th", { children: "Eklenme" }), _jsx("th", {})] }) }), _jsx("tbody", { children: loading ? _jsx("tr", { children: _jsx("td", { colSpan: 6, className: "text-center", children: _jsx("div", { className: "loading-spinner", style: { margin: '0 auto' } }) }) })
                                : items.length === 0 ? _jsx("tr", { children: _jsx("td", { colSpan: 6, className: "empty-state", children: _jsx("p", { children: "Hen\u00FCz grup eklenmemi\u015F" }) }) })
                                    : items.map((g) => (_jsxs("tr", { children: [_jsx("td", { style: { fontWeight: 500 }, children: g.title }), _jsx("td", { children: g.username ? `@${g.username}` : '-' }), _jsx("td", { children: _jsx("span", { className: `badge ${g.isActive ? 'success' : 'muted'}`, children: g.isActive ? 'Aktif' : 'Pasif' }) }), _jsx("td", { children: g._count.adCampaigns }), _jsx("td", { style: { fontSize: '0.8rem', color: 'var(--text-muted)' }, children: new Date(g.createdAt).toLocaleDateString('tr-TR') }), _jsx("td", { children: _jsx("button", { className: "btn btn-ghost btn-sm", onClick: () => toggle(g.id, g.isActive), children: g.isActive ? 'Pasifleştir' : 'Aktive Et' }) })] }, g.id))) })] }) })] }));
}
