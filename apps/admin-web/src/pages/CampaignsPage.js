import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { campaigns as campaignsApi } from '../lib/api';
export function CampaignsPage() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [groups, setGroups] = useState([]);
    const load = () => {
        setLoading(true);
        setError(null);
        campaignsApi.list().then((r) => setItems(r.data)).catch((e) => {
            console.error(e);
            setError(e.message || 'Kampanyalar yüklenemedi');
        }).finally(() => setLoading(false));
    };
    useEffect(() => { load(); }, []);
    const toggle = async (id, isActive) => {
        if (isActive)
            await campaignsApi.pause(id);
        else
            await campaignsApi.resume(id);
        load();
    };
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsxs("div", { children: [_jsx("h1", { className: "page-title", children: "Reklam Kampanyalar\u0131" }), _jsxs("p", { className: "page-subtitle", children: [items.length, " kampanya"] })] }), _jsx("button", { className: "btn btn-primary", onClick: () => setShowModal(true), children: "+ Yeni Kampanya" })] }), error && _jsx("div", { className: "empty-state", style: { padding: '20px' }, children: _jsxs("p", { style: { color: 'var(--danger)' }, children: ["Hata: ", error] }) }), _jsx("div", { className: "table-container", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Kampanya" }), _jsx("th", { children: "Grup" }), _jsx("th", { children: "Mod" }), _jsx("th", { children: "Durum" }), _jsx("th", { children: "Aral\u0131k" }), _jsx("th", { children: "Son \u00C7al\u0131\u015Fma" }), _jsx("th", {})] }) }), _jsx("tbody", { children: loading ? _jsx("tr", { children: _jsx("td", { colSpan: 8, className: "text-center", children: _jsx("div", { className: "loading-spinner", style: { margin: '0 auto' } }) }) })
                                : items.length === 0 ? _jsx("tr", { children: _jsxs("td", { colSpan: 8, className: "empty-state", children: [_jsx("p", { children: "Hen\u00FCz kampanya yok" }), _jsx(Link, { to: "#", onClick: (e) => { e.preventDefault(); setShowModal(true); }, className: "btn btn-primary btn-sm", style: { marginTop: '12px', display: 'inline-flex' }, children: "Kampanya Olu\u015Ftur" })] }) })
                                    : items.map((c) => (_jsxs("tr", { children: [_jsx("td", { style: { fontWeight: 500 }, children: c.name }), _jsx("td", { children: c.group?.title || '-' }), _jsx("td", { children: _jsx("span", { className: "badge muted", children: c.mode }) }), _jsx("td", { children: _jsx("span", { className: `badge ${c.isActive ? 'success' : 'muted'}`, children: c.isActive ? 'Aktif' : 'Duraklatıldı' }) }), _jsxs("td", { children: [c.intervalMinutes, " dk"] }), _jsx("td", { style: { fontSize: '0.8rem', color: 'var(--text-muted)' }, children: c.lastRunAt ? new Date(c.lastRunAt).toLocaleString('tr-TR') : '-' }), _jsxs("td", { children: [_jsx("button", { className: "btn btn-ghost btn-sm", onClick: () => toggle(c.id, c.isActive), children: c.isActive ? 'Duraklat' : 'Aktive Et' }), _jsx("button", { className: "btn btn-ghost btn-sm", style: { marginLeft: '4px' }, onClick: () => campaignsApi.test(c.id), children: "Test" })] })] }, c.id))) })] }) })] }));
}
