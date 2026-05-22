import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
const ROLE_LABELS = {
    OWNER: 'Sahip',
    ADMIN: 'Admin',
    STAFF: 'Personel',
};
export function AdminsPage() {
    const { admin } = useAuth();
    const [admins, setAdmins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    useEffect(() => {
        loadAdmins();
    }, []);
    async function loadAdmins() {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/admins', {
                headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
            });
            const data = await res.json();
            setAdmins(data.data);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Failed to load');
        }
        finally {
            setLoading(false);
        }
    }
    async function deactivateAdmin(id) {
        if (!confirm('Bu admini deaktive etmek istediğinize emin misiniz?'))
            return;
        try {
            await fetch(`/api/admin/admins/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
            });
            loadAdmins();
        }
        catch (e) {
            alert(e instanceof Error ? e.message : 'Failed to deactivate');
        }
    }
    const isOwner = admin?.role === 'OWNER';
    if (loading)
        return _jsx("div", { className: "loading-page", children: _jsx("div", { className: "loading-spinner" }) });
    if (error)
        return _jsx("div", { className: "empty-state", children: _jsxs("p", { children: ["Hata: ", error] }) });
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsxs("div", { children: [_jsx("h1", { className: "page-title", children: "Admin Y\u00F6netimi" }), _jsx("p", { className: "page-subtitle", children: "Sistem adminlerini y\u00F6net" })] }), isOwner && (_jsx("button", { className: "btn btn-primary", onClick: () => setShowCreate(true), children: "+ Yeni Admin" }))] }), _jsx("div", { className: "table-container", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Ad" }), _jsx("th", { children: "Telegram ID" }), _jsx("th", { children: "Rol" }), _jsx("th", { children: "Durum" }), _jsx("th", { children: "Olu\u015Fturulma" }), isOwner && _jsx("th", { children: "\u0130\u015Flem" })] }) }), _jsx("tbody", { children: admins.map((a) => (_jsxs("tr", { children: [_jsx("td", { children: a.displayName }), _jsxs("td", { style: { fontSize: '0.875rem' }, children: [a.username ? `@${a.username}` : '', " (", a.telegramUserId, ")"] }), _jsx("td", { children: _jsx("span", { className: `badge ${a.role === 'OWNER' ? 'accent' : a.role === 'ADMIN' ? 'info' : 'muted'}`, children: ROLE_LABELS[a.role] }) }), _jsx("td", { children: _jsx("span", { className: `badge ${a.isActive ? 'success' : 'muted'}`, children: a.isActive ? 'Aktif' : 'Deaktif' }) }), _jsx("td", { style: { fontSize: '0.875rem', color: 'var(--text-muted)' }, children: new Date(a.createdAt).toLocaleDateString('tr-TR') }), isOwner && (_jsxs("td", { children: [a.isActive && a.role !== 'OWNER' && (_jsx("button", { className: "btn btn-ghost btn-sm danger", onClick: () => deactivateAdmin(a.id), children: "Deaktive Et" })), a.role === 'OWNER' && (_jsx("span", { style: { fontSize: '0.75rem', color: 'var(--text-muted)' }, children: "Korunan" }))] }))] }, a.id))) })] }) }), showCreate && isOwner && _jsx(CreateAdminModal, { onClose: () => setShowCreate(false), onCreated: loadAdmins })] }));
}
function CreateAdminModal({ onClose, onCreated }) {
    const [telegramUserId, setTelegramUserId] = useState('');
    const [username, setUsername] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [role, setRole] = useState('STAFF');
    const [loading, setLoading] = useState(false);
    async function handleSubmit(e) {
        e.preventDefault();
        setLoading(true);
        try {
            await fetch('/api/admin/admins', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${localStorage.getItem('admin_token')}`,
                },
                body: JSON.stringify({ telegramUserId, username: username || undefined, displayName, role }),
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
        }, children: _jsxs("div", { className: "card", style: { width: '440px' }, children: [_jsx("h3", { className: "card-title", children: "Yeni Admin Ekle" }), _jsxs("form", { onSubmit: handleSubmit, style: { display: 'flex', flexDirection: 'column', gap: '16px' }, children: [_jsxs("div", { children: [_jsx("label", { className: "form-label", children: "Telegram ID *" }), _jsx("input", { className: "form-input", value: telegramUserId, onChange: (e) => setTelegramUserId(e.target.value), required: true, placeholder: "123456789" })] }), _jsxs("div", { children: [_jsx("label", { className: "form-label", children: "Kullan\u0131c\u0131 Ad\u0131 (opsiyonel)" }), _jsx("input", { className: "form-input", value: username, onChange: (e) => setUsername(e.target.value), placeholder: "username" })] }), _jsxs("div", { children: [_jsx("label", { className: "form-label", children: "G\u00F6r\u00FCn\u00FCr Ad *" }), _jsx("input", { className: "form-input", value: displayName, onChange: (e) => setDisplayName(e.target.value), required: true, placeholder: "Admin Name" })] }), _jsxs("div", { children: [_jsx("label", { className: "form-label", children: "Rol" }), _jsxs("select", { className: "form-select", value: role, onChange: (e) => setRole(e.target.value), children: [_jsx("option", { value: "STAFF", children: "Staff" }), _jsx("option", { value: "ADMIN", children: "Admin" })] })] }), _jsxs("div", { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "\u0130ptal" }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: loading, children: loading ? 'Ekleniyor...' : 'Ekle' })] })] })] }) }));
}
