import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboard } from '../lib/api';

interface DashboardData {
  products: { total: number; active: number };
  orders: { pending: number; paid: number; delivered: number };
  revenue: { today: number; last30Days: number };
  customers: number;
  lowStockProducts: Array<{ id: string; title: string; availableStock: number }>;
  recentOrders: Array<{
    id: string;
    publicOrderNo: string;
    productTitle: string | null;
    status: string;
    totalAmount: number;
    createdAt: string;
    customerName: string | null;
  }>;
  activeCampaigns: number;
  pilot?: {
    enabled: boolean;
    allowedUsers: number;
    maxDailyOrders: number;
    maxOrderAmount: number;
    cryptoEnabled: boolean;
    adsEnabled: boolean;
    ordersToday: number;
    failedToday: number;
    paymentsReview: number;
  };
}

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    CREATED: 'info',
    PENDING_PAYMENT: 'warning',
    PAID: 'accent',
    DELIVERED: 'success',
    FAILED: 'danger',
    EXPIRED: 'muted',
    CANCELLED: 'muted',
  };
  const cls = map[status] || 'muted';
  const labels: Record<string, string> = {
    CREATED: 'Oluşturuldu',
    PENDING_PAYMENT: 'Ödeme Bekliyor',
    PAID: 'Ödendi',
    DELIVERED: 'Teslim Edildi',
    FAILED: 'Başarısız',
    EXPIRED: 'Süresi Doldu',
    CANCELLED: 'İptal Edildi',
  };
  return <span className={`badge ${cls}`}>{labels[status] || status}</span>;
};

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    dashboard.get().then((res) => setData(res.data as DashboardData)).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-page"><div className="loading-spinner" /></div>;
  if (error) return <div className="empty-state"><p>Hata: {error}</p></div>;
  if (!data) return null;

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Mağaza performansına genel bakış</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Toplam Ürün</div>
          <div className="stat-value">{data.products.total}</div>
          <div className="stat-change">{data.products.active} aktif</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Bekleyen Siparişler</div>
          <div className="stat-value warning">{data.orders.pending}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Ödenen Siparişler</div>
          <div className="stat-value accent">{data.orders.paid}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Teslim Edilen</div>
          <div className="stat-value success">{data.orders.delivered}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Bugünkü Ciro</div>
          <div className="stat-value">{fmt(data.revenue.today)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">30 Günlük Ciro</div>
          <div className="stat-value">{fmt(data.revenue.last30Days)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Müşteriler</div>
          <div className="stat-value">{data.customers}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Aktif Kampanyalar</div>
          <div className="stat-value accent">{data.activeCampaigns}</div>
        </div>
      </div>

      {data.pilot?.enabled && (
        <div className="pilot-banner">
          <div className="pilot-banner-header">
            <span className="badge warning">PİLOT MODE</span>
            <span style={{ fontSize: '0.875rem', marginLeft: '8px' }}>
              {data.pilot.allowedUsers} kullanıcı · Günlük limit: {data.pilot.maxDailyOrders} sipariş · Maks tutar: ${data.pilot.maxOrderAmount}
            </span>
          </div>
          <div className="pilot-stats">
            <div className="pilot-stat">
              <div className="pilot-stat-value">{data.pilot.ordersToday}</div>
              <div className="pilot-stat-label">Bugünkü Siparişler</div>
            </div>
            <div className="pilot-stat">
              <div className="pilot-stat-value danger">{data.pilot.failedToday}</div>
              <div className="pilot-stat-label">Başarısız Teslimat</div>
            </div>
            <div className="pilot-stat">
              <div className="pilot-stat-value warning">{data.pilot.paymentsReview}</div>
              <div className="pilot-stat-label">İnceleme Bekleyen Ödeme</div>
            </div>
            <div className="pilot-stat">
              <div className="pilot-stat-value">{data.pilot.cryptoEnabled ? 'Açık' : 'Kapalı'}</div>
              <div className="pilot-stat-label">Kripto Ödeme</div>
            </div>
            <div className="pilot-stat">
              <div className="pilot-stat-value">{data.pilot.adsEnabled ? 'Açık' : 'Kapalı'}</div>
              <div className="pilot-stat-label">Reklamlar</div>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Düşük Stok</h3>
            <Link to="/products" className="btn btn-ghost btn-sm">Tümü</Link>
          </div>
          {data.lowStockProducts.length === 0 ? (
            <p className="text-muted" style={{ fontSize: '0.875rem' }}>Stok seviyesi iyi durumda.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.lowStockProducts.map((p) => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                  <span style={{ fontSize: '0.875rem' }}>{p.title}</span>
                  <span className={`badge ${p.availableStock === 0 ? 'danger' : 'warning'}`}>{p.availableStock} adet</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Son Siparişler</h3>
            <Link to="/orders" className="btn btn-ghost btn-sm">Tümü</Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="text-muted" style={{ fontSize: '0.875rem' }}>Henüz sipariş yok.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.recentOrders.slice(0, 5).map((o) => (
                <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                  <div>
                    <div style={{ fontSize: '0.875rem' }}>{o.publicOrderNo}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{o.productTitle || 'Ürün'} · {o.customerName || 'Müşteri'}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    {statusBadge(o.status)}
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>{fmt(o.totalAmount)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}