import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { products as productsApi, stock as stockApi } from '../lib/api';
const statusBadge = (s) => {
    const map = { DRAFT: 'muted', ACTIVE: 'success', PAUSED: 'warning', ARCHIVED: 'danger' };
    return _jsx("span", { className: `badge ${map[s] || 'muted'}`, children: s });
};
export function ProductEditorPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isNew = !id || id === 'new';
    const [form, setForm] = useState({
        title: '',
        shortDescription: '',
        fullDescription: '',
        priceAmount: '',
        currency: 'USD',
        status: 'DRAFT',
        isFeatured: false,
        deliveryType: 'SINGLE_TEXT',
        imageUrl: '',
        singleTextContent: '',
        fileTelegramFileId: '',
    });
    const [loading, setLoading] = useState(!isNew);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    const [stockCounts, setStockCounts] = useState(null);
    const [stockTab, setStockTab] = useState(false);
    const [stockItems, setStockItems] = useState([]);
    const [bulkInput, setBulkInput] = useState('');
    useEffect(() => {
        if (!isNew) {
            setLoading(true);
            setError(null);
            productsApi.get(id).then((r) => {
                const p = r.data;
                setForm({
                    title: p.title,
                    shortDescription: p.shortDescription,
                    fullDescription: p.fullDescription || '',
                    priceAmount: String(Number(p.priceAmount)),
                    currency: p.currency,
                    status: p.status,
                    isFeatured: p.isFeatured,
                    deliveryType: p.deliveryType,
                    imageUrl: p.imageUrl || '',
                    singleTextContent: p.singleTextContent || '',
                    fileTelegramFileId: p.fileTelegramFileId || '',
                });
            }).catch((e) => {
                console.error(e);
                setError(e.message || 'Ürün yüklenemedi');
            }).finally(() => setLoading(false));
        }
    }, [id, isNew]);
    const handleSave = async () => {
        setSaving(true);
        setError(null);
        try {
            if (isNew) {
                const res = await productsApi.create(form);
                navigate(`/products/${res.data.id}`);
            }
            else {
                await productsApi.update(id, form);
                navigate('/products');
            }
        }
        catch (e) {
            console.error(e);
            setError(e.message || 'Kaydetme hatası');
        }
        finally {
            setSaving(false);
        }
    };
    const loadStock = () => {
        stockApi.list(id).then((r) => {
            setStockItems(r.data);
            setStockCounts(r.counts);
        });
    };
    const handleAddStock = async () => {
        const items = bulkInput.split('\n').filter((l) => l.trim()).map((c) => ({ content: c.trim() }));
        if (!items.length)
            return;
        await stockApi.add(id, items);
        setBulkInput('');
        loadStock();
    };
    if (loading)
        return _jsx("div", { className: "loading-page", children: _jsx("div", { className: "loading-spinner" }) });
    return (_jsxs("div", { children: [_jsx("div", { className: "page-header", style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: _jsxs("div", { children: [_jsx("h1", { className: "page-title", children: isNew ? 'Yeni Ürün' : 'Ürün Düzenle' }), !isNew && _jsx("p", { className: "page-subtitle", children: form.title })] }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 360px', gap: '24px' }, children: [_jsxs("div", { className: "card", children: [_jsxs("div", { className: "tabs", children: [_jsx("button", { className: `tab ${!stockTab ? 'active' : ''}`, onClick: () => setStockTab(false), children: "\u00DCr\u00FCn Bilgisi" }), !isNew && form.deliveryType === 'STOCK_POOL' && (_jsx("button", { className: `tab ${stockTab ? 'active' : ''}`, onClick: () => { setStockTab(true); loadStock(); }, children: "Stok Y\u00F6netimi" }))] }), !stockTab ? (_jsxs("div", { children: [_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Ba\u015Fl\u0131k" }), _jsx("input", { className: "form-input", value: form.title, onChange: (e) => setForm({ ...form, title: e.target.value }) })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "K\u0131sa A\u00E7\u0131klama" }), _jsx("textarea", { className: "form-textarea", value: form.shortDescription, onChange: (e) => setForm({ ...form, shortDescription: e.target.value }), style: { minHeight: 70 } })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Tam A\u00E7\u0131klama" }), _jsx("textarea", { className: "form-textarea", value: form.fullDescription, onChange: (e) => setForm({ ...form, fullDescription: e.target.value }) })] }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }, children: [_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Fiyat" }), _jsx("input", { type: "number", className: "form-input", value: form.priceAmount, onChange: (e) => setForm({ ...form, priceAmount: e.target.value }) })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Para Birimi" }), _jsxs("select", { className: "form-select", value: form.currency, onChange: (e) => setForm({ ...form, currency: e.target.value }), children: [_jsx("option", { value: "USD", children: "USD" }), _jsx("option", { value: "EUR", children: "EUR" }), _jsx("option", { value: "TRY", children: "TRY" }), _jsx("option", { value: "USDT", children: "USDT" })] })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Durum" }), _jsxs("select", { className: "form-select", value: form.status, onChange: (e) => setForm({ ...form, status: e.target.value }), children: [_jsx("option", { value: "DRAFT", children: "Taslak" }), _jsx("option", { value: "ACTIVE", children: "Aktif" }), _jsx("option", { value: "PAUSED", children: "Duraklat\u0131lm\u0131\u015F" })] })] })] }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }, children: [_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Teslim Tipi" }), _jsxs("select", { className: "form-select", value: form.deliveryType, onChange: (e) => setForm({ ...form, deliveryType: e.target.value }), children: [_jsx("option", { value: "SINGLE_TEXT", children: "An\u0131nda Dijital" }), _jsx("option", { value: "FILE_DELIVERY", children: "Dosya" }), _jsx("option", { value: "STOCK_POOL", children: "Stoklu Kod" })] })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "G\u00F6rsel URL" }), _jsx("input", { className: "form-input", value: form.imageUrl, onChange: (e) => setForm({ ...form, imageUrl: e.target.value }), placeholder: "https://..." })] })] }), _jsx("div", { className: "form-group", children: _jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }, children: [_jsx("input", { type: "checkbox", checked: form.isFeatured, onChange: (e) => setForm({ ...form, isFeatured: e.target.checked }) }), _jsx("span", { className: "form-label", style: { margin: 0 }, children: "\u00D6ne \u00E7\u0131kan \u00FCr\u00FCn" })] }) }), form.deliveryType === 'SINGLE_TEXT' && (_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "An\u0131nda Teslimat \u0130\u00E7eri\u011Fi" }), _jsx("textarea", { className: "form-textarea", value: form.singleTextContent, onChange: (e) => setForm({ ...form, singleTextContent: e.target.value }), placeholder: "M\u00FC\u015Fteriye g\u00F6nderilecek dijital i\u00E7erik...", style: { minHeight: 120 } })] })), form.deliveryType === 'FILE_DELIVERY' && (_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Dosya Telegram File ID" }), _jsx("input", { className: "form-input", value: form.fileTelegramFileId, onChange: (e) => setForm({ ...form, fileTelegramFileId: e.target.value }), placeholder: "AgACAgIAAxk..." }), _jsx("p", { className: "form-hint", children: "Telegram'dan y\u00FCkledi\u011Finiz dosyan\u0131n file_id de\u011Ferini girin" })] })), form.deliveryType === 'STOCK_POOL' && !isNew && stockCounts && (_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Stok Durumu" }), _jsxs("div", { className: "stats-grid", style: { gridTemplateColumns: 'repeat(3, 1fr)', marginTop: '8px' }, children: [_jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Mevcut" }), _jsx("div", { className: "stat-value success", children: stockCounts.available })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Ayr\u0131lm\u0131\u015F" }), _jsx("div", { className: "stat-value warning", children: stockCounts.reserved })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Teslim Edilmi\u015F" }), _jsx("div", { className: "stat-value", children: stockCounts.delivered })] })] })] })), error && _jsxs("div", { className: "form-error", style: { marginBottom: '16px' }, children: ["Hata: ", error] }), _jsxs("div", { style: { display: 'flex', gap: '8px', marginTop: '24px' }, children: [_jsx("button", { className: "btn btn-primary", onClick: handleSave, disabled: saving, children: saving ? 'Kaydediliyor...' : 'Kaydet' }), _jsx("button", { className: "btn btn-secondary", onClick: () => navigate('/products'), children: "\u0130ptal" })] })] })) : (_jsxs("div", { children: [stockCounts && (_jsxs("div", { className: "stats-grid", style: { gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '24px' }, children: [_jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Mevcut" }), _jsx("div", { className: "stat-value success", children: stockCounts.available })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Ayr\u0131lm\u0131\u015F" }), _jsx("div", { className: "stat-value warning", children: stockCounts.reserved })] }), _jsxs("div", { className: "stat-card", children: [_jsx("div", { className: "stat-label", children: "Teslim Edilmi\u015F" }), _jsx("div", { className: "stat-value", children: stockCounts.delivered })] })] })), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Toplu Kod Ekleme (sat\u0131r ba\u015F\u0131na bir kod)" }), _jsx("textarea", { className: "form-textarea", value: bulkInput, onChange: (e) => setBulkInput(e.target.value), style: { minHeight: 100 }, placeholder: "KOD1\nKOD2\nKOD3" })] }), _jsx("button", { className: "btn btn-secondary", onClick: handleAddStock, children: "Kodlar\u0131 Ekle" }), _jsxs("div", { style: { marginTop: '24px' }, children: [_jsxs("p", { style: { fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }, children: [stockItems.length, " kay\u0131t"] }), _jsx("div", { style: { maxHeight: 200, overflowY: 'auto', background: 'var(--bg-primary)', borderRadius: 4, padding: '8px' }, children: stockItems.map((item) => (_jsxs("div", { style: { fontSize: '0.8rem', padding: '4px 0', borderBottom: '1px solid var(--border-subtle)' }, children: [item.content, " ", _jsx("span", { className: `badge ${item.status === 'AVAILABLE' ? 'success' : 'muted'}`, children: item.status })] }, item.id))) })] })] }))] }), _jsxs("div", { children: [_jsxs("div", { className: "card", children: [_jsx("h3", { className: "card-title", style: { marginBottom: '16px' }, children: "\u00D6nizleme" }), _jsxs("div", { className: "product-preview", children: [form.imageUrl && _jsx("img", { src: form.imageUrl, alt: "", className: "product-preview-image" }), _jsxs("div", { className: "product-preview-body", children: [_jsx("h4", { className: "product-preview-title", children: form.title || 'Ürün Başlığı' }), _jsx("p", { className: "product-preview-desc", children: form.shortDescription || 'Kısa açıklama...' }), _jsxs("div", { className: "product-preview-price", children: [form.priceAmount || '0', " ", form.currency] })] })] })] }), !isNew && (_jsxs("div", { className: "card", style: { marginTop: '16px' }, children: [_jsx("h3", { className: "card-title", style: { marginBottom: '12px' }, children: "Eylemler" }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: '8px' }, children: [form.status !== 'ACTIVE' && (form.deliveryType === 'FILE_DELIVERY' && !form.fileTelegramFileId ? (_jsx("div", { className: "form-error", style: { fontSize: '0.85rem', padding: '8px' }, children: "\u26A0\uFE0F FILE_DELIVERY \u00FCr\u00FCnleri i\u00E7in dosya g\u00F6nderilmeden aktive edilemez. L\u00FCtfen \u00F6nce Telegram File ID girin." })) : (_jsx("button", { className: "btn btn-secondary", onClick: () => productsApi.activate(id), children: "Aktive Et" }))), form.status === 'ACTIVE' && _jsx("button", { className: "btn btn-secondary", onClick: () => productsApi.pause(id), children: "Duraklat" }), _jsx("button", { className: "btn btn-danger", onClick: () => productsApi.archive(id), children: "Ar\u015Fivle" })] })] }))] })] })] }));
}
