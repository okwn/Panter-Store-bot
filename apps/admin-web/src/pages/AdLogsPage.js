import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { ads as adsApi } from '../lib/api';
export function AdLogsPage() {
    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 30 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [campaignFilter, setCampaignFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const load = (page = 1) => {
        setLoading(true);
        setError(null);
        adsApi.logs({ page, perPage: 30, campaignId: campaignFilter || undefined, status: statusFilter || undefined })
            .then((r) => {
            setItems(r.data);
            setMeta({ ...r.meta, page });
        })
            .catch((e) => {
            console.error(e);
            setError(e.message || 'Loglar yüklenemedi');
        })
            .finally(() => setLoading(false));
    };
    useEffect(() => { load(); }, [campaignFilter, statusFilter]);
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsx("h1", { className: "page-title", children: "Reklam G\u00F6nderim Loglar\u0131" }), _jsxs("p", { className: "page-subtitle", children: [meta.total, " kay\u0131t"] })] }), error && _jsx("div", { className: "empty-state", style: { padding: '20px' }, children: _jsxs("p", { style: { color: 'var(--danger)' }, children: ["Hata: ", error] }) }), _jsx("div", { className: "filters-bar", children: _jsxs("select", { className: "form-select", value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), children: [_jsx("option", { value: "", children: "T\u00FCm Durumlar" }), _jsx("option", { value: "SUCCESS", children: "Ba\u015Far\u0131l\u0131" }), _jsx("option", { value: "FAILED", children: "Ba\u015Far\u0131s\u0131z" })] }) }), _jsxs("div", { className: "table-container", children: [_jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Kampanya" }), _jsx("th", { children: "Grup" }), _jsx("th", { children: "Durum" }), _jsx("th", { children: "Hata" }), _jsx("th", { children: "Tarih" })] }) }), _jsx("tbody", { children: loading ? _jsx("tr", { children: _jsx("td", { colSpan: 5, className: "text-center", children: _jsx("div", { className: "loading-spinner", style: { margin: '0 auto' } }) }) })
                                    : items.length === 0 ? _jsx("tr", { children: _jsx("td", { colSpan: 5, className: "empty-state", children: _jsx("p", { children: "Hen\u00FCz log yok" }) }) })
                                        : items.map((l) => (_jsxs("tr", { children: [_jsx("td", { style: { fontWeight: 500 }, children: l.campaign?.name || '-' }), _jsx("td", { children: l.group?.title || l.groupId }), _jsx("td", { children: _jsx("span", { className: `badge ${l.status === 'SUCCESS' ? 'success' : 'danger'}`, children: l.status === 'SUCCESS' ? '✅ Gönderildi' : '❌ Başarısız' }) }), _jsx("td", { style: { fontSize: '0.8rem', color: l.errorMessage ? 'var(--danger)' : 'inherit', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: l.errorMessage || '-' }), _jsx("td", { style: { fontSize: '0.8rem', color: 'var(--text-muted)' }, children: new Date(l.createdAt).toLocaleString('tr-TR') })] }, l.id))) })] }), _jsxs("div", { className: "pagination", children: [_jsx("button", { className: "page-btn", disabled: meta.page === 1, onClick: () => load(meta.page - 1), children: "\u00D6nceki" }), _jsx("span", { className: "page-info", children: meta.page }), _jsx("button", { className: "page-btn", disabled: meta.page >= Math.ceil(meta.total / meta.perPage), onClick: () => load(meta.page + 1), children: "Sonraki" })] })] })] }));
}
