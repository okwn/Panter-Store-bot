import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductEditorPage } from './pages/ProductEditorPage';
import { OrdersPage } from './pages/OrdersPage';
import { CustomersPage } from './pages/CustomersPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { GroupsPage } from './pages/GroupsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { AdLogsPage } from './pages/AdLogsPage';
import { PaymentsReviewPage } from './pages/PaymentsReviewPage';
import { SystemStatusPage } from './pages/SystemStatusPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { AdminsPage } from './pages/AdminsPage';
function ProtectedRoute({ children }) {
    const { admin, isLoading } = useAuth();
    if (isLoading)
        return _jsx("div", { className: "loading-page", children: _jsx("div", { className: "loading-spinner" }) });
    if (!admin)
        return _jsx(Navigate, { to: "/login", replace: true });
    return _jsx(_Fragment, { children: children });
}
function AppRoutes() {
    const { admin } = useAuth();
    return (_jsxs(Routes, { children: [_jsx(Route, { path: "/login", element: admin ? _jsx(Navigate, { to: "/", replace: true }) : _jsx(LoginPage, {}) }), _jsxs(Route, { path: "/", element: _jsx(ProtectedRoute, { children: _jsx(Layout, {}) }), children: [_jsx(Route, { index: true, element: _jsx(DashboardPage, {}) }), _jsx(Route, { path: "products", element: _jsx(ProductsPage, {}) }), _jsx(Route, { path: "products/:id", element: _jsx(ProductEditorPage, {}) }), _jsx(Route, { path: "products/new", element: _jsx(ProductEditorPage, {}) }), _jsx(Route, { path: "orders", element: _jsx(OrdersPage, {}) }), _jsx(Route, { path: "customers", element: _jsx(CustomersPage, {}) }), _jsx(Route, { path: "campaigns", element: _jsx(CampaignsPage, {}) }), _jsx(Route, { path: "groups", element: _jsx(GroupsPage, {}) }), _jsx(Route, { path: "settings", element: _jsx(SettingsPage, {}) }), _jsx(Route, { path: "audit-logs", element: _jsx(AuditLogsPage, {}) }), _jsx(Route, { path: "ad-logs", element: _jsx(AdLogsPage, {}) }), _jsx(Route, { path: "payments-review", element: _jsx(PaymentsReviewPage, {}) }), _jsx(Route, { path: "system-status", element: _jsx(SystemStatusPage, {}) }), _jsx(Route, { path: "incidents", element: _jsx(IncidentsPage, {}) }), _jsx(Route, { path: "admins", element: _jsx(AdminsPage, {}) })] }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/", replace: true }) })] }));
}
export default function App() {
    return (_jsx(BrowserRouter, { children: _jsx(AuthProvider, { children: _jsx(AppRoutes, {}) }) }));
}
