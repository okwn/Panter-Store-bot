import React, { useEffect, useState } from 'react';
import { customers as customersApi } from '../lib/api';

interface Customer {
  id: string;
  telegramUserId: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  createdAt: string;
  _count: { orders: number };
}

export function CustomersPage() {
  const [items, setItems] = useState<Customer[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 20 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = (page = 1) => {
    setLoading(true);
    customersApi.list({ search: search || undefined, page, perPage: 20 }).then((r) => {
      setItems(r.data as Customer[]);
      setMeta({ ...r.meta, page });
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Müşteriler</h1>
        <p className="page-subtitle">{meta.total} müşteri</p>
      </div>

      <div className="filters-bar">
        <input className="form-input search-input" placeholder="İsim veya Telegram ID ara..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
      </div>

      <div className="table-container">
        <table className="table">
          <thead><tr><th>Müşteri</th><th>Kullanıcı Adı</th><th>Telegram ID</th><th>Sipariş Sayısı</th><th>Kayıt Tarihi</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={5} className="text-center"><div className="loading-spinner" style={{ margin: '0 auto' }} /></td></tr>
              : items.length === 0 ? <tr><td colSpan={5} className="empty-state"><p>Müşteri bulunamadı</p></td></tr>
              : items.map((c) => (
                <tr key={c.id}>
                  <td>{c.firstName} {c.lastName}</td>
                  <td>{c.username ? `@${c.username}` : '-'}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{c.telegramUserId}</td>
                  <td>{c._count.orders}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(c.createdAt).toLocaleDateString('tr-TR')}</td>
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