import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import { Layout } from "./components/Layout.jsx";
import { ActivitiesPage } from "./pages/ActivitiesPage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { LoginHistoryPage } from "./pages/LoginHistoryPage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { ReleasesPage } from "./pages/ReleasesPage.jsx";
import { SettingsPage } from "./pages/SettingsPage.jsx";
import { UserDetailPage } from "./pages/UserDetailPage.jsx";
import { UsersPage } from "./pages/UsersPage.jsx";
import { VideosPage } from "./pages/VideosPage.jsx";

function RequireAdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="boot-screen">Đang kiểm tra phiên đăng nhập...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicOnlyLogin() {
  const { user, loading } = useAuth();
  if (loading) return <div className="boot-screen">Đang tải...</div>;
  if (user) return <Navigate to="/" replace />;
  return <LoginPage />;
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<PublicOnlyLogin />} />
              <Route
                path="/"
                element={
                  <RequireAdminRoute>
                    <Layout />
                  </RequireAdminRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="users" element={<UsersPage />} />
                <Route path="users/:id" element={<UserDetailPage />} />
                <Route path="logins" element={<LoginHistoryPage />} />
                <Route path="activities" element={<ActivitiesPage />} />
                <Route path="videos" element={<VideosPage />} />
                <Route path="releases" element={<ReleasesPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
