import React, { useEffect, useState } from 'react';
import { system } from '../lib/api';

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

function ServiceBadge({ label, status }: { label: string; status: string }) {
  const color = status === 'connected' || status === 'ok' ? '#22c55e' : status === 'error' || status === 'disconnected' ? '#ef4444' : '#f59e0b';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ color, fontWeight: 600 }}>{label}</span>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
    </div>
  );
}

export function SystemStatusPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof system.getStatus>>['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    system.getStatus()
      .then((res) => { setData(res.data); setLoading(false); })
      .catch((err) => { setError(err.message); setLoading(false); });
  }, [refreshKey]);

  if (loading) return <div className="page-loading"><div className="loading-spinner" /></div>;
  if (error) return <div className="page-error">Yüklenemedi: {error}</div>;
  if (!data) return null;

  const statusTime = new Date(data.timestamp).toLocaleString('tr-TR');

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>System Status</h1>
          <p style={{ color: '#6b7280', fontSize: 14 }}>Son güncelleme: {statusTime}</p>
        </div>
        <button className="btn btn-secondary" onClick={() => setRefreshKey((k) => k + 1)}>Yenile</button>
      </div>

      {/* Services */}
      <div className="card">
        <h3 style={{ marginBottom: 16 }}>Servisler</h3>
        <div style={{ display: 'flex', gap: 32 }}>
          <ServiceBadge label={`DB: ${data.services.db}`} status={data.services.db} />
          <ServiceBadge label={`Redis: ${data.services.redis}`} status={data.services.redis} />
          <ServiceBadge label={`Stripe: ${data.config.stripe ? '✓' : '✗'}`} status={data.config.stripe ? 'ok' : 'error'} />
          <ServiceBadge label={`Crypto: ${data.config.cryptoScanner ? '✓' : '✗'}`} status={data.config.cryptoScanner ? 'ok' : 'error'} />
          <span style={{ color: '#6b7280' }}>Bot: {data.config.botUsername || '—'}</span>
        </div>
      </div>

      {/* Worker Heartbeat */}
      <div className="card">
        <h3 style={{ marginBottom: 16 }}>Worker Heartbeat</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
          <div>
            <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 4 }}>Son Heartbeat</div>
            <div style={{ fontWeight: 600 }}>{timeAgo(data.worker.heartbeat)}</div>
          </div>
          <div>
            <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 4 }}>Son Crypto Tarama</div>
            <div style={{ fontWeight: 600 }}>{timeAgo(data.worker.cryptoScanner.lastRun)}</div>
          </div>
          <div>
            <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 4 }}>Son Ad Scheduler</div>
            <div style={{ fontWeight: 600 }}>{timeAgo(data.worker.adScheduler.lastRun)}</div>
          </div>
          <div>
            <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 4 }}>Son Teslimat</div>
            <div style={{ fontWeight: 600 }}>{timeAgo(data.worker.delivery.lastProcessed)}</div>
          </div>
        </div>
      </div>

      {/* Queue Depths */}
      <div className="card">
        <h3 style={{ marginBottom: 16 }}>Kuyruklar</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>
          {[
            { name: 'Delivery', q: data.queue.delivery },
            { name: 'Ad Post', q: data.queue.adPost },
          ].map(({ name, q }) => (
            <div key={name} style={{ padding: 12, background: '#f9fafb', borderRadius: 8 }}>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{name}</div>
              <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
                <span style={{ color: '#f59e0b' }}>Bekleyen: {q.waiting}</span>
                <span style={{ color: '#3b82f6' }}>Aktif: {q.active}</span>
                <span style={{ color: '#ef4444' }}>Başarısız: {q.failed}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Metrics */}
      <div className="card">
        <h3 style={{ marginBottom: 16 }}>Metrikler</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
          {[
            { label: 'Siparişler', value: data.metrics.ordersCreatedTotal },
            { label: 'Ödemeler (Başarılı)', value: data.metrics.paymentsConfirmedTotal, color: '#22c55e' },
            { label: 'Ödemeler (Başarısız)', value: data.metrics.paymentsFailedTotal, color: '#ef4444' },
            { label: 'Teslimat (Başarılı)', value: data.metrics.deliveriesSuccessTotal, color: '#22c55e' },
            { label: 'Teslimat (Başarısız)', value: data.metrics.deliveriesFailedTotal, color: '#ef4444' },
            { label: 'Kripto Tarama', value: data.metrics.cryptoScansTotal },
            { label: 'Reklam (Başarılı)', value: data.metrics.adPostsSuccessTotal, color: '#22c55e' },
            { label: 'Reklam (Başarısız)', value: data.metrics.adPostsFailedTotal, color: '#ef4444' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ padding: 12, background: '#f9fafb', borderRadius: 8, textAlign: 'center' }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: color || '#1f2937' }}>{value.toLocaleString('tr-TR')}</div>
              <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Failed Deliveries */}
      {data.recentFailedDeliveries.length > 0 && (
        <div className="card">
          <h3 style={{ marginBottom: 16, color: '#ef4444' }}>Son Başarısız Teslimatlar</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Sipariş No</th>
                <th>Durum</th>
                <th>Hata</th>
                <th>Deneme</th>
                <th>Tarih</th>
              </tr>
            </thead>
            <tbody>
              {data.recentFailedDeliveries.map((d) => (
                <tr key={d.orderId}>
                  <td style={{ fontFamily: 'monospace' }}>{d.publicOrderNo}</td>
                  <td><span className="badge badge-error">{d.status}</span></td>
                  <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.message}</td>
                  <td>{d.retryCount}</td>
                  <td>{new Date(d.createdAt).toLocaleString('tr-TR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Recent NEEDS_REVIEW Payments */}
      {data.recentNeedsReviewPayments.length > 0 && (
        <div className="card">
          <h3 style={{ marginBottom: 16, color: '#f59e0b' }}>Son İnceleme Bekleyen Ödemeler</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Sipariş No</th>
                <th>Beklenen</th>
                <th>TX Hash</th>
                <th>Tarih</th>
              </tr>
            </thead>
            <tbody>
              {data.recentNeedsReviewPayments.map((p) => (
                <tr key={p.paymentId}>
                  <td style={{ fontFamily: 'monospace' }}>{p.publicOrderNo}</td>
                  <td>{p.expectedAmount} USDT</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{p.transactionHash || '—'}</td>
                  <td>{new Date(p.updatedAt).toLocaleString('tr-TR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}