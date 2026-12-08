import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, RefreshCw, Search, X } from "lucide-react";
import { adminApi } from "../services/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { useDebounce } from "../hooks/useDebounce.js";
import { TableRowsSkeleton } from "../components/Skeleton.jsx";
import { exportToCsv } from "../utils/csv.js";
import { agentLabel, fmtDateTime, fmtDuration, fmtNumber, qualityLabel, statusBadgeMeta } from "../utils/format.js";

export function VideosPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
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
      const res = await adminApi.listVideos({
        search: debouncedSearch.trim(),
        status,
        dateFrom,
        dateTo,
        page,
        limit: 20,
      });
      setItems(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Không tải được lịch sử video.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, dateFrom, dateTo, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportCsv = async () => {
    try {
      const res = await adminApi.listVideos({
        search: debouncedSearch.trim(),
        status,
        dateFrom,
        dateTo,
        page: 1,
        limit: 100,
      });
      const rows = res.items || [];
      if (rows.length === 0) {
        toast.info("Không có lịch sử video phù hợp để xuất.");
        return;
      }
      exportToCsv(
        `sliveframes-lich-su-video-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { label: "Người tạo", value: (r) => r.user?.fullName || "—" },
          { label: "Email", value: (r) => r.user?.email || "—" },
          { label: "Tên video", key: "title" },
          { label: "Mã dự án", key: "projectSlug" },
          { label: "Công cụ AI", value: (r) => agentLabel(r.agentId) },
          { label: "Model", key: "model" },
          { label: "Khung hình", key: "aspectRatio" },
          { label: "Chất lượng", value: (r) => qualityLabel(r.quality) },
          { label: "Thời lượng (giây)", key: "durationSec" },
          { label: "Token AI", key: "totalTokens" },
          { label: "Thiết bị", key: "deviceName" },
          { label: "Phiên bản App", key: "appVersion" },
          { label: "Trạng thái", value: (r) => statusBadgeMeta(r.status).label },
          { label: "Thông báo lỗi", key: "errorMessage" },
          { label: "Thời gian", value: (r) => fmtDateTime(r.createdAt) },
        ],
        rows,
      );
      toast.success(`Đã xuất ${rows.length} bản ghi video ra file CSV.`);
    } catch (err) {
      toast.error(err.message || "Xuất CSV thất bại.");
    }
  };

  const hasDateFilter = Boolean(dateFrom || dateTo);

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Lịch sử tạo video toàn hệ thống</h1>
          <p>Tra cứu mọi lượt xuất video MP4, công cụ AI, model và thiết bị từ toàn bộ tài khoản người dùng.</p>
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
              placeholder="Tìm theo tên video, mã dự án, công cụ AI hoặc tên/email tài khoản..."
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
              <option value="completed">Hoàn thành</option>
              <option value="failed">Lỗi / Hủy</option>
              <option value="started">Đang xử lý</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>Tên video / Dự án</th>
                <th>Công cụ AI / Model</th>
                <th>Định dạng</th>
                <th>Thời lượng</th>
                <th>Token AI</th>
                <th>Thiết bị / App</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {loading && items.length === 0 ? (
                <TableRowsSkeleton cols={9} rows={6} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-cell">
                    Không có bản ghi video phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((v) => {
                  const badge = statusBadgeMeta(v.status);
                  return (
                    <tr key={v.id}>
                      <td>
                        {v.user ? (
                          <Link to={`/users/${v.user.id}`} className="user-cell-link">
                            <strong>{v.user.fullName}</strong>
                            <span>{v.user.email}</span>
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{v.title}</strong>
                          {v.projectSlug ? <span>{v.projectSlug}</span> : null}
                          {v.errorMessage ? (
                            <span className="err-inline" title={v.errorMessage}>
                              {v.errorMessage}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{agentLabel(v.agentId)}</strong>
                          <span>
                            {v.model || "—"}
                            {v.sceneCount ? ` · ${v.sceneCount} cảnh` : ""}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{v.aspectRatio || "16:9"}</strong>
                          <span>{qualityLabel(v.quality)}</span>
                        </div>
                      </td>
                      <td>{fmtDuration(v.durationSec)}</td>
                      <td>{fmtNumber(v.totalTokens)}</td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{v.deviceName || "—"}</strong>
                          <span>{v.appVersion ? `v${v.appVersion}` : "—"}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${badge.cls}`} title={v.errorMessage || ""}>
                          {badge.label}
                        </span>
                      </td>
                      <td>{fmtDateTime(v.createdAt)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>Tổng {fmtNumber(pagination.total)} video</span>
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
