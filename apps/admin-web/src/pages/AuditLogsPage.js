import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { auditLogs as auditApi } from '../lib/api';
export function AuditLogsPage() {
    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 50 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const load = (page = 1) => {
        setLoading(true);
        setError(null);
        auditApi.list({ page, perPage: 50 }).then((r) => {
            setItems(r.data);
            setMeta({ ...r.meta, page });
        }).catch((e) => {
            console.error(e);
            setError(e.message || 'Loglar yüklenemedi');
        }).finally(() => setLoading(false));
    };
    useEffect(() => { load(); }, []);
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsx("h1", { className: "page-title", children: "Audit Loglar\u0131" }), _jsx("p", { className: "page-subtitle", children: "T\u00FCm admin aksiyonlar\u0131" })] }), error && _jsx("div", { className: "empty-state", style: { padding: '20px' }, children: _jsxs("p", { style: { color: 'var(--danger)' }, children: ["Hata: ", error] }) }), _jsxs("div", { className: "table-container", children: [_jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Zaman" }), _jsx("th", { children: "Admin" }), _jsx("th", { children: "Aksiyon" }), _jsx("th", { children: "Nesne" }), _jsx("th", { children: "Detay" })] }) }), _jsx("tbody", { children: loading ? _jsx("tr", { children: _jsx("td", { colSpan: 5, className: "text-center", children: _jsx("div", { className: "loading-spinner", style: { margin: '0 auto' } }) }) })
                                    : items.length === 0 ? _jsx("tr", { children: _jsx("td", { colSpan: 5, className: "empty-state", children: _jsx("p", { children: "Hen\u00FCz log yok" }) }) })
                                        : items.map((log) => {
                                            const l = log;
                                            return (_jsxs("tr", { children: [_jsx("td", { style: { fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }, children: new Date(l.createdAt).toLocaleString('tr-TR') }), _jsx("td", { children: l.actorAdmin?.displayName || '-' }), _jsx("td", { children: _jsx("span", { className: "badge accent", children: l.action }) }), _jsxs("td", { style: { fontSize: '0.8rem' }, children: [l.entityType, ": ", l.entityId.slice(0, 8), "..."] }), _jsx("td", { style: { fontSize: '0.75rem', color: 'var(--text-muted)' }, children: "-" })] }, l.id));
                                        }) })] }), _jsxs("div", { className: "pagination", children: [_jsx("button", { className: "page-btn", disabled: meta.page === 1, onClick: () => load(meta.page - 1), children: "\u00D6nceki" }), _jsx("span", { className: "page-info", children: meta.page }), _jsx("button", { className: "page-btn", disabled: items.length < meta.perPage, onClick: () => load(meta.page + 1), children: "Sonraki" })] })] })] }));
}
