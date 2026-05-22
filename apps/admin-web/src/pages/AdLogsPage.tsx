import React, { useEffect, useState } from 'react';
import { ads as adsApi } from '../lib/api';

interface AdLog {
  id: string;
  campaignId: string;
  groupId: string;
  productId: string | null;
  telegramMessageId: string | null;
  status: 'SUCCESS' | 'FAILED';
  errorMessage: string | null;
  createdAt: string;
  campaign: { name: string; mode: string };
  group: { title: string; username: string | null };
}

export function AdLogsPage() {
  const [items, setItems] = useState<AdLog[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 30 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [campaignFilter, setCampaignFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = (page = 1) => {
    setLoading(true);
    setError(null);
    adsApi.logs({ page, perPage: 30, campaignId: campaignFilter || undefined, status: statusFilter || undefined })
      .then((r) => {
        setItems(r.data as AdLog[]);
        setMeta({ ...r.meta, page });
      })
      .catch((e: Error) => {
        console.error(e);
        setError(e.message || 'Loglar yüklenemedi');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [campaignFilter, statusFilter]);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Reklam Gönderim Logları</h1>
        <p className="page-subtitle">{meta.total} kayıt</p>
      </div>

      {error && <div className="empty-state" style={{ padding: '20px' }}><p style={{ color: 'var(--danger)' }}>Hata: {error}</p></div>}

      <div className="filters-bar">
        <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Tüm Durumlar</option>
          <option value="SUCCESS">Başarılı</option>
          <option value="FAILED">Başarısız</option>
        </select>
      </div>

      <div className="table-container">
        <table className="table">
          <thead><tr><th>Kampanya</th><th>Grup</th><th>Durum</th><th>Hata</th><th>Tarih</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={5} className="text-center"><div className="loading-spinner" style={{ margin: '0 auto' }} /></td></tr>
              : items.length === 0 ? <tr><td colSpan={5} className="empty-state"><p>Henüz log yok</p></td></tr>
              : items.map((l) => (
                <tr key={l.id}>
                  <td style={{ fontWeight: 500 }}>{l.campaign?.name || '-'}</td>
                  <td>{l.group?.title || l.groupId}</td>
                  <td><span className={`badge ${l.status === 'SUCCESS' ? 'success' : 'danger'}`}>{l.status === 'SUCCESS' ? '✅ Gönderildi' : '❌ Başarısız'}</span></td>
                  <td style={{ fontSize: '0.8rem', color: l.errorMessage ? 'var(--danger)' : 'inherit', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.errorMessage || '-'}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(l.createdAt).toLocaleString('tr-TR')}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <div className="pagination">
          <button className="page-btn" disabled={meta.page === 1} onClick={() => load(meta.page - 1)}>Önceki</button>
          <span className="page-info">{meta.page}</span>
          <button className="page-btn" disabled={meta.page >= Math.ceil(meta.total / meta.perPage)} onClick={() => load(meta.page + 1)}>Sonraki</button>
        </div>
      </div>
    </div>
  );
}