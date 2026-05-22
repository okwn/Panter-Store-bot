import React, { useEffect, useState } from 'react';
import { auditLogs as auditApi } from '../lib/api';

export function AuditLogsPage() {
  const [items, setItems] = useState<unknown[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 50 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = (page = 1) => {
    setLoading(true);
    setError(null);
    auditApi.list({ page, perPage: 50 }).then((r) => {
      setItems(r.data as unknown[]);
      setMeta({ ...r.meta, page });
    }).catch((e: Error) => {
      console.error(e);
      setError(e.message || 'Loglar yüklenemedi');
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Audit Logları</h1>
        <p className="page-subtitle">Tüm admin aksiyonları</p>
      </div>

      {error && <div className="empty-state" style={{ padding: '20px' }}><p style={{ color: 'var(--danger)' }}>Hata: {error}</p></div>}

      <div className="table-container">
        <table className="table">
          <thead><tr><th>Zaman</th><th>Admin</th><th>Aksiyon</th><th>Nesne</th><th>Detay</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={5} className="text-center"><div className="loading-spinner" style={{ margin: '0 auto' }} /></td></tr>
              : items.length === 0 ? <tr><td colSpan={5} className="empty-state"><p>Henüz log yok</p></td></tr>
              : items.map((log: unknown) => {
                const l = log as { id: string; action: string; entityType: string; entityId: string; createdAt: string; actorAdmin: { displayName: string } | null };
                return (
                  <tr key={l.id}>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{new Date(l.createdAt).toLocaleString('tr-TR')}</td>
                    <td>{l.actorAdmin?.displayName || '-'}</td>
                    <td><span className="badge accent">{l.action}</span></td>
                    <td style={{ fontSize: '0.8rem' }}>{l.entityType}: {l.entityId.slice(0, 8)}...</td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>-</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
        <div className="pagination">
          <button className="page-btn" disabled={meta.page === 1} onClick={() => load(meta.page - 1)}>Önceki</button>
          <span className="page-info">{meta.page}</span>
          <button className="page-btn" disabled={items.length < meta.perPage} onClick={() => load(meta.page + 1)}>Sonraki</button>
        </div>
      </div>
    </div>
  );
}