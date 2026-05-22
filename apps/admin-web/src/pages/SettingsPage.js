import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { settings as settingsApi } from '../lib/api';
export function SettingsPage() {
    const [form, setForm] = useState({ storeName: '', supportUrl: '', defaultCurrency: 'USD', cryptoWalletAddress: '' });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    useEffect(() => {
        settingsApi.get().then((r) => {
            const d = r.data;
            setForm({
                storeName: String(d['storeName'] || ''),
                supportUrl: String(d['supportUrl'] || ''),
                defaultCurrency: String(d['defaultCurrency'] || 'USD'),
                cryptoWalletAddress: String(d['cryptoWalletAddress'] || ''),
            });
        }).catch(console.error).finally(() => setLoading(false));
    }, []);
    const handleSave = async () => {
        setSaving(true);
        try {
            await settingsApi.update(form);
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
        }
        catch (e) {
            console.error(e);
        }
        finally {
            setSaving(false);
        }
    };
    if (loading)
        return _jsx("div", { className: "loading-page", children: _jsx("div", { className: "loading-spinner" }) });
    return (_jsxs("div", { children: [_jsx("div", { className: "page-header", children: _jsx("h1", { className: "page-title", children: "Ayarlar" }) }), _jsxs("div", { style: { maxWidth: 560 }, children: [_jsxs("div", { className: "card", children: [_jsx("h3", { className: "card-title", style: { marginBottom: '20px' }, children: "Ma\u011Faza Bilgileri" }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Ma\u011Faza Ad\u0131" }), _jsx("input", { className: "form-input", value: form.storeName, onChange: (e) => setForm({ ...form, storeName: e.target.value }) })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Destek Ba\u011Flant\u0131s\u0131" }), _jsx("input", { className: "form-input", type: "url", value: form.supportUrl, onChange: (e) => setForm({ ...form, supportUrl: e.target.value }), placeholder: "https://..." })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Varsay\u0131lan Para Birimi" }), _jsxs("select", { className: "form-select", value: form.defaultCurrency, onChange: (e) => setForm({ ...form, defaultCurrency: e.target.value }), children: [_jsx("option", { value: "USD", children: "USD" }), _jsx("option", { value: "EUR", children: "EUR" }), _jsx("option", { value: "TRY", children: "TRY" }), _jsx("option", { value: "USDT", children: "USDT" })] })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Crypto C\u00FCzdan Adresi (USDT TRC20)" }), _jsx("input", { className: "form-input", value: form.cryptoWalletAddress, onChange: (e) => setForm({ ...form, cryptoWalletAddress: e.target.value }) })] }), _jsx("button", { className: "btn btn-primary", onClick: handleSave, disabled: saving, children: saving ? 'Kaydediliyor...' : 'Kaydet' }), saved && _jsx("span", { className: "text-success", style: { marginLeft: 12, fontSize: '0.875rem' }, children: "Kaydedildi!" })] }), _jsxs("div", { className: "card", style: { marginTop: '16px' }, children: [_jsx("h3", { className: "card-title", style: { marginBottom: '16px' }, children: "Entegrasyon Durumu" }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.875rem' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between' }, children: [_jsx("span", { children: "Stripe" }), _jsx("span", { className: "badge success", children: "Aktif" })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between' }, children: [_jsx("span", { children: "Crypto (USDT TRC20)" }), _jsx("span", { className: `badge ${form.cryptoWalletAddress ? 'success' : 'muted'}`, children: form.cryptoWalletAddress ? 'Aktif' : 'Pasif' })] })] })] })] })] }));
}
