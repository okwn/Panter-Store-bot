import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { customers as customersApi } from '../lib/api';
export function CustomersPage() {
    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 20 });
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const load = (page = 1) => {
        setLoading(true);
        customersApi.list({ search: search || undefined, page, perPage: 20 }).then((r) => {
            setItems(r.data);
            setMeta({ ...r.meta, page });
        }).catch(console.error).finally(() => setLoading(false));
    };
    useEffect(() => { load(); }, []);
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsx("h1", { className: "page-title", children: "M\u00FC\u015Fteriler" }), _jsxs("p", { className: "page-subtitle", children: [meta.total, " m\u00FC\u015Fteri"] })] }), _jsx("div", { className: "filters-bar", children: _jsx("input", { className: "form-input search-input", placeholder: "\u0130sim veya Telegram ID ara...", value: search, onChange: (e) => setSearch(e.target.value), onKeyDown: (e) => e.key === 'Enter' && load() }) }), _jsxs("div", { className: "table-container", children: [_jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "M\u00FC\u015Fteri" }), _jsx("th", { children: "Kullan\u0131c\u0131 Ad\u0131" }), _jsx("th", { children: "Telegram ID" }), _jsx("th", { children: "Sipari\u015F Say\u0131s\u0131" }), _jsx("th", { children: "Kay\u0131t Tarihi" })] }) }), _jsx("tbody", { children: loading ? _jsx("tr", { children: _jsx("td", { colSpan: 5, className: "text-center", children: _jsx("div", { className: "loading-spinner", style: { margin: '0 auto' } }) }) })
                                    : items.length === 0 ? _jsx("tr", { children: _jsx("td", { colSpan: 5, className: "empty-state", children: _jsx("p", { children: "M\u00FC\u015Fteri bulunamad\u0131" }) }) })
                                        : items.map((c) => (_jsxs("tr", { children: [_jsxs("td", { children: [c.firstName, " ", c.lastName] }), _jsx("td", { children: c.username ? `@${c.username}` : '-' }), _jsx("td", { style: { fontFamily: 'monospace', fontSize: '0.8rem' }, children: c.telegramUserId }), _jsx("td", { children: c._count.orders }), _jsx("td", { style: { fontSize: '0.8rem', color: 'var(--text-muted)' }, children: new Date(c.createdAt).toLocaleDateString('tr-TR') })] }, c.id))) })] }), _jsxs("div", { className: "pagination", children: [_jsx("button", { className: "page-btn", disabled: meta.page === 1, onClick: () => load(meta.page - 1), children: "\u00D6nceki" }), _jsx("span", { className: "page-info", children: meta.page }), _jsx("button", { className: "page-btn", disabled: meta.page >= Math.ceil(meta.total / meta.perPage), onClick: () => load(meta.page + 1), children: "Sonraki" })] })] })] }));
}
