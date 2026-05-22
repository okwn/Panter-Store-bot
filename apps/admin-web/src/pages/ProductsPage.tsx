import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { products } from '../lib/api';

interface Product {
  id: string;
  title: string;
  shortDescription: string;
  priceAmount: string;
  currency: string;
  status: string;
  isFeatured: boolean;
  deliveryType: string;
  imageUrl: string | null;
  createdAt: string;
  _count: { stockItems: number };
}

const statusBadge = (s: string) => {
  const map: Record<string, string> = { DRAFT: 'muted', ACTIVE: 'success', PAUSED: 'warning', ARCHIVED: 'danger' };
  return <span className={`badge ${map[s] || 'muted'}`}>{s}</span>;
};

export function ProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 20 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const navigate = useNavigate();

  const load = (page = 1) => {
    setLoading(true);
    products.list({ status: statusFilter || undefined, page, perPage: 20 }).then((r) => {
      setItems(r.data as Product[]);
      setMeta({ ...r.meta, page });
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [statusFilter]);

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Ürünler</h1>
          <p className="page-subtitle">{meta.total} ürün</p>
        </div>
        <Link to="/products/new" className="btn btn-primary">+ Yeni Ürün</Link>
      </div>

      <div className="filters-bar">
        <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Tüm Durumlar</option>
          <option value="ACTIVE">Aktif</option>
          <option value="DRAFT">Taslak</option>
          <option value="PAUSED">Duraklatılmış</option>
          <option value="ARCHIVED">Arşivlenmiş</option>
        </select>
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Ürün</th>
              <th>Fiyat</th>
              <th>Durum</th>
              <th>Öne Çıkan</th>
              <th>Stok</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center"><div className="loading-spinner" style={{ margin: '0 auto' }} /></td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={6} className="empty-state"><p>Ürün bulunamadı</p></td></tr>
            ) : items.map((p) => (
              <tr key={p.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {p.imageUrl && <img src={p.imageUrl} alt="" style={{ width: 40, height: 40, borderRadius: 4, objectFit: 'cover' }} />}
                    <div>
                      <div style={{ fontWeight: 500 }}>{p.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.shortDescription.slice(0, 50)}...</div>
                    </div>
                  </div>
                </td>
                <td>{Number(p.priceAmount).toFixed(2)} {p.currency}</td>
                <td>{statusBadge(p.status)}</td>
                <td>{p.isFeatured ? <span className="badge accent">Öne Çıkan</span> : '-'}</td>
                <td>{p._count?.stockItems ?? '-'}</td>
                <td>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/products/${p.id}`)}>Düzenle</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pagination">
          <button className="page-btn" disabled={meta.page === 1} onClick={() => load(meta.page - 1)}>Önceki</button>
          <span className="page-info">{meta.page} / {Math.ceil(meta.total / meta.perPage) || 1}</span>
          <button className="page-btn" disabled={meta.page >= Math.ceil(meta.total / meta.perPage)} onClick={() => load(meta.page + 1)}>Sonraki</button>
        </div>
      </div>
    </div>
  );
}