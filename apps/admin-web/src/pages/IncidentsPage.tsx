import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Açık',
  IN_PROGRESS: 'İşlemde',
  RESOLVED: 'Çözüldü',
  ESCALATED: 'Sevk Edildi',
};

const TYPE_LABELS: Record<string, string> = {
  FAILED_DELIVERY: 'Başarısız Teslimat',
  PAYMENT_AMBIGUOUS: 'Belirsiz Ödeme',
  PAYMENT_DISPUTE: 'Ödeme Uyuşmazlığı',
  REFUND_REQUEST: 'İade Talebi',
  ABUSE_REPORT: 'Kötüye Kullanım',
  SYSTEM_ERROR: 'Sistem Hatası',
  OTHER: 'Diğer',
};

const SEVERITY_COLORS: Record<string, string> = {
  LOW: 'success',
  MEDIUM: 'warning',
  HIGH: 'danger',
  CRITICAL: 'danger',
};

interface Incident {
  id: string;
  type: string;
  severity: string;
  status: string;
  notes: string | null;
  orderId: string | null;
  paymentId: string | null;
  customerId: string | null;
  createdAt: string;
  resolvedAt: string | null;
  order?: { id: string; publicOrderNo: string } | null;
  customer?: { id: string; firstName: string; telegramUserId: string } | null;
  admin?: { id: string; displayName: string } | null;
}

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    loadIncidents();
  }, [filterStatus]);

  async function loadIncidents() {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (filterStatus) params.status = filterStatus;
      const query = new URLSearchParams(params).toString();
      const res = await fetch(`/api/admin/incidents${query ? `?${query}` : ''}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
      });
      const data = await res.json();
      setIncidents(data.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }

  async function resolveIncident(id: string) {
    try {
      await fetch(`/api/admin/incidents/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('admin_token')}`,
        },
        body: JSON.stringify({ status: 'RESOLVED' }),
      });
      loadIncidents();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to resolve');
    }
  }

  if (loading) return <div className="loading-page"><div className="loading-spinner" /></div>;
  if (error) return <div className="empty-state"><p>Hata: {error}</p></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Olaylar</h1>
          <p className="page-subtitle">Sistem olayları ve incident takibi</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Yeni Olay</button>
      </div>

      <div style={{ marginBottom: '16px' }}>
        <select
          className="form-select"
          style={{ width: '200px' }}
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">Tüm Durumlar</option>
          <option value="OPEN">Açık</option>
          <option value="IN_PROGRESS">İşlemde</option>
          <option value="RESOLVED">Çözüldü</option>
          <option value="ESCALATED">Sevk Edildi</option>
        </select>
      </div>

      {incidents.length === 0 ? (
        <div className="empty-state">
          <p>Henüz kayıtlı olay yok.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Tip</th>
                <th>Şiddet</th>
                <th>Durum</th>
                <th>Sipariş</th>
                <th>Müşteri</th>
                <th>Notlar</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((inc) => (
                <tr key={inc.id}>
                  <td style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                    {new Date(inc.createdAt).toLocaleString('tr-TR')}
                  </td>
                  <td>{TYPE_LABELS[inc.type] || inc.type}</td>
                  <td>
                    <span className={`badge ${SEVERITY_COLORS[inc.severity] || 'muted'}`}>
                      {inc.severity}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${inc.status === 'RESOLVED' ? 'success' : inc.status === 'OPEN' ? 'warning' : 'info'}`}>
                      {STATUS_LABELS[inc.status] || inc.status}
                    </span>
                  </td>
                  <td>
                    {inc.order ? (
                      <Link to={`/orders`} style={{ fontSize: '0.875rem' }}>{inc.order.publicOrderNo}</Link>
                    ) : '—'}
                  </td>
                  <td style={{ fontSize: '0.875rem' }}>
                    {inc.customer ? `${inc.customer.firstName} (${inc.customer.telegramUserId})` : '—'}
                  </td>
                  <td style={{ fontSize: '0.875rem', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {inc.notes || '—'}
                  </td>
                  <td>
                    {inc.status !== 'RESOLVED' && (
                      <button className="btn btn-ghost btn-sm" onClick={() => resolveIncident(inc.id)}>
                        Çöz
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && <CreateIncidentModal onClose={() => setShowCreate(false)} onCreated={loadIncidents} />}
    </div>
  );
}

function CreateIncidentModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [type, setType] = useState('FAILED_DELIVERY');
  const [severity, setSeverity] = useState('MEDIUM');
  const [notes, setNotes] = useState('');
  const [orderId, setOrderId] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch('/api/admin/incidents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('admin_token')}`,
        },
        body: JSON.stringify({ type, severity, notes, orderId: orderId || undefined }),
      });
      onCreated();
      onClose();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to create');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
    }}>
      <div className="card" style={{ width: '480px', maxHeight: '90vh', overflow: 'auto' }}>
        <h3 className="card-title">Yeni Olay Oluştur</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">Tip</label>
            <select className="form-select" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="FAILED_DELIVERY">Başarısız Teslimat</option>
              <option value="PAYMENT_AMBIGUOUS">Belirsiz Ödeme</option>
              <option value="PAYMENT_DISPUTE">Ödeme Uyuşmazlığı</option>
              <option value="REFUND_REQUEST">İade Talebi</option>
              <option value="ABUSE_REPORT">Kötüye Kullanım</option>
              <option value="SYSTEM_ERROR">Sistem Hatası</option>
              <option value="OTHER">Diğer</option>
            </select>
          </div>
          <div>
            <label className="form-label">Şiddet</label>
            <select className="form-select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <div>
            <label className="form-label">Sipariş ID (opsiyonel)</label>
            <input className="form-input" value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="order ID" />
          </div>
          <div>
            <label className="form-label">Notlar</label>
            <textarea className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>İptal</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Oluşturuluyor...' : 'Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}