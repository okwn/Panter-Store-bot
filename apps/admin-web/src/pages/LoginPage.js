import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { auth } from '../lib/api';
import '../styles.css';
export function LoginPage() {
    const { login, isDevMode } = useAuth();
    const [token, setToken] = React.useState('');
    const [error, setError] = React.useState('');
    const [isLoading, setIsLoading] = React.useState(false);
    const handleDevLogin = async (e) => {
        e.preventDefault();
        if (!token.trim())
            return;
        setIsLoading(true);
        setError('');
        try {
            const res = await auth.loginWithToken(token.trim());
            login(res.admin, res.token);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Giriş başarısız');
        }
        finally {
            setIsLoading(false);
        }
    };
    return (_jsx("div", { className: "login-page", children: _jsxs("div", { className: "login-card", children: [_jsxs("div", { className: "login-logo", children: [_jsx("h1", { children: "Para Panteri" }), _jsx("p", { children: "Admin Panel" })] }), _jsx("h2", { className: "login-title", children: "Y\u00F6netici Giri\u015Fi" }), _jsxs("form", { onSubmit: handleDevLogin, children: [_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Geli\u015Ftirici Token\u0131" }), _jsx("input", { type: "password", className: "form-input", placeholder: isDevMode ? 'Dev token (varsayılan: dev-admin-token-123)' : 'Token giriniz', value: token, onChange: (e) => setToken(e.target.value), autoFocus: true }), isDevMode && (_jsx("p", { className: "form-hint", children: "Geli\u015Ftirme modu aktif. Varsay\u0131lan token kullan\u0131labilir." }))] }), error && _jsx("p", { className: "form-error", children: error }), _jsx("button", { type: "submit", className: "btn btn-primary w-full", disabled: isLoading, children: isLoading ? 'Giriş yapılıyor...' : 'Giriş Yap' })] })] }) }));
}
