import React, { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';

interface AdminUser {
  id: string;
  telegramUserId: string;
  username: string | null;
  displayName: string;
  role: 'OWNER' | 'ADMIN' | 'STAFF';
  isActive: boolean;
  createdAt: string;
}

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Sahip',
  ADMIN: 'Admin',
  STAFF: 'Personel',
};

export function AdminsPage() {
  const { admin } = useAuth();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    loadAdmins();
  }, []);

  async function loadAdmins() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/admins', {
        headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
      });
      const data = await res.json();
      setAdmins(data.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }

  async function deactivateAdmin(id: string) {
    if (!confirm('Bu admini deaktive etmek istediğinize emin misiniz?')) return;
    try {
      await fetch(`/api/admin/admins/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
      });
      loadAdmins();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to deactivate');
    }
  }

  const isOwner = admin?.role === 'OWNER';

  if (loading) return <div className="loading-page"><div className="loading-spinner" /></div>;
  if (error) return <div className="empty-state"><p>Hata: {error}</p></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Yönetimi</h1>
          <p className="page-subtitle">Sistem adminlerini yönet</p>
        </div>
        {isOwner && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Yeni Admin</button>
        )}
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Ad</th>
              <th>Telegram ID</th>
              <th>Rol</th>
              <th>Durum</th>
              <th>Oluşturulma</th>
              {isOwner && <th>İşlem</th>}
            </tr>
          </thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id}>
                <td>{a.displayName}</td>
                <td style={{ fontSize: '0.875rem' }}>{a.username ? `@${a.username}` : ''} ({a.telegramUserId})</td>
                <td>
                  <span className={`badge ${a.role === 'OWNER' ? 'accent' : a.role === 'ADMIN' ? 'info' : 'muted'}`}>
                    {ROLE_LABELS[a.role]}
                  </span>
                </td>
                <td>
                  <span className={`badge ${a.isActive ? 'success' : 'muted'}`}>
                    {a.isActive ? 'Aktif' : 'Deaktif'}
                  </span>
                </td>
                <td style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                  {new Date(a.createdAt).toLocaleDateString('tr-TR')}
                </td>
                {isOwner && (
                  <td>
                    {a.isActive && a.role !== 'OWNER' && (
                      <button className="btn btn-ghost btn-sm danger" onClick={() => deactivateAdmin(a.id)}>
                        Deaktive Et
                      </button>
                    )}
                    {a.role === 'OWNER' && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Korunan</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && isOwner && <CreateAdminModal onClose={() => setShowCreate(false)} onCreated={loadAdmins} />}
    </div>
  );
}

function CreateAdminModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [telegramUserId, setTelegramUserId] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'STAFF'>('STAFF');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch('/api/admin/admins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('admin_token')}`,
        },
        body: JSON.stringify({ telegramUserId, username: username || undefined, displayName, role }),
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
      <div className="card" style={{ width: '440px' }}>
        <h3 className="card-title">Yeni Admin Ekle</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">Telegram ID *</label>
            <input className="form-input" value={telegramUserId} onChange={(e) => setTelegramUserId(e.target.value)} required placeholder="123456789" />
          </div>
          <div>
            <label className="form-label">Kullanıcı Adı (opsiyonel)</label>
            <input className="form-input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" />
          </div>
          <div>
            <label className="form-label">Görünür Ad *</label>
            <input className="form-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required placeholder="Admin Name" />
          </div>
          <div>
            <label className="form-label">Rol</label>
            <select className="form-select" value={role} onChange={(e) => setRole(e.target.value as 'ADMIN' | 'STAFF')}>
              <option value="STAFF">Staff</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>İptal</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Ekleniyor...' : 'Ekle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}