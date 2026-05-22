import React, { useEffect, useState } from 'react';
import { orders as ordersApi } from '../lib/api';

interface DeliveryLog {
  id: string;
  deliveryType: string;
  status: string;
  message: string;
  retryCount: number;
  lastError: string | null;
  createdAt: string;
}

interface Order {
  id: string;
  publicOrderNo: string;
  status: string;
  deliveryStatus: string;
  deliveryRetryCount: number;
  paymentMethod: string;
  totalAmount: string;
  currency: string;
  createdAt: string;
  product: { id: string; title: string; imageUrl: string | null; deliveryType: string };
  customer: { id: string; firstName: string; telegramUserId: string };
  payments?: Array<{
    id: string;
    provider: string;
    providerPaymentId: string | null;
    status: string;
    expectedAmount: string;
    paidAmount: string | null;
    currency: string;
    createdAt: string;
  }>;
  deliveryLogs?: DeliveryLog[];
}

const statusBadge = (s: string, deliveryStatus?: string) => {
  if (deliveryStatus === 'DELIVERED') return <span className="badge success">TESLİM EDİLDİ</span>;
  if (deliveryStatus === 'READY' || deliveryStatus === 'PROCESSING') return <span className="badge warning">TESLİM EDİLİYOR</span>;
  if (deliveryStatus === 'FAILED') return <span className="badge danger">TESLİM BAŞARISIZ</span>;
  if (deliveryStatus === 'NEEDS_MANUAL_REVIEW') return <span className="badge danger">MANUEL İNCELEME</span>;
  const map: Record<string, string> = { CREATED: 'info', PENDING_PAYMENT: 'warning', PAID: 'accent', DELIVERED: 'success', FAILED: 'danger', EXPIRED: 'muted', CANCELLED: 'muted' };
  return <span className={`badge ${map[s] || 'muted'}`}>{s}</span>;
};

const fmt = (n: string, c: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: c }).format(Number(n));

export function OrdersPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, perPage: 20 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<Order | null>(null);
  const [detail, setDetail] = useState<unknown>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = (page = 1) => {
    setLoading(true);
    setError(null);
    ordersApi.list({ status: statusFilter || undefined, page, perPage: 20 }).then((r) => {
      setItems(r.data as Order[]);
      setMeta({ ...r.meta, page });
    }).catch((e: Error) => {
      console.error(e);
      setError(e.message || 'Siparişler yüklenemedi');
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [statusFilter]);

  const openDetail = (o: Order) => {
    setSelected(o);
    setDetailLoading(true);
    ordersApi.get(o.id).then((r) => setDetail(r.data)).catch(console.error).finally(() => setDetailLoading(false));
  };

  const handleMarkPaid = async () => {
    if (!selected) return;
    await ordersApi.markPaid(selected.id);
    load(meta.page);
    openDetail({ ...selected, status: 'PAID' });
  };

  const handleRetryDelivery = async () => {
    if (!selected) return;
    await ordersApi.retryDelivery(selected.id);
    load(meta.page);
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Siparişler</h1>
        <p className="page-subtitle">{meta.total} sipariş</p>
      </div>

      {error && <div className="empty-state" style={{ padding: '20px' }}><p style={{ color: 'var(--danger)' }}>Hata: {error}</p></div>}

      <div className="filters-bar">
        <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Tüm Durumlar</option>
          <option value="CREATED">Oluşturuldu</option>
          <option value="PENDING_PAYMENT">Ödeme Bekliyor</option>
          <option value="PAID">Ödendi</option>
          <option value="DELIVERED">Teslim Edildi</option>
          <option value="FAILED">Başarısız</option>
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '24px' }}>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr><th>Sipariş No</th><th>Ürün</th><th>Durum</th><th>Tutar</th><th>Tarih</th><th></th></tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="text-center"><div className="loading-spinner" style={{ margin: '0 auto' }} /></td></tr>
                : items.length === 0 ? <tr><td colSpan={6} className="empty-state"><p>Sipariş bulunamadı</p></td></tr>
                : items.map((o) => (
                  <tr key={o.id} style={{ background: selected?.id === o.id ? 'var(--accent-dim)' : '' }}>
                    <td><div style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{o.publicOrderNo}</div></td>
                    <td>{o.product?.title || '-'}</td>
                    <td>{statusBadge(o.status, o.deliveryStatus)}</td>
                    <td>{fmt(o.totalAmount, o.currency)}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(o.createdAt).toLocaleDateString('tr-TR')}</td>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => openDetail(o)}>Detay</button></td>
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

        <div className="card" style={{ position: 'sticky', top: 0 }}>
          <h3 className="card-title" style={{ marginBottom: '16px' }}>Sipariş Detayı</h3>
          {!selected ? (
            <p className="text-muted" style={{ fontSize: '0.875rem' }}>Detay görmek için bir sipariş seçin.</p>
          ) : detailLoading ? (
            <div className="loading-page"><div className="loading-spinner" /></div>
          ) : (
            <div>
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontFamily: 'monospace', fontSize: '1.1rem', color: 'var(--accent)' }}>{selected.publicOrderNo}</div>
                {statusBadge(selected.status, selected.deliveryStatus)}
                {selected.product?.deliveryType && (
                  <span style={{ marginLeft: '6px', fontSize: '0.7rem', padding: '2px 6px', background: 'var(--surface-2)', borderRadius: '4px', color: 'var(--text-muted)' }}>
                    {selected.product.deliveryType.replace('_', ' ')}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.875rem' }}>
                <div><span className="text-muted">Ürün:</span> {selected.product?.title || '-'}</div>
                <div><span className="text-muted">Müşteri:</span> {selected.customer?.firstName || '-'}</div>
                <div><span className="text-muted">Tutar:</span> {fmt(selected.totalAmount, selected.currency)}</div>
                <div><span className="text-muted">Ödeme:</span> {selected.paymentMethod}</div>
                <div><span className="text-muted">Teslimat:</span> {statusBadge(selected.status, selected.deliveryStatus)}</div>
                {typeof (selected as Order).deliveryRetryCount === 'number' && (
                  <div><span className="text-muted">Retry:</span> {(selected as Order).deliveryRetryCount} / 5</div>
                )}
                <div><span className="text-muted">Tarih:</span> {new Date(selected.createdAt).toLocaleString('tr-TR')}</div>
              </div>
              {selected.deliveryLogs && selected.deliveryLogs.length > 0 && (
                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>Teslimat Geçmişi</div>
                  {selected.deliveryLogs.map((log) => (
                    <div key={log.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', padding: '8px', background: 'var(--surface-2)', borderRadius: '6px', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 500 }}>{log.deliveryType.replace('_', ' ')}</span>
                        <span className={`badge ${log.status === 'SUCCESS' ? 'success' : 'danger'}`}>{log.status}</span>
                      </div>
                      <div style={{ color: 'var(--text-muted)', wordBreak: 'break-word' }}>{log.message}</div>
                      {log.lastError && (
                        <div style={{ color: 'var(--danger)', fontSize: '0.7rem', fontStyle: 'italic' }}>Son hata: {log.lastError}</div>
                      )}
                      {log.retryCount > 0 && (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Retry: {log.retryCount}</div>
                      )}
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{new Date(log.createdAt).toLocaleString('tr-TR')}</div>
                    </div>
                  ))}
                </div>
              )}
              {selected.payments && selected.payments.length > 0 && (
                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>Ödemeler</div>
                  {selected.payments.map((p) => (
                    <div key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', padding: '8px', background: 'var(--surface-2)', borderRadius: '6px', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 500 }}>{p.provider}</span>
                        <span className={`badge ${p.status === 'CONFIRMED' ? 'success' : p.status === 'FAILED' ? 'danger' : 'warning'}`}>{p.status}</span>
                      </div>
                      {p.providerPaymentId && (
                        <div style={{ fontFamily: 'monospace', fontSize: '0.7rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                          Session: {p.providerPaymentId}
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span className="text-muted">Beklenen:</span>
                        <span>{fmt(p.expectedAmount, p.currency)}</span>
                      </div>
                      {p.paidAmount && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span className="text-muted">Ödenen:</span>
                          <span style={{ color: 'var(--success)' }}>{fmt(p.paidAmount, p.currency)}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {selected.status === 'PENDING_PAYMENT' && (
                  <button className="btn btn-primary" onClick={handleMarkPaid}>Ödenmiş Olarak İşaretle</button>
                )}
                {selected.status === 'PAID' && selected.deliveryStatus !== 'DELIVERED' && selected.deliveryStatus !== 'NEEDS_MANUAL_REVIEW' && (
                  <button className="btn btn-secondary" onClick={handleRetryDelivery}>Teslimat Yeniden Dene</button>
                )}
                {selected.status === 'PAID' && selected.deliveryStatus === 'NEEDS_MANUAL_REVIEW' && (
                  <div className="form-error" style={{ fontSize: '0.85rem', padding: '8px' }}>
                    Manuel inceleme gerekli. Destek ekibi sorunu çözdükten sonra tekrar deneyin.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}