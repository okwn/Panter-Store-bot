import React, { useEffect, useState } from 'react';
import { groups as groupsApi } from '../lib/api';

interface Group {
  id: string;
  title: string;
  username: string | null;
  chatId: string;
  isActive: boolean;
  createdAt: string;
  _count: { adCampaigns: number };
  adCampaigns: { id: string; name: string }[];
}

export function GroupsPage() {
  const [items, setItems] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => groupsApi.list().then((r) => setItems(r.data as Group[])).catch((e: Error) => {
    console.error(e);
    setError(e.message || 'Gruplar yüklenemedi');
  }).finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const toggle = async (id: string, isActive: boolean) => {
    await groupsApi.update(id, { isActive: !isActive });
    load();
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Gruplar</h1>
        <p className="page-subtitle">{items.length} grup</p>
      </div>

      {error && <div className="empty-state" style={{ padding: '20px' }}><p style={{ color: 'var(--danger)' }}>Hata: {error}</p></div>}

      <div className="table-container">
        <table className="table">
          <thead><tr><th>Grup</th><th>Kullanıcı Adı</th><th>Durum</th><th>Kampanyalar</th><th>Eklenme</th><th></th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="text-center"><div className="loading-spinner" style={{ margin: '0 auto' }} /></td></tr>
              : items.length === 0 ? <tr><td colSpan={6} className="empty-state"><p>Henüz grup eklenmemiş</p></td></tr>
              : items.map((g) => (
                <tr key={g.id}>
                  <td style={{ fontWeight: 500 }}>{g.title}</td>
                  <td>{g.username ? `@${g.username}` : '-'}</td>
                  <td><span className={`badge ${g.isActive ? 'success' : 'muted'}`}>{g.isActive ? 'Aktif' : 'Pasif'}</span></td>
                  <td>{g._count.adCampaigns}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(g.createdAt).toLocaleDateString('tr-TR')}</td>
                  <td><button className="btn btn-ghost btn-sm" onClick={() => toggle(g.id, g.isActive)}>{g.isActive ? 'Pasifleştir' : 'Aktive Et'}</button></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}