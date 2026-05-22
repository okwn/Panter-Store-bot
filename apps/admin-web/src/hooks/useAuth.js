import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useContext, useState, useEffect } from 'react';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const [admin, setAdmin] = useState(null);
    const [token, setToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    // Check if dev mode (check if ADMIN_DEV_TOKEN env is accessible via a public endpoint)
    const isDevMode = import.meta.env['DEV'];
    useEffect(() => {
        // Restore session from localStorage
        const savedToken = localStorage.getItem('admin_token');
        const savedAdmin = localStorage.getItem('admin_user');
        if (savedToken && savedAdmin) {
            try {
                setToken(savedToken);
                setAdmin(JSON.parse(savedAdmin));
            }
            catch {
                localStorage.removeItem('admin_token');
                localStorage.removeItem('admin_user');
            }
        }
        setIsLoading(false);
    }, []);
    const login = (adminData, tokenValue) => {
        setAdmin(adminData);
        setToken(tokenValue);
        localStorage.setItem('admin_token', tokenValue);
        localStorage.setItem('admin_user', JSON.stringify(adminData));
    };
    const logout = () => {
        setAdmin(null);
        setToken(null);
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
    };
    return (_jsx(AuthContext.Provider, { value: { admin, token, isLoading, isDevMode, login, logout }, children: children }));
}
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx)
        throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
