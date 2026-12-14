import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  CloudUpload,
  Database,
  Film,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { adminApi } from "../services/api.js";

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const [health, setHealth] = useState({ status: "checking", dbState: "" });

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await adminApi.health();
        if (!active) return;
        setHealth({
          status: res.dbState === "connected" ? "ok" : "warn",
          dbState: res.dbState || "unknown",
        });
      } catch {
        if (!active) return;
        setHealth({ status: "off", dbState: "offline" });
      }
    };
    checkHealth();
    const timer = setInterval(checkHealth, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) return;
    navigate(`/users?q=${encodeURIComponent(q)}`);
    setMobileMenuOpen(false);
  };

  const dbBadgeText =
    health.status === "ok"
      ? "MongoDB: Đã kết nối"
      : health.dbState === "local-fallback"
        ? "Kho dữ liệu Local (JSON)"
        : health.status === "warn"
          ? `DB: ${health.dbState}`
          : health.status === "checking"
            ? "Đang kiểm tra API..."
            : "API mất kết nối";

  return (
    <div className="admin-shell">
      {mobileMenuOpen ? (
        <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      ) : null}

      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="brand-row">
          <div className="brand-box">
            <div className="brand-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <rect x="1.5" y="1.5" width="21" height="21" rx="5.8" fill="url(#sfGrad)" />
                <path
                  d="M 15.35 8.15 C 14.65 6.75 13.35 6.35 11.85 6.35 C 9.75 6.35 8.45 7.35 8.45 8.95 C 8.45 10.65 9.95 11.35 12.15 11.95 C 14.35 12.55 15.75 13.35 15.75 15.10 C 15.75 16.85 14.25 17.75 11.95 17.75 C 10.30 17.75 9.00 17.15 8.40 15.85"
                  stroke="#FFFFFF"
                  strokeWidth="2.84"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <defs>
                  <linearGradient id="sfGrad" x1="1.5" y1="1.5" x2="22.5" y2="22.5" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#2563EB" />
                    <stop offset="0.5" stopColor="#3B55EB" />
                    <stop offset="1" stopColor="#4F46E5" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div>
              <div className="brand-title">SliveFrames</div>
              <div className="brand-sub">Cổng Quản Trị Admin</div>
            </div>
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav-menu">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <LayoutDashboard size={18} />
            <span>Tổng quan</span>
          </NavLink>
          <NavLink
            to="/users"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <Users size={18} />
            <span>Tài khoản &amp; Hoạt động</span>
          </NavLink>
          <NavLink
            to="/logins"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <History size={18} />
            <span>Lịch sử đăng nhập</span>
          </NavLink>
          <NavLink
            to="/activities"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <Activity size={18} />
            <span>Nhật ký hoạt động</span>
          </NavLink>
          <NavLink
            to="/videos"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <Film size={18} />
            <span>Lịch sử tạo video</span>
          </NavLink>
          <NavLink
            to="/releases"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <CloudUpload size={18} />
            <span>Cấu hình &amp; Cập nhật App</span>
          </NavLink>
          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <Settings size={18} />
            <span>Hệ thống &amp; Kết nối</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="admin-profile">
            <div className="admin-avatar">
              <ShieldCheck size={18} />
            </div>
            <div className="admin-meta">
              <div className="admin-name">{user?.fullName || "Admin"}</div>
              <div className="admin-email">{user?.email || ""}</div>
            </div>
          </div>
          <button type="button" className="btn-logout" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu"
            >
              <Menu size={19} />
            </button>
            <form className="quick-search-form" onSubmit={handleQuickSearch}>
              <Search size={15} />
              <input
                type="text"
                placeholder="Tìm nhanh tài khoản theo tên hoặc email (Enter)..."
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
              />
            </form>
          </div>

          <div className="topbar-right">
            <NavLink to="/settings" className={`health-pill health-${health.status}`} title="Xem cấu hình kết nối DB & API">
              <Database size={14} />
              <span className="health-dot" />
              <span>{dbBadgeText}</span>
            </NavLink>

            <button
              type="button"
              className="theme-toggle-btn"
              onClick={toggleTheme}
              title={theme === "dark" ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
              aria-label="Đổi giao diện Sáng/Tối"
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
