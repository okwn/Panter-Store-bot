import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { auth } from '../lib/api';
import '../styles.css';

export function LoginPage() {
  const { login, isDevMode } = useAuth();
  const [token, setToken] = React.useState('');
  const [error, setError] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);

  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setIsLoading(true);
    setError('');
    try {
      const res = await auth.loginWithToken(token.trim());
      login(res.admin, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş başarısız');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <h1>Para Panteri</h1>
          <p>Admin Panel</p>
        </div>
        <h2 className="login-title">Yönetici Girişi</h2>
        <form onSubmit={handleDevLogin}>
          <div className="form-group">
            <label className="form-label">Geliştirici Tokenı</label>
            <input
              type="password"
              className="form-input"
              placeholder={isDevMode ? 'Dev token (varsayılan: dev-admin-token-123)' : 'Token giriniz'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoFocus
            />
            {isDevMode && (
              <p className="form-hint">Geliştirme modu aktif. Varsayılan token kullanılabilir.</p>
            )}
          </div>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn btn-primary w-full" disabled={isLoading}>
            {isLoading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
          </button>
        </form>
      </div>
    </div>
  );
}