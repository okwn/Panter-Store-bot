import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
const STATUS_LABELS = {
    OPEN: 'Açık',
    IN_PROGRESS: 'İşlemde',
    RESOLVED: 'Çözüldü',
    ESCALATED: 'Sevk Edildi',
};
const TYPE_LABELS = {
    FAILED_DELIVERY: 'Başarısız Teslimat',
    PAYMENT_AMBIGUOUS: 'Belirsiz Ödeme',
    PAYMENT_DISPUTE: 'Ödeme Uyuşmazlığı',
    REFUND_REQUEST: 'İade Talebi',
    ABUSE_REPORT: 'Kötüye Kullanım',
    SYSTEM_ERROR: 'Sistem Hatası',
    OTHER: 'Diğer',
};
const SEVERITY_COLORS = {
    LOW: 'success',
    MEDIUM: 'warning',
    HIGH: 'danger',
    CRITICAL: 'danger',
};
export function IncidentsPage() {
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    useEffect(() => {
        loadIncidents();
    }, [filterStatus]);
    async function loadIncidents() {
        setLoading(true);
        try {
            const params = {};
            if (filterStatus)
                params.status = filterStatus;
            const query = new URLSearchParams(params).toString();
            const res = await fetch(`/api/admin/incidents${query ? `?${query}` : ''}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
            });
            const data = await res.json();
            setIncidents(data.data);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Failed to load');
        }
        finally {
            setLoading(false);
        }
    }
    async function resolveIncident(id) {
        try {
            await fetch(`/api/admin/incidents/${id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${localStorage.getItem('admin_token')}`,
                },
                body: JSON.stringify({ status: 'RESOLVED' }),
            });
            loadIncidents();
        }
        catch (e) {
            alert(e instanceof Error ? e.message : 'Failed to resolve');
        }
    }
    if (loading)
        return _jsx("div", { className: "loading-page", children: _jsx("div", { className: "loading-spinner" }) });
    if (error)
        return _jsx("div", { className: "empty-state", children: _jsxs("p", { children: ["Hata: ", error] }) });
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsxs("div", { children: [_jsx("h1", { className: "page-title", children: "Olaylar" }), _jsx("p", { className: "page-subtitle", children: "Sistem olaylar\u0131 ve incident takibi" })] }), _jsx("button", { className: "btn btn-primary", onClick: () => setShowCreate(true), children: "+ Yeni Olay" })] }), _jsx("div", { style: { marginBottom: '16px' }, children: _jsxs("select", { className: "form-select", style: { width: '200px' }, value: filterStatus, onChange: (e) => setFilterStatus(e.target.value), children: [_jsx("option", { value: "", children: "T\u00FCm Durumlar" }), _jsx("option", { value: "OPEN", children: "A\u00E7\u0131k" }), _jsx("option", { value: "IN_PROGRESS", children: "\u0130\u015Flemde" }), _jsx("option", { value: "RESOLVED", children: "\u00C7\u00F6z\u00FCld\u00FC" }), _jsx("option", { value: "ESCALATED", children: "Sevk Edildi" })] }) }), incidents.length === 0 ? (_jsx("div", { className: "empty-state", children: _jsx("p", { children: "Hen\u00FCz kay\u0131tl\u0131 olay yok." }) })) : (_jsx("div", { className: "table-container", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Tarih" }), _jsx("th", { children: "Tip" }), _jsx("th", { children: "\u015Eiddet" }), _jsx("th", { children: "Durum" }), _jsx("th", { children: "Sipari\u015F" }), _jsx("th", { children: "M\u00FC\u015Fteri" }), _jsx("th", { children: "Notlar" }), _jsx("th", { children: "\u0130\u015Flem" })] }) }), _jsx("tbody", { children: incidents.map((inc) => (_jsxs("tr", { children: [_jsx("td", { style: { fontSize: '0.875rem', color: 'var(--text-muted)' }, children: new Date(inc.createdAt).toLocaleString('tr-TR') }), _jsx("td", { children: TYPE_LABELS[inc.type] || inc.type }), _jsx("td", { children: _jsx("span", { className: `badge ${SEVERITY_COLORS[inc.severity] || 'muted'}`, children: inc.severity }) }), _jsx("td", { children: _jsx("span", { className: `badge ${inc.status === 'RESOLVED' ? 'success' : inc.status === 'OPEN' ? 'warning' : 'info'}`, children: STATUS_LABELS[inc.status] || inc.status }) }), _jsx("td", { children: inc.order ? (_jsx(Link, { to: `/orders`, style: { fontSize: '0.875rem' }, children: inc.order.publicOrderNo })) : '—' }), _jsx("td", { style: { fontSize: '0.875rem' }, children: inc.customer ? `${inc.customer.firstName} (${inc.customer.telegramUserId})` : '—' }), _jsx("td", { style: { fontSize: '0.875rem', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: inc.notes || '—' }), _jsx("td", { children: inc.status !== 'RESOLVED' && (_jsx("button", { className: "btn btn-ghost btn-sm", onClick: () => resolveIncident(inc.id), children: "\u00C7\u00F6z" })) })] }, inc.id))) })] }) })), showCreate && _jsx(CreateIncidentModal, { onClose: () => setShowCreate(false), onCreated: loadIncidents })] }));
}
function CreateIncidentModal({ onClose, onCreated }) {
    const [type, setType] = useState('FAILED_DELIVERY');
    const [severity, setSeverity] = useState('MEDIUM');
    const [notes, setNotes] = useState('');
    const [orderId, setOrderId] = useState('');
    const [loading, setLoading] = useState(false);
    async function handleSubmit(e) {
        e.preventDefault();
        setLoading(true);
        try {
            await fetch('/api/admin/incidents', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${localStorage.getItem('admin_token')}`,
                },
                body: JSON.stringify({ type, severity, notes, orderId: orderId || undefined }),
            });
            onCreated();
            onClose();
        }
        catch (e) {
            alert(e instanceof Error ? e.message : 'Failed to create');
        }
        finally {
            setLoading(false);
        }
    }
    return (_jsx("div", { style: {
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }, children: _jsxs("div", { className: "card", style: { width: '480px', maxHeight: '90vh', overflow: 'auto' }, children: [_jsx("h3", { className: "card-title", children: "Yeni Olay Olu\u015Ftur" }), _jsxs("form", { onSubmit: handleSubmit, style: { display: 'flex', flexDirection: 'column', gap: '16px' }, children: [_jsxs("div", { children: [_jsx("label", { className: "form-label", children: "Tip" }), _jsxs("select", { className: "form-select", value: type, onChange: (e) => setType(e.target.value), children: [_jsx("option", { value: "FAILED_DELIVERY", children: "Ba\u015Far\u0131s\u0131z Teslimat" }), _jsx("option", { value: "PAYMENT_AMBIGUOUS", children: "Belirsiz \u00D6deme" }), _jsx("option", { value: "PAYMENT_DISPUTE", children: "\u00D6deme Uyu\u015Fmazl\u0131\u011F\u0131" }), _jsx("option", { value: "REFUND_REQUEST", children: "\u0130ade Talebi" }), _jsx("option", { value: "ABUSE_REPORT", children: "K\u00F6t\u00FCye Kullan\u0131m" }), _jsx("option", { value: "SYSTEM_ERROR", children: "Sistem Hatas\u0131" }), _jsx("option", { value: "OTHER", children: "Di\u011Fer" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "form-label", children: "\u015Eiddet" }), _jsxs("select", { className: "form-select", value: severity, onChange: (e) => setSeverity(e.target.value), children: [_jsx("option", { value: "LOW", children: "Low" }), _jsx("option", { value: "MEDIUM", children: "Medium" }), _jsx("option", { value: "HIGH", children: "High" }), _jsx("option", { value: "CRITICAL", children: "Critical" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "form-label", children: "Sipari\u015F ID (opsiyonel)" }), _jsx("input", { className: "form-input", value: orderId, onChange: (e) => setOrderId(e.target.value), placeholder: "order ID" })] }), _jsxs("div", { children: [_jsx("label", { className: "form-label", children: "Notlar" }), _jsx("textarea", { className: "form-input", value: notes, onChange: (e) => setNotes(e.target.value), rows: 3 })] }), _jsxs("div", { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "\u0130ptal" }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: loading, children: loading ? 'Oluşturuluyor...' : 'Oluştur' })] })] })] }) }));
}
