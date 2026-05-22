import React, { useEffect, useState } from 'react';
import { paymentsReview } from '../lib/api';

interface ReviewPayment {
  id: string;
  orderId: string;
  publicOrderNo: string;
  productTitle: string | null;
  customerName: string | null;
  customerTelegramId: string | null;
  expectedAmount: string;
  paidAmount: string | null;
  currency: string;
  transactionHash: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CryptoTransaction {
  id: string;
  txHash: string;
  fromAddress: string;
  toAddress: string;
  amount: string;
  timestamp: string;
  confirmations: number | null;
  matchedPaymentId: string | null;
}

const fmt = (n: string | null, c: string) => {
  if (n === null || n === undefined) return '-';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: c }).format(Number(n));
};

const diff = (paid: string | null, expected: string, currency: string) => {
  if (!paid) return null;
  const d = Number(paid) - Number(expected);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency }).format(d);
};

const statusLabel = (note: string | null) => {
  if (!note) return '⚠️ İNCELEME GEREKIYOR';
  if (note.startsWith('UNDERPAID')) return '💸 EKSİK ÖDEME';
  if (note.startsWith('OVERPAID')) return '💰 FAZLA ÖDEME';
  if (note.startsWith('AMBIGUOUS')) return '❓ BELIRSİZ';
  return '⚠️ İNCELEME GEREKIYOR';
};

const statusClass = (note: string | null) => {
  if (!note) return 'warning';
  if (note.startsWith('UNDERPAID')) return 'danger';
  if (note.startsWith('OVERPAID')) return 'accent';
  if (note.startsWith('AMBIGUOUS')) return 'warning';
  return 'warning';
};

export function PaymentsReviewPage() {
  const [payments, setPayments] = useState<ReviewPayment[]>([]);
  const [transactions, setTransactions] = useState<CryptoTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReviewPayment | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [actionResult, setActionResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, t] = await Promise.all([
        paymentsReview.list() as Promise<{ data: ReviewPayment[] }>,
        paymentsReview.transactions(20) as Promise<{ data: CryptoTransaction[] }>,
      ]);
      setPayments(p.data);
      setTransactions(t.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Yükleme hatası');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleAction = async () => {
    if (!selected || !actionReason.trim() || !actionType) return;
    setActionLoading(selected.id);
    setActionResult(null);
    try {
      if (actionType === 'approve') {
        await paymentsReview.approve(selected.id, actionReason.trim());
        setActionResult({ type: 'success', message: 'Ödeme onaylandı ve teslimat başlatıldı.' });
      } else {
        await paymentsReview.reject(selected.id, actionReason.trim());
        setActionResult({ type: 'success', message: 'Ödeme reddedildi.' });
      }
      setActionReason('');
      setActionType(null);
      setSelected(null);
      load();
    } catch (e: unknown) {
      setActionResult({ type: 'error', message: e instanceof Error ? e.message : 'İşlem başarısız' });
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Ödeme İnceleme</h1>
        <p className="page-subtitle">Kripto ödemelerde tutarsızlıkları inceleyin ve yönetin</p>
      </div>

      {error && <div className="empty-state" style={{ padding: '20px' }}><p style={{ color: 'var(--danger)' }}>Hata: {error}</p></div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 420px', gap: '24px' }}>
        {/* Left: list */}
        <div>
          <div className="card" style={{ marginBottom: '16px' }}>
            <h3 className="card-title" style={{ marginBottom: '12px' }}>
              İnceleme Bekleyen Ödemeler ({payments.length})
            </h3>
            {loading ? (
              <div className="loading-spinner" style={{ margin: '20px auto' }} />
            ) : payments.length === 0 ? (
              <div className="empty-state">
                <p>İnceleme bekleyen ödeme yok.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {payments.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => { setSelected(p); setActionReason(''); setActionType(null); setActionResult(null); }}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      border: `1px solid ${selected?.id === p.id ? 'var(--accent)' : 'var(--border)'}`,
                      background: selected?.id === p.id ? 'var(--accent-dim)' : 'var(--surface-2)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: 'var(--accent)' }}>
                        {p.publicOrderNo}
                      </span>
                      <span className={`badge ${statusClass(p.reviewNote)}`}>{statusLabel(p.reviewNote)}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {p.productTitle || 'Ürün'} • {p.customerName || 'Müşteri'}
                    </div>
                    <div style={{ display: 'flex', gap: '12px', fontSize: '0.8rem', marginTop: '4px' }}>
                      <span>Beklenen: <b>{fmt(p.expectedAmount, p.currency)}</b></span>
                      {p.paidAmount && (
                        <span style={{ color: Number(p.paidAmount) > Number(p.expectedAmount) ? 'var(--success)' : 'var(--danger)' }}>
                          Ödenen: <b>{fmt(p.paidAmount, p.currency)}</b>
                        </span>
                      )}
                      {p.paidAmount && (
                        <span style={{ color: 'var(--text-muted)' }}>
                          Fark: <b>{diff(p.paidAmount, p.expectedAmount, p.currency)}</b>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent transactions */}
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '12px' }}>Son Kripto İşlemler</h3>
            {transactions.length === 0 ? (
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>Henüz işlem yok.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {transactions.slice(0, 10).map((tx) => (
                  <div key={tx.id} style={{ fontSize: '0.75rem', padding: '8px', background: 'var(--surface-2)', borderRadius: '6px', fontFamily: 'monospace' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                      <span style={{ color: tx.matchedPaymentId ? 'var(--success)' : 'var(--text-muted)' }}>
                        {tx.matchedPaymentId ? '✓' : '○'} {Number(tx.amount).toFixed(2)} USDT
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>{tx.confirmations ?? 0} conf</span>
                    </div>
                    <div style={{ color: 'var(--text-muted)', wordBreak: 'break-all', fontSize: '0.7rem' }}>
                      {tx.txHash.slice(0, 12)}...{tx.txHash.slice(-6)}
                    </div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.65rem', marginTop: '2px' }}>
                      {new Date(tx.timestamp).toLocaleString('tr-TR')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: detail / action panel */}
        <div className="card" style={{ position: 'sticky', top: 0 }}>
          <h3 className="card-title" style={{ marginBottom: '16px' }}>Ödeme Detayı</h3>
          {!selected ? (
            <p className="text-muted" style={{ fontSize: '0.875rem' }}>İncelemek için bir ödeme seçin.</p>
          ) : (
            <div>
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontFamily: 'monospace', fontSize: '1.1rem', color: 'var(--accent)', marginBottom: '8px' }}>
                  {selected.publicOrderNo}
                </div>
                <span className={`badge ${statusClass(selected.reviewNote)}`}>{statusLabel(selected.reviewNote)}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.875rem', marginBottom: '16px' }}>
                <div><span className="text-muted">Müşteri:</span> {selected.customerName || '-'}</div>
                <div><span className="text-muted">Telegram:</span> {selected.customerTelegramId || '-'}</div>
                <div><span className="text-muted">Ürün:</span> {selected.productTitle || '-'}</div>
                <div><span className="text-muted">Beklenen:</span> {fmt(selected.expectedAmount, selected.currency)}</div>
                {selected.paidAmount && (
                  <>
                    <div><span className="text-muted">Ödenen:</span> <span style={{ color: 'var(--success)' }}>{fmt(selected.paidAmount, selected.currency)}</span></div>
                    <div><span className="text-muted">Fark:</span> <b style={{ color: Number(selected.paidAmount) > Number(selected.expectedAmount) ? 'var(--success)' : 'var(--danger)' }}>{diff(selected.paidAmount, selected.expectedAmount, selected.currency)}</b></div>
                  </>
                )}
                <div><span className="text-muted">Tarih:</span> {new Date(selected.createdAt).toLocaleString('tr-TR')}</div>
              </div>

              {selected.reviewNote && (
                <div style={{ marginBottom: '16px', padding: '10px', background: 'var(--surface-2)', borderRadius: '6px', fontSize: '0.8rem', wordBreak: 'break-word' }}>
                  <div style={{ fontWeight: 600, marginBottom: '4px', color: 'var(--text-muted)' }}>Not:</div>
                  <div>{selected.reviewNote}</div>
                </div>
              )}

              {selected.transactionHash && (
                <div style={{ marginBottom: '16px', fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', padding: '8px', background: 'var(--surface-2)', borderRadius: '6px' }}>
                  <span className="text-muted">TX: </span>{selected.transactionHash}
                </div>
              )}

              {/* Action buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {!actionType && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setActionType('approve')}>
                      Onayla
                    </button>
                    <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => setActionType('reject')}>
                      Reddet
                    </button>
                  </div>
                )}

                {actionType && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: actionType === 'approve' ? 'var(--success)' : 'var(--danger)' }}>
                      {actionType === 'approve' ? '✅ Onayla' : '❌ Reddet'} — Sebep gereklidir
                    </div>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      placeholder={`${actionType === 'approve' ? 'Onay sebebini' : 'Ret sebebini'} yazın...`}
                      value={actionReason}
                      onChange={(e) => setActionReason(e.target.value)}
                      style={{ fontSize: '0.875rem' }}
                    />
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        className={`btn ${actionType === 'approve' ? 'btn-primary' : 'btn-danger'}`}
                        style={{ flex: 1 }}
                        disabled={!actionReason.trim() || actionLoading === selected.id}
                        onClick={handleAction}
                      >
                        {actionLoading === selected.id ? 'İşleniyor...' : actionType === 'approve' ? 'Onayla ve Teslimatı Başlat' : 'Reddet'}
                      </button>
                      <button className="btn btn-ghost" onClick={() => { setActionType(null); setActionReason(''); }}>
                        İptal
                      </button>
                    </div>
                  </div>
                )}

                {actionResult && (
                  <div style={{
                    padding: '10px',
                    borderRadius: '6px',
                    fontSize: '0.875rem',
                    background: actionResult.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    color: actionResult.type === 'success' ? 'var(--success)' : 'var(--danger)',
                  }}>
                    {actionResult.message}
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