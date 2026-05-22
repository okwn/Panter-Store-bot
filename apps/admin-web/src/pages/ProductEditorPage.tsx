import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { products as productsApi, stock as stockApi } from '../lib/api';

interface Product {
  id: string;
  title: string;
  shortDescription: string;
  fullDescription: string | null;
  priceAmount: string;
  currency: string;
  status: string;
  isFeatured: boolean;
  deliveryType: string;
  imageFileId: string | null;
  imageUrl: string | null;
  slug: string;
  createdAt: string;
  singleTextContent?: string | null;
  fileTelegramFileId?: string | null;
}

const statusBadge = (s: string) => {
  const map: Record<string, string> = { DRAFT: 'muted', ACTIVE: 'success', PAUSED: 'warning', ARCHIVED: 'danger' };
  return <span className={`badge ${map[s] || 'muted'}`}>{s}</span>;
};

export function ProductEditorPage() {
  const { id } = useParams<{ id: string }>();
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
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [stockCounts, setStockCounts] = useState<{ available: number; reserved: number; delivered: number } | null>(null);
  const [stockTab, setStockTab] = useState(false);
  const [stockItems, setStockItems] = useState<unknown[]>([]);
  const [bulkInput, setBulkInput] = useState('');

  useEffect(() => {
    if (!isNew) {
      setLoading(true);
      setError(null);
      productsApi.get(id!).then((r) => {
        const p = r.data as Product;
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
      }).catch((e: Error) => {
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
        navigate(`/products/${(res.data as Product).id}`);
      } else {
        await productsApi.update(id!, form);
        navigate('/products');
      }
    } catch (e: unknown) {
      console.error(e);
      setError((e as Error).message || 'Kaydetme hatası');
    }
    finally { setSaving(false); }
  };

  const loadStock = () => {
    stockApi.list(id!).then((r) => {
      setStockItems(r.data as unknown[]);
      setStockCounts(r.counts);
    });
  };

  const handleAddStock = async () => {
    const items = bulkInput.split('\n').filter((l) => l.trim()).map((c) => ({ content: c.trim() }));
    if (!items.length) return;
    await stockApi.add(id!, items);
    setBulkInput('');
    loadStock();
  };

  if (loading) return <div className="loading-page"><div className="loading-spinner" /></div>;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">{isNew ? 'Yeni Ürün' : 'Ürün Düzenle'}</h1>
          {!isNew && <p className="page-subtitle">{form.title}</p>}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '24px' }}>
        <div className="card">
          <div className="tabs">
            <button className={`tab ${!stockTab ? 'active' : ''}`} onClick={() => setStockTab(false)}>Ürün Bilgisi</button>
            {!isNew && form.deliveryType === 'STOCK_POOL' && (
              <button className={`tab ${stockTab ? 'active' : ''}`} onClick={() => { setStockTab(true); loadStock(); }}>Stok Yönetimi</button>
            )}
          </div>

          {!stockTab ? (
            <div>
              <div className="form-group">
                <label className="form-label">Başlık</label>
                <input className="form-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Kısa Açıklama</label>
                <textarea className="form-textarea" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} style={{ minHeight: 70 }} />
              </div>
              <div className="form-group">
                <label className="form-label">Tam Açıklama</label>
                <textarea className="form-textarea" value={form.fullDescription} onChange={(e) => setForm({ ...form, fullDescription: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Fiyat</label>
                  <input type="number" className="form-input" value={form.priceAmount} onChange={(e) => setForm({ ...form, priceAmount: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Para Birimi</label>
                  <select className="form-select" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="TRY">TRY</option>
                    <option value="USDT">USDT</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Durum</label>
                  <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="DRAFT">Taslak</option>
                    <option value="ACTIVE">Aktif</option>
                    <option value="PAUSED">Duraklatılmış</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Teslim Tipi</label>
                  <select className="form-select" value={form.deliveryType} onChange={(e) => setForm({ ...form, deliveryType: e.target.value })}>
                    <option value="SINGLE_TEXT">Anında Dijital</option>
                    <option value="FILE_DELIVERY">Dosya</option>
                    <option value="STOCK_POOL">Stoklu Kod</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Görsel URL</label>
                  <input className="form-input" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://..." />
                </div>
              </div>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                  <span className="form-label" style={{ margin: 0 }}>Öne çıkan ürün</span>
                </label>
              </div>

              {form.deliveryType === 'SINGLE_TEXT' && (
                <div className="form-group">
                  <label className="form-label">Anında Teslimat İçeriği</label>
                  <textarea
                    className="form-textarea"
                    value={form.singleTextContent}
                    onChange={(e) => setForm({ ...form, singleTextContent: e.target.value })}
                    placeholder="Müşteriye gönderilecek dijital içerik..."
                    style={{ minHeight: 120 }}
                  />
                </div>
              )}

              {form.deliveryType === 'FILE_DELIVERY' && (
                <div className="form-group">
                  <label className="form-label">Dosya Telegram File ID</label>
                  <input
                    className="form-input"
                    value={form.fileTelegramFileId}
                    onChange={(e) => setForm({ ...form, fileTelegramFileId: e.target.value })}
                    placeholder="AgACAgIAAxk..."
                  />
                  <p className="form-hint">Telegram'dan yüklediğiniz dosyanın file_id değerini girin</p>
                </div>
              )}

              {form.deliveryType === 'STOCK_POOL' && !isNew && stockCounts && (
                <div className="form-group">
                  <label className="form-label">Stok Durumu</label>
                  <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: '8px' }}>
                    <div className="stat-card"><div className="stat-label">Mevcut</div><div className="stat-value success">{stockCounts.available}</div></div>
                    <div className="stat-card"><div className="stat-label">Ayrılmış</div><div className="stat-value warning">{stockCounts.reserved}</div></div>
                    <div className="stat-card"><div className="stat-label">Teslim Edilmiş</div><div className="stat-value">{stockCounts.delivered}</div></div>
                  </div>
                </div>
              )}

              {error && <div className="form-error" style={{ marginBottom: '16px' }}>Hata: {error}</div>}

              <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
                <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</button>
                <button className="btn btn-secondary" onClick={() => navigate('/products')}>İptal</button>
              </div>
            </div>
          ) : (
            <div>
              {stockCounts && (
                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '24px' }}>
                  <div className="stat-card"><div className="stat-label">Mevcut</div><div className="stat-value success">{stockCounts.available}</div></div>
                  <div className="stat-card"><div className="stat-label">Ayrılmış</div><div className="stat-value warning">{stockCounts.reserved}</div></div>
                  <div className="stat-card"><div className="stat-label">Teslim Edilmiş</div><div className="stat-value">{stockCounts.delivered}</div></div>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Toplu Kod Ekleme (satır başına bir kod)</label>
                <textarea className="form-textarea" value={bulkInput} onChange={(e) => setBulkInput(e.target.value)} style={{ minHeight: 100 }} placeholder="KOD1&#10;KOD2&#10;KOD3" />
              </div>
              <button className="btn btn-secondary" onClick={handleAddStock}>Kodları Ekle</button>
              <div style={{ marginTop: '24px' }}>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>{stockItems.length} kayıt</p>
                <div style={{ maxHeight: 200, overflowY: 'auto', background: 'var(--bg-primary)', borderRadius: 4, padding: '8px' }}>
                  {stockItems.map((item: unknown) => (
                    <div key={(item as { id: string }).id} style={{ fontSize: '0.8rem', padding: '4px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                      {(item as { content: string; status: string }).content} <span className={`badge ${(item as { status: string }).status === 'AVAILABLE' ? 'success' : 'muted'}`}>{(item as { status: string }).status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '16px' }}>Önizleme</h3>
            <div className="product-preview">
              {form.imageUrl && <img src={form.imageUrl} alt="" className="product-preview-image" />}
              <div className="product-preview-body">
                <h4 className="product-preview-title">{form.title || 'Ürün Başlığı'}</h4>
                <p className="product-preview-desc">{form.shortDescription || 'Kısa açıklama...'}</p>
                <div className="product-preview-price">{form.priceAmount || '0'} {form.currency}</div>
              </div>
            </div>
          </div>
          {!isNew && (
            <div className="card" style={{ marginTop: '16px' }}>
              <h3 className="card-title" style={{ marginBottom: '12px' }}>Eylemler</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {form.status !== 'ACTIVE' && (
                  form.deliveryType === 'FILE_DELIVERY' && !form.fileTelegramFileId ? (
                    <div className="form-error" style={{ fontSize: '0.85rem', padding: '8px' }}>
                      ⚠️ FILE_DELIVERY ürünleri için dosya gönderilmeden aktive edilemez. Lütfen önce Telegram File ID girin.
                    </div>
                  ) : (
                    <button className="btn btn-secondary" onClick={() => productsApi.activate(id!)}>Aktive Et</button>
                  )
                )}
                {form.status === 'ACTIVE' && <button className="btn btn-secondary" onClick={() => productsApi.pause(id!)}>Duraklat</button>}
                <button className="btn btn-danger" onClick={() => productsApi.archive(id!)}>Arşivle</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}