import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, RefreshCw, Search, X } from "lucide-react";
import { adminApi } from "../services/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { useDebounce } from "../hooks/useDebounce.js";
import { TableRowsSkeleton } from "../components/Skeleton.jsx";
import { exportToCsv } from "../utils/csv.js";
import {
  fmtDateTime,
  fmtNumber,
  fmtRelativeTime,
  loginMethodLabel,
  loginSourceLabel,
  loginStatusBadge,
} from "../utils/format.js";

export function LoginHistoryPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [source, setSource] = useState("");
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
      const res = await adminApi.listLoginHistory({
        search: debouncedSearch.trim(),
        status,
        method,
        source,
        dateFrom,
        dateTo,
        page,
        limit: 25,
      });
      setItems(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Không tải được lịch sử đăng nhập.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, method, source, dateFrom, dateTo, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportCsv = async () => {
    try {
      const res = await adminApi.listLoginHistory({
        search: debouncedSearch.trim(),
        status,
        method,
        source,
        dateFrom,
        dateTo,
        page: 1,
        limit: 100,
      });
      const rows = res.items || [];
      if (rows.length === 0) {
        toast.info("Không có bản ghi đăng nhập để xuất.");
        return;
      }
      exportToCsv(
        `sliveframes-lich-su-dang-nhap-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { label: "Họ và tên", value: (r) => r.user?.fullName || r.userFullName || "—" },
          { label: "Email", key: "email" },
          { label: "Phương thức", value: (r) => loginMethodLabel(r.method) },
          { label: "Nguồn", value: (r) => loginSourceLabel(r.source) },
          { label: "Trạng thái", value: (r) => loginStatusBadge(r.status).label },
          { label: "Lý do (nếu lỗi)", key: "failReason" },
          { label: "IP", key: "ipAddress" },
          { label: "Thiết bị", key: "deviceName" },
          { label: "Hệ điều hành", key: "osInfo" },
          { label: "Phiên bản App", key: "appVersion" },
          { label: "Thời gian", value: (r) => fmtDateTime(r.createdAt) },
        ],
        rows,
      );
      toast.success(`Đã xuất ${rows.length} lượt đăng nhập ra file CSV.`);
    } catch (err) {
      toast.error(err.message || "Xuất CSV thất bại.");
    }
  };

  const hasDateFilter = Boolean(dateFrom || dateTo);

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Lịch sử đăng nhập</h1>
          <p>Theo dõi chi tiết mọi lượt đăng nhập (thành công, sai mật khẩu/OTP, tài khoản bị khóa), địa chỉ IP và thiết bị.</p>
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
              placeholder="Tìm theo email, tên, địa chỉ IP hoặc tên thiết bị..."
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
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="success">Thành công</option>
              <option value="failed">Thất bại</option>
              <option value="blocked">Bị chặn (Khóa)</option>
            </select>
            <select
              value={method}
              onChange={(e) => {
                setPage(1);
                setMethod(e.target.value);
              }}
            >
              <option value="">Tất cả phương thức</option>
              <option value="password">Mật khẩu</option>
              <option value="otp">OTP Email</option>
              <option value="register">Đăng ký</option>
              <option value="register_otp">Đăng ký OTP</option>
            </select>
            <select
              value={source}
              onChange={(e) => {
                setPage(1);
                setSource(e.target.value);
              }}
            >
              <option value="">Tất cả nguồn</option>
              <option value="desktop">Desktop App</option>
              <option value="admin_web">Admin Web</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>Phương thức / Nguồn</th>
                <th>Thiết bị / Hệ điều hành</th>
                <th>Phiên bản App</th>
                <th>Địa chỉ IP</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {loading && items.length === 0 ? (
                <TableRowsSkeleton cols={7} rows={6} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-cell">Chưa có bản ghi đăng nhập nào phù hợp.</td>
                </tr>
              ) : (
                items.map((lg) => {
                  const badge = loginStatusBadge(lg.status);
                  return (
                    <tr key={lg.id}>
                      <td>
                        {lg.user ? (
                          <Link to={`/users/${lg.user.id}`} className="user-cell-link">
                            <strong>{lg.user.fullName}</strong>
                            <span>{lg.email}</span>
                          </Link>
                        ) : (
                          <div className="user-cell-link">
                            <strong>{lg.userFullName || "Không xác định"}</strong>
                            <span>{lg.email}</span>
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{loginMethodLabel(lg.method)}</strong>
                          <span>{loginSourceLabel(lg.source)}</span>
                        </div>
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{lg.deviceName || "—"}</strong>
                          <span>{lg.osInfo || "—"}</span>
                        </div>
                      </td>
                      <td>{lg.appVersion ? `v${lg.appVersion}` : "—"}</td>
                      <td>{lg.ipAddress || "—"}</td>
                      <td>
                        <span className={`badge ${badge.cls}`}>{badge.label}</span>
                        {lg.failReason ? <div className="sub-muted">{lg.failReason}</div> : null}
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{fmtRelativeTime(lg.createdAt)}</strong>
                          <span>{fmtDateTime(lg.createdAt)}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>Tổng {fmtNumber(pagination.total)} lượt đăng nhập</span>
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
