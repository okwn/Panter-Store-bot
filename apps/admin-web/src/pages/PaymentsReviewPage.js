import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { paymentsReview } from '../lib/api';
const fmt = (n, c) => {
    if (n === null || n === undefined)
        return '-';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: c }).format(Number(n));
};
const diff = (paid, expected, currency) => {
    if (!paid)
        return null;
    const d = Number(paid) - Number(expected);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency }).format(d);
};
const statusLabel = (note) => {
    if (!note)
        return '⚠️ İNCELEME GEREKIYOR';
    if (note.startsWith('UNDERPAID'))
        return '💸 EKSİK ÖDEME';
    if (note.startsWith('OVERPAID'))
        return '💰 FAZLA ÖDEME';
    if (note.startsWith('AMBIGUOUS'))
        return '❓ BELIRSİZ';
    return '⚠️ İNCELEME GEREKIYOR';
};
const statusClass = (note) => {
    if (!note)
        return 'warning';
    if (note.startsWith('UNDERPAID'))
        return 'danger';
    if (note.startsWith('OVERPAID'))
        return 'accent';
    if (note.startsWith('AMBIGUOUS'))
        return 'warning';
    return 'warning';
};
export function PaymentsReviewPage() {
    const [payments, setPayments] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const [selected, setSelected] = useState(null);
    const [actionReason, setActionReason] = useState('');
    const [actionType, setActionType] = useState(null);
    const [actionResult, setActionResult] = useState(null);
    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const [p, t] = await Promise.all([
                paymentsReview.list(),
                paymentsReview.transactions(20),
            ]);
            setPayments(p.data);
            setTransactions(t.data);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Yükleme hatası');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => { load(); }, []);
    const handleAction = async () => {
        if (!selected || !actionReason.trim() || !actionType)
            return;
        setActionLoading(selected.id);
        setActionResult(null);
        try {
            if (actionType === 'approve') {
                await paymentsReview.approve(selected.id, actionReason.trim());
                setActionResult({ type: 'success', message: 'Ödeme onaylandı ve teslimat başlatıldı.' });
            }
            else {
                await paymentsReview.reject(selected.id, actionReason.trim());
                setActionResult({ type: 'success', message: 'Ödeme reddedildi.' });
            }
            setActionReason('');
            setActionType(null);
            setSelected(null);
            load();
        }
        catch (e) {
            setActionResult({ type: 'error', message: e instanceof Error ? e.message : 'İşlem başarısız' });
        }
        finally {
            setActionLoading(null);
        }
    };
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-header", children: [_jsx("h1", { className: "page-title", children: "\u00D6deme \u0130nceleme" }), _jsx("p", { className: "page-subtitle", children: "Kripto \u00F6demelerde tutars\u0131zl\u0131klar\u0131 inceleyin ve y\u00F6netin" })] }), error && _jsx("div", { className: "empty-state", style: { padding: '20px' }, children: _jsxs("p", { style: { color: 'var(--danger)' }, children: ["Hata: ", error] }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 420px', gap: '24px' }, children: [_jsxs("div", { children: [_jsxs("div", { className: "card", style: { marginBottom: '16px' }, children: [_jsxs("h3", { className: "card-title", style: { marginBottom: '12px' }, children: ["\u0130nceleme Bekleyen \u00D6demeler (", payments.length, ")"] }), loading ? (_jsx("div", { className: "loading-spinner", style: { margin: '20px auto' } })) : payments.length === 0 ? (_jsx("div", { className: "empty-state", children: _jsx("p", { children: "\u0130nceleme bekleyen \u00F6deme yok." }) })) : (_jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: '8px' }, children: payments.map((p) => (_jsxs("div", { onClick: () => { setSelected(p); setActionReason(''); setActionType(null); setActionResult(null); }, style: {
                                                padding: '12px',
                                                borderRadius: '8px',
                                                border: `1px solid ${selected?.id === p.id ? 'var(--accent)' : 'var(--border)'}`,
                                                background: selected?.id === p.id ? 'var(--accent-dim)' : 'var(--surface-2)',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '4px',
                                            }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsx("span", { style: { fontFamily: 'monospace', fontSize: '0.85rem', color: 'var(--accent)' }, children: p.publicOrderNo }), _jsx("span", { className: `badge ${statusClass(p.reviewNote)}`, children: statusLabel(p.reviewNote) })] }), _jsxs("div", { style: { fontSize: '0.8rem', color: 'var(--text-muted)' }, children: [p.productTitle || 'Ürün', " \u2022 ", p.customerName || 'Müşteri'] }), _jsxs("div", { style: { display: 'flex', gap: '12px', fontSize: '0.8rem', marginTop: '4px' }, children: [_jsxs("span", { children: ["Beklenen: ", _jsx("b", { children: fmt(p.expectedAmount, p.currency) })] }), p.paidAmount && (_jsxs("span", { style: { color: Number(p.paidAmount) > Number(p.expectedAmount) ? 'var(--success)' : 'var(--danger)' }, children: ["\u00D6denen: ", _jsx("b", { children: fmt(p.paidAmount, p.currency) })] })), p.paidAmount && (_jsxs("span", { style: { color: 'var(--text-muted)' }, children: ["Fark: ", _jsx("b", { children: diff(p.paidAmount, p.expectedAmount, p.currency) })] }))] })] }, p.id))) }))] }), _jsxs("div", { className: "card", children: [_jsx("h3", { className: "card-title", style: { marginBottom: '12px' }, children: "Son Kripto \u0130\u015Flemler" }), transactions.length === 0 ? (_jsx("p", { className: "text-muted", style: { fontSize: '0.875rem' }, children: "Hen\u00FCz i\u015Flem yok." })) : (_jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: '6px' }, children: transactions.slice(0, 10).map((tx) => (_jsxs("div", { style: { fontSize: '0.75rem', padding: '8px', background: 'var(--surface-2)', borderRadius: '6px', fontFamily: 'monospace' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }, children: [_jsxs("span", { style: { color: tx.matchedPaymentId ? 'var(--success)' : 'var(--text-muted)' }, children: [tx.matchedPaymentId ? '✓' : '○', " ", Number(tx.amount).toFixed(2), " USDT"] }), _jsxs("span", { style: { color: 'var(--text-muted)' }, children: [tx.confirmations ?? 0, " conf"] })] }), _jsxs("div", { style: { color: 'var(--text-muted)', wordBreak: 'break-all', fontSize: '0.7rem' }, children: [tx.txHash.slice(0, 12), "...", tx.txHash.slice(-6)] }), _jsx("div", { style: { color: 'var(--text-muted)', fontSize: '0.65rem', marginTop: '2px' }, children: new Date(tx.timestamp).toLocaleString('tr-TR') })] }, tx.id))) }))] })] }), _jsxs("div", { className: "card", style: { position: 'sticky', top: 0 }, children: [_jsx("h3", { className: "card-title", style: { marginBottom: '16px' }, children: "\u00D6deme Detay\u0131" }), !selected ? (_jsx("p", { className: "text-muted", style: { fontSize: '0.875rem' }, children: "\u0130ncelemek i\u00E7in bir \u00F6deme se\u00E7in." })) : (_jsxs("div", { children: [_jsxs("div", { style: { marginBottom: '16px' }, children: [_jsx("div", { style: { fontFamily: 'monospace', fontSize: '1.1rem', color: 'var(--accent)', marginBottom: '8px' }, children: selected.publicOrderNo }), _jsx("span", { className: `badge ${statusClass(selected.reviewNote)}`, children: statusLabel(selected.reviewNote) })] }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.875rem', marginBottom: '16px' }, children: [_jsxs("div", { children: [_jsx("span", { className: "text-muted", children: "M\u00FC\u015Fteri:" }), " ", selected.customerName || '-'] }), _jsxs("div", { children: [_jsx("span", { className: "text-muted", children: "Telegram:" }), " ", selected.customerTelegramId || '-'] }), _jsxs("div", { children: [_jsx("span", { className: "text-muted", children: "\u00DCr\u00FCn:" }), " ", selected.productTitle || '-'] }), _jsxs("div", { children: [_jsx("span", { className: "text-muted", children: "Beklenen:" }), " ", fmt(selected.expectedAmount, selected.currency)] }), selected.paidAmount && (_jsxs(_Fragment, { children: [_jsxs("div", { children: [_jsx("span", { className: "text-muted", children: "\u00D6denen:" }), " ", _jsx("span", { style: { color: 'var(--success)' }, children: fmt(selected.paidAmount, selected.currency) })] }), _jsxs("div", { children: [_jsx("span", { className: "text-muted", children: "Fark:" }), " ", _jsx("b", { style: { color: Number(selected.paidAmount) > Number(selected.expectedAmount) ? 'var(--success)' : 'var(--danger)' }, children: diff(selected.paidAmount, selected.expectedAmount, selected.currency) })] })] })), _jsxs("div", { children: [_jsx("span", { className: "text-muted", children: "Tarih:" }), " ", new Date(selected.createdAt).toLocaleString('tr-TR')] })] }), selected.reviewNote && (_jsxs("div", { style: { marginBottom: '16px', padding: '10px', background: 'var(--surface-2)', borderRadius: '6px', fontSize: '0.8rem', wordBreak: 'break-word' }, children: [_jsx("div", { style: { fontWeight: 600, marginBottom: '4px', color: 'var(--text-muted)' }, children: "Not:" }), _jsx("div", { children: selected.reviewNote })] })), selected.transactionHash && (_jsxs("div", { style: { marginBottom: '16px', fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', padding: '8px', background: 'var(--surface-2)', borderRadius: '6px' }, children: [_jsx("span", { className: "text-muted", children: "TX: " }), selected.transactionHash] })), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: '8px' }, children: [!actionType && (_jsxs("div", { style: { display: 'flex', gap: '8px' }, children: [_jsx("button", { className: "btn btn-primary", style: { flex: 1 }, onClick: () => setActionType('approve'), children: "Onayla" }), _jsx("button", { className: "btn btn-danger", style: { flex: 1 }, onClick: () => setActionType('reject'), children: "Reddet" })] })), actionType && (_jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: '8px' }, children: [_jsxs("div", { style: { fontSize: '0.8rem', fontWeight: 600, color: actionType === 'approve' ? 'var(--success)' : 'var(--danger)' }, children: [actionType === 'approve' ? '✅ Onayla' : '❌ Reddet', " \u2014 Sebep gereklidir"] }), _jsx("textarea", { className: "form-textarea", rows: 3, placeholder: `${actionType === 'approve' ? 'Onay sebebini' : 'Ret sebebini'} yazın...`, value: actionReason, onChange: (e) => setActionReason(e.target.value), style: { fontSize: '0.875rem' } }), _jsxs("div", { style: { display: 'flex', gap: '8px' }, children: [_jsx("button", { className: `btn ${actionType === 'approve' ? 'btn-primary' : 'btn-danger'}`, style: { flex: 1 }, disabled: !actionReason.trim() || actionLoading === selected.id, onClick: handleAction, children: actionLoading === selected.id ? 'İşleniyor...' : actionType === 'approve' ? 'Onayla ve Teslimatı Başlat' : 'Reddet' }), _jsx("button", { className: "btn btn-ghost", onClick: () => { setActionType(null); setActionReason(''); }, children: "\u0130ptal" })] })] })), actionResult && (_jsx("div", { style: {
                                                    padding: '10px',
                                                    borderRadius: '6px',
                                                    fontSize: '0.875rem',
                                                    background: actionResult.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                                    color: actionResult.type === 'success' ? 'var(--success)' : 'var(--danger)',
                                                }, children: actionResult.message }))] })] }))] })] })] }));
}
