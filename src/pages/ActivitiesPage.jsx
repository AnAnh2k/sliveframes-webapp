import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, RefreshCw, Search, X } from "lucide-react";
import { adminApi } from "../services/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { useDebounce } from "../hooks/useDebounce.js";
import { TableRowsSkeleton } from "../components/Skeleton.jsx";
import { exportToCsv } from "../utils/csv.js";
import { activityTypeLabel, fmtDateTime, fmtNumber, fmtRelativeTime } from "../utils/format.js";

export function ActivitiesPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const debouncedSearch = useDebounce(search, 280);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminApi.listActivities({
        search: debouncedSearch.trim(),
        type,
        dateFrom,
        dateTo,
        page,
        limit: 25,
      });
      setItems(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Không tải được nhật ký hoạt động.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, type, dateFrom, dateTo, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportCsv = async () => {
    try {
      const res = await adminApi.listActivities({
        search: debouncedSearch.trim(),
        type,
        dateFrom,
        dateTo,
        page: 1,
        limit: 100,
      });
      const rows = res.items || [];
      if (rows.length === 0) {
        toast.info("Không có nhật ký hoạt động để xuất.");
        return;
      }
      exportToCsv(
        `sliveframes-hoat-dong-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { label: "Người dùng", value: (r) => r.user?.fullName || "—" },
          { label: "Email", value: (r) => r.user?.email || "—" },
          { label: "Loại sự kiện", value: (r) => activityTypeLabel(r.type) },
          { label: "Hành động", key: "action" },
          { label: "Dự án", key: "projectSlug" },
          { label: "Thiết bị", key: "deviceName" },
          { label: "IP", key: "ipAddress" },
          { label: "Phiên bản App", key: "appVersion" },
          { label: "Thời gian", value: (r) => fmtDateTime(r.createdAt) },
        ],
        rows,
      );
      toast.success(`Đã xuất ${rows.length} hoạt động ra file CSV.`);
    } catch (err) {
      toast.error(err.message || "Xuất CSV thất bại.");
    }
  };

  const hasDateFilter = Boolean(dateFrom || dateTo);

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Nhật ký hoạt động hệ thống</h1>
          <p>Theo dõi mọi thao tác của người dùng trên ứng dụng Desktop (tạo dự án, chạy AI, xuất video) và thao tác quản trị.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-secondary" onClick={handleExportCsv}>
            <Download size={15} />
            <span>Xuất CSV</span>
          </button>
          <button type="button" className="btn-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            <span>Làm mới</span>
          </button>
        </div>
      </header>

      {error ? <div className="alert-error">{error}</div> : null}

      <div className="panel">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Tìm theo tên người dùng, email, hành động hoặc mã dự án..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <div className="toolbar-filters">
            <input
              type="date"
              title="Từ ngày"
              value={dateFrom}
              onChange={(e) => {
                setPage(1);
                setDateFrom(e.target.value);
              }}
            />
            <input
              type="date"
              title="Đến ngày"
              value={dateTo}
              onChange={(e) => {
                setPage(1);
                setDateTo(e.target.value);
              }}
            />
            {hasDateFilter ? (
              <button
                type="button"
                className="btn-secondary small"
                title="Xóa lọc ngày"
                onClick={() => {
                  setPage(1);
                  setDateFrom("");
                  setDateTo("");
                }}
              >
                <X size={14} />
              </button>
            ) : null}
            <select
              value={type}
              onChange={(e) => {
                setPage(1);
                setType(e.target.value);
              }}
            >
              <option value="">Tất cả loại hoạt động</option>
              <option value="login">Đăng nhập</option>
              <option value="project_created">Tạo dự án</option>
              <option value="stage_started">Chạy khâu AI</option>
              <option value="video_started">Bắt đầu xuất MP4</option>
              <option value="video_completed">Xuất xong MP4</option>
              <option value="video_failed">Xuất video lỗi</option>
              <option value="password_changed">Đổi mật khẩu</option>
              <option value="admin_action">Thao tác Admin</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>Loại</th>
                <th>Chi tiết hành động</th>
                <th>Dự án</th>
                <th>Thiết bị / IP</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {loading && items.length === 0 ? (
                <TableRowsSkeleton cols={6} rows={6} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-cell">Chưa có nhật ký hoạt động phù hợp.</td>
                </tr>
              ) : (
                items.map((act) => (
                  <tr key={act.id}>
                    <td>
                      {act.user ? (
                        <Link to={`/users/${act.user.id}`} className="user-cell-link">
                          <strong>{act.user.fullName}</strong>
                          <span>{act.user.email}</span>
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td><span className="badge badge-slate">{activityTypeLabel(act.type)}</span></td>
                    <td><strong>{act.action}</strong></td>
                    <td>{act.projectSlug || "—"}</td>
                    <td>
                      <div className="video-title-cell">
                        <strong>{act.deviceName || "—"}</strong>
                        <span>{act.ipAddress || "—"}{act.appVersion ? ` · v${act.appVersion}` : ""}</span>
                      </div>
                    </td>
                    <td>
                      <div className="video-title-cell">
                        <strong>{fmtRelativeTime(act.createdAt)}</strong>
                        <span>{fmtDateTime(act.createdAt)}</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>Tổng {fmtNumber(pagination.total)} hoạt động</span>
          <div className="pager-btns">
            <button
              type="button"
              className="btn-secondary small"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ‹ Trước
            </button>
            <span>Trang {pagination.page} / {pagination.totalPages}</span>
            <button
              type="button"
              className="btn-secondary small"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Sau ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
