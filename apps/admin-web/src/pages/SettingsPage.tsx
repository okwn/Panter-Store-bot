import React, { useEffect, useState } from 'react';
import { settings as settingsApi } from '../lib/api';

export function SettingsPage() {
  const [form, setForm] = useState({ storeName: '', supportUrl: '', defaultCurrency: 'USD', cryptoWalletAddress: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    settingsApi.get().then((r) => {
      const d = r.data as Record<string, unknown>;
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
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="loading-page"><div className="loading-spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Ayarlar</h1>
      </div>

      <div style={{ maxWidth: 560 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '20px' }}>Mağaza Bilgileri</h3>
          <div className="form-group">
            <label className="form-label">Mağaza Adı</label>
            <input className="form-input" value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Destek Bağlantısı</label>
            <input className="form-input" type="url" value={form.supportUrl} onChange={(e) => setForm({ ...form, supportUrl: e.target.value })} placeholder="https://..." />
          </div>
          <div className="form-group">
            <label className="form-label">Varsayılan Para Birimi</label>
            <select className="form-select" value={form.defaultCurrency} onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="TRY">TRY</option>
              <option value="USDT">USDT</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Crypto Cüzdan Adresi (USDT TRC20)</label>
            <input className="form-input" value={form.cryptoWalletAddress} onChange={(e) => setForm({ ...form, cryptoWalletAddress: e.target.value })} />
          </div>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
          {saved && <span className="text-success" style={{ marginLeft: 12, fontSize: '0.875rem' }}>Kaydedildi!</span>}
        </div>

        <div className="card" style={{ marginTop: '16px' }}>
          <h3 className="card-title" style={{ marginBottom: '16px' }}>Entegrasyon Durumu</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.875rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Stripe</span>
              <span className="badge success">Aktif</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Crypto (USDT TRC20)</span>
              <span className={`badge ${form.cryptoWalletAddress ? 'success' : 'muted'}`}>{form.cryptoWalletAddress ? 'Aktif' : 'Pasif'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}