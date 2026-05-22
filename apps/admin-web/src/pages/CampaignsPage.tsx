import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { campaigns as campaignsApi, groups as groupsApi } from '../lib/api';

interface Campaign {
  id: string;
  name: string;
  mode: string;
  isActive: boolean;
  intervalMinutes: number;
  messageTemplate: string;
  buttonText: string;
  lastRunAt: string | null;
  group: { title: string };
  product: { title: string } | null;
}

interface Campaign {
  id: string;
  name: string;
  mode: string;
  isActive: boolean;
  intervalMinutes: number;
  messageTemplate: string;
  buttonText: string;
  lastRunAt: string | null;
  group: { title: string };
  product: { title: string } | null;
}

interface Group {
  id: string;
  title: string;
}

export function CampaignsPage() {
  const [items, setItems] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);

  const load = () => {
    setLoading(true);
    setError(null);
    campaignsApi.list().then((r) => setItems(r.data as Campaign[])).catch((e: Error) => {
      console.error(e);
      setError(e.message || 'Kampanyalar yüklenemedi');
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toggle = async (id: string, isActive: boolean) => {
    if (isActive) await campaignsApi.pause(id);
    else await campaignsApi.resume(id);
    load();
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Reklam Kampanyaları</h1>
          <p className="page-subtitle">{items.length} kampanya</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Yeni Kampanya</button>
      </div>

      {error && <div className="empty-state" style={{ padding: '20px' }}><p style={{ color: 'var(--danger)' }}>Hata: {error}</p></div>}

      <div className="table-container">
        <table className="table">
          <thead><tr><th>Kampanya</th><th>Grup</th><th>Mod</th><th>Durum</th><th>Aralık</th><th>Son Çalışma</th><th></th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="text-center"><div className="loading-spinner" style={{ margin: '0 auto' }} /></td></tr>
              : items.length === 0 ? <tr><td colSpan={8} className="empty-state"><p>Henüz kampanya yok</p><Link to="#" onClick={(e) => { e.preventDefault(); setShowModal(true); }} className="btn btn-primary btn-sm" style={{ marginTop: '12px', display: 'inline-flex' }}>Kampanya Oluştur</Link></td></tr>
              : items.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 500 }}>{c.name}</td>
                  <td>{c.group?.title || '-'}</td>
                  <td><span className="badge muted">{c.mode}</span></td>
                  <td><span className={`badge ${c.isActive ? 'success' : 'muted'}`}>{c.isActive ? 'Aktif' : 'Duraklatıldı'}</span></td>
                  <td>{c.intervalMinutes} dk</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.lastRunAt ? new Date(c.lastRunAt).toLocaleString('tr-TR') : '-'}</td>
                  <td>
                    <button className="btn btn-ghost btn-sm" onClick={() => toggle(c.id, c.isActive)}>{c.isActive ? 'Duraklat' : 'Aktive Et'}</button>
                    <button className="btn btn-ghost btn-sm" style={{ marginLeft: '4px' }} onClick={() => campaignsApi.test(c.id)}>Test</button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}