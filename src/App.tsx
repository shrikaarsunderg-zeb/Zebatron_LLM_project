import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ApiKeysPage } from './components/api-keys/ApiKeysPage';
import { AuthPage } from './components/auth/AuthPage';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { DocsPage } from './components/docs/DocsPage';
import { HomePage } from './components/home/HomePage';
import { AppShell } from './components/layout/AppShell';
import { PlaygroundPage } from './components/playground/PlaygroundPage';
import { AuthProvider, useAuth } from './context/AuthContext';

const ProtectedConsole: React.FC = () => {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/docs" element={<DocsPage />} />
        <Route path="/playground" element={<PlaygroundPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/api-keys" element={<ApiKeysPage />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </AppShell>
  );
};

const AuthRoute: React.FC = () => {
  const { user } = useAuth();
  if (user) {
    return <Navigate to="/home" replace />;
  }
  return <AuthPage />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthRoute />} />
          <Route path="/signup" element={<AuthRoute />} />
          <Route path="/*" element={<ProtectedConsole />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
