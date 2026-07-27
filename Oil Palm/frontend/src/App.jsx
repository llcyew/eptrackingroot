import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/Dashboard';
import InventoryPage from './pages/Inventory';
import BuyItemPage from './pages/BuyItem';
import StockMovementPage from './pages/StockMovement';
import SeedlingsPage from './pages/Seedlings';
import SeedlingAnalyticalChartPage from './pages/SeedlingAnalyticalChart';
import FieldsPage from './pages/Fields';
import RegisterMasterPage from './pages/RegisterMaster';
import LogsPage from './pages/Logs';
import SettingsPage from './pages/Settings';
import { ErrorBoundary } from './components/ErrorBoundary';
import React, { useEffect } from 'react';
import { useModuleStore } from './store/moduleStore';
import axios from 'axios';

const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (adminOnly && user?.role !== 'admin') return <Navigate to="/" replace />;
  return children;
};

const ModuleRoute = ({ children, moduleName, moduleKey, permission = 'view' }) => {
  const { user, canAccess } = useAuthStore();
  const { isModuleEnabled } = useModuleStore();

  if (!user) return <Navigate to="/login" replace />;
  const moduleEnabled = moduleName ? isModuleEnabled(moduleName) : true;
  if (!moduleEnabled || !canAccess(moduleKey, permission)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

function App() {
  const { isAuthenticated, updateUser, logout } = useAuthStore();
  const { fetchModules } = useModuleStore();

  useEffect(() => {
    if (!isAuthenticated) return;

    const bootstrapSession = async () => {
      try {
        const [meRes] = await Promise.all([
          axios.get('/api/auth/me'),
          fetchModules()
        ]);
        updateUser(meRes.data);
      } catch (err) {
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          logout();
        }
      }
    };

    bootstrapSession();
  }, [isAuthenticated, fetchModules, logout, updateUser]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={!isAuthenticated ? <LoginPage /> : <Navigate to="/" />} />
          
          <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/inventory" element={<ModuleRoute moduleName="Inventory Management" moduleKey="inventory"><InventoryPage /></ModuleRoute>} />
            <Route path="/buy" element={<ModuleRoute moduleName="Stock Movements" moduleKey="stock_movement"><BuyItemPage /></ModuleRoute>} />
            <Route path="/stock" element={<ModuleRoute moduleName="Stock Movements" moduleKey="stock_movement"><StockMovementPage /></ModuleRoute>} />
            <Route path="/seedlings" element={<ModuleRoute moduleName="Seedling Tracking" moduleKey="seedling_tracking"><SeedlingsPage /></ModuleRoute>} />
            <Route path="/seedling-analytical-chart" element={<ModuleRoute moduleName="Seedling Tracking" moduleKey="seedling_tracking"><SeedlingAnalyticalChartPage /></ModuleRoute>} />
            <Route path="/fields" element={<ModuleRoute moduleName="Field Management" moduleKey="field_management"><FieldsPage /></ModuleRoute>} />
            <Route path="/registers" element={<ModuleRoute moduleKey="register_master"><RegisterMasterPage /></ModuleRoute>} />
            <Route path="/logs" element={<ProtectedRoute adminOnly><LogsPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute adminOnly><SettingsPage /></ProtectedRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
