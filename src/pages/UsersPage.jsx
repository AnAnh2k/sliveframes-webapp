import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Download,
  Eye,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import { adminApi } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useDebounce } from "../hooks/useDebounce.js";
import { ConfirmModal } from "../components/ConfirmModal.jsx";
import { TableRowsSkeleton } from "../components/Skeleton.jsx";
import { exportToCsv } from "../utils/csv.js";
import { fmtDateTime, fmtDuration, fmtNumber, fmtRelativeTime, getInitials } from "../utils/format.js";

export function UsersPage() {
  const { user: currentAdmin } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activityFilter, setActivityFilter] = useState(() => searchParams.get("activity") || "");
  const [sort, setSort] = useState(() => searchParams.get("sort") || "last_active");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const debouncedSearch = useDebounce(search, 280);

  // Modals state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "user",
    videoQuota: "",
    notes: "",
  });
  const [editModalUser, setEditModalUser] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    email: "",
    role: "user",
    videoQuota: "",
    notes: "",
  });
  const [quotaModalUser, setQuotaModalUser] = useState(null);
  const [quotaInput, setQuotaInput] = useState("");
  const [pwdModalUser, setPwdModalUser] = useState(null);
  const [pwdInput, setPwdInput] = useState("");
  const [confirmState, setConfirmState] = useState(null);
  const [savingAction, setSavingAction] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam !== null && qParam !== search) {
      setSearch(qParam);
      setPage(1);
    }
    const sortParam = searchParams.get("sort");
    if (sortParam && sortParam !== sort) {
      setSort(sortParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminApi.listUsers({
        search: debouncedSearch.trim(),
        status: statusFilter,
        role: roleFilter,
        activity: activityFilter,
        sort,
        page,
        limit: 15,
      });
      setItems(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Không tải được danh sách tài khoản.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, roleFilter, activityFilter, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportCsv = async () => {
    try {
      const res = await adminApi.listUsers({
        search: debouncedSearch.trim(),
        status: statusFilter,
        role: roleFilter,
        activity: activityFilter,
        sort,
        page: 1,
        limit: 100,
      });
      const rows = res.items || [];
      if (rows.length === 0) {
        toast.info("Không có dữ liệu tài khoản để xuất.");
        return;
      }
      exportToCsv(
        `sliveframes-tai-khoan-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { label: "Họ và tên", key: "fullName" },
          { label: "Email", key: "email" },
          { label: "Vai trò", value: (r) => (r.role === "admin" ? "Admin" : "Người dùng") },
          { label: "Trạng thái Online", value: (r) => (r.isOnline ? "Đang Online" : "Ngoại tuyến") },
          { label: "Hoạt động gần nhất", value: (r) => fmtDateTime(r.lastActiveAt || r.lastLoginAt) },
          { label: "Hành động gần nhất", key: "lastActiveAction" },
          { label: "Đăng nhập gần nhất", value: (r) => fmtDateTime(r.lastLoginAt) },
          { label: "Số lần đăng nhập", key: "loginCount" },
          { label: "Thiết bị", key: "lastHostname" },
          { label: "Phiên bản App", key: "lastAppVersion" },
          { label: "IP gần nhất", key: "lastIp" },
          { label: "Số video hoàn thành", key: "videoCount" },
          { label: "Số lượt lỗi", key: "failedVideos" },
          { label: "Hạn mức", value: (r) => (r.videoQuota === null || r.videoQuota === undefined ? "Không giới hạn" : r.videoQuota) },
          { label: "Tổng thời lượng (giây)", key: "totalDurationSec" },
          { label: "Token AI đã dùng", key: "totalTokens" },
          { label: "Trạng thái tài khoản", value: (r) => (r.status === "locked" ? "Đã khóa" : "Hoạt động") },
          { label: "Ghi chú", key: "notes" },
          { label: "Ngày đăng ký", value: (r) => fmtDateTime(r.createdAt) },
        ],
        rows,
      );
      toast.success(`Đã xuất ${rows.length} tài khoản ra file CSV.`);
    } catch (err) {
      toast.error(err.message || "Xuất CSV thất bại.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSavingAction(true);
    try {
      const quota = createForm.videoQuota.trim() === "" ? null : Number.parseInt(createForm.videoQuota.trim(), 10);
      await adminApi.createUser({
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        role: createForm.role,
        videoQuota: quota,
        notes: createForm.notes.trim(),
      });
      toast.success(`Đã tạo tài khoản ${createForm.email.trim()}`);
      setCreateOpen(false);
      setCreateForm({ fullName: "", email: "", password: "", role: "user", videoQuota: "", notes: "" });
      await load();
    } catch (err) {
      toast.error(err.message || "Không tạo được tài khoản.");
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editModalUser) return;
    setSavingAction(true);
    try {
      const quota = editForm.videoQuota.trim() === "" ? null : Number.parseInt(editForm.videoQuota.trim(), 10);
      await adminApi.updateUser(editModalUser.id, {
        fullName: editForm.fullName.trim(),
        email: editForm.email.trim(),
        role: editForm.role,
        videoQuota: quota,
        notes: editForm.notes.trim(),
      });
      toast.success(`Đã cập nhật thông tin tài khoản ${editForm.email.trim()}`);
      setEditModalUser(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Không cập nhật được thông tin.");
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveQuota = async (e) => {
    e.preventDefault();
    if (!quotaModalUser) return;
    setSavingAction(true);
    try {
      const val = quotaInput.trim() === "" ? null : Number.parseInt(quotaInput.trim(), 10);
      await adminApi.updateUserQuota(quotaModalUser.id, val);
      toast.success(`Đã cập nhật hạn mức cho ${quotaModalUser.fullName}`);
      setQuotaModalUser(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Không cập nhật được hạn mức.");
    } finally {
      setSavingAction(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!pwdModalUser) return;
    setSavingAction(true);
    try {
      await adminApi.resetUserPassword(pwdModalUser.id, pwdInput);
      toast.success(`Đã đặt lại mật khẩu cho ${pwdModalUser.email}`);
      setPwdModalUser(null);
      setPwdInput("");
    } catch (err) {
      toast.error(err.message || "Không đặt lại được mật khẩu.");
    } finally {
      setSavingAction(false);
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setSavingAction(true);
    try {
      if (confirmState.type === "status") {
        await adminApi.updateUserStatus(confirmState.user.id, confirmState.nextStatus);
        toast.success(
          confirmState.nextStatus === "locked"
            ? `Đã khóa tài khoản ${confirmState.user.email}`
            : `Đã mở khóa tài khoản ${confirmState.user.email}`,
        );
      } else if (confirmState.type === "delete") {
        await adminApi.deleteUser(confirmState.user.id);
        toast.success(`Đã xóa tài khoản ${confirmState.user.email}`);
      }
      setConfirmState(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Thao tác thất bại.");
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Quản lý Tài khoản &amp; Hoạt động</h1>
          <p>Theo dõi thời điểm hoạt động gần nhất, thiết bị, lượt đăng nhập, số video đã tạo và cấp quyền/hạn mức từng tài khoản.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={15} />
            <span>Tạo tài khoản</span>
          </button>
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
              placeholder="Tìm theo tên, email, tên máy, IP hoặc ghi chú..."
              value={search}
              onChange={(e) => {
                const v = e.target.value;
                setPage(1);
                setSearch(v);
                if (searchParams.has("q")) setSearchParams({});
              }}
            />
          </div>
          <div className="toolbar-filters">
            <select
              value={activityFilter}
              onChange={(e) => {
                setPage(1);
                setActivityFilter(e.target.value);
              }}
            >
              <option value="">Mọi mức hoạt động</option>
              <option value="online">Đang Online (5 phút)</option>
              <option value="today">Hoạt động hôm nay</option>
              <option value="7d">Hoạt động 7 ngày</option>
              <option value="inactive_7d">Không hoạt động &gt; 7 ngày</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="locked">Đã khóa</option>
            </select>
            <select
              value={roleFilter}
              onChange={(e) => {
                setPage(1);
                setRoleFilter(e.target.value);
              }}
            >
              <option value="">Tất cả vai trò</option>
              <option value="user">Người dùng</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
            >
              <option value="last_active">Hoạt động gần nhất</option>
              <option value="last_login">Đăng nhập gần nhất</option>
              <option value="videos_desc">Tạo nhiều video nhất</option>
              <option value="logins_desc">Đăng nhập nhiều nhất</option>
              <option value="last_video">Tạo video gần nhất</option>
              <option value="newest">Đăng ký mới nhất</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>Hoạt động gần nhất</th>
                <th>Đăng nhập &amp; Thiết bị</th>
                <th>Số video đã tạo</th>
                <th>Trạng thái</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading && items.length === 0 ? (
                <TableRowsSkeleton cols={6} rows={6} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    Không tìm thấy tài khoản phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((u) => {
                  const hasQuota = u.videoQuota !== null && u.videoQuota !== undefined;
                  const quotaPct =
                    hasQuota && u.videoQuota > 0
                      ? Math.min(100, Math.round((u.videoCount / u.videoQuota) * 100))
                      : 0;
                  const isSelf = String(u.id) === String(currentAdmin?.id);
                  const activeRef = u.lastActiveAt || u.lastLoginAt;

                  return (
                    <tr key={u.id}>
                      <td>
                        <Link to={`/users/${u.id}`} className="user-row-cell">
                          <div className="avatar-wrap-dot">
                            <div className="avatar-circle small">{getInitials(u.fullName)}</div>
                            <span
                              className={`online-dot ${u.isOnline ? "online" : "offline"}`}
                              title={u.isOnline ? "Đang Online" : "Ngoại tuyến"}
                            />
                          </div>
                          <div className="user-cell-link">
                            <div className="inline-badges">
                              <strong>{u.fullName}</strong>
                              <span className={`badge mini ${u.role === "admin" ? "badge-indigo" : "badge-slate"}`}>
                                {u.role === "admin" ? "Admin" : "User"}
                              </span>
                            </div>
                            <span>{u.email}</span>
                            {u.notes ? <span className="note-inline">{u.notes}</span> : null}
                          </div>
                        </Link>
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>
                            {u.isOnline ? (
                              <span className="online-text">● Đang Online</span>
                            ) : (
                              fmtRelativeTime(activeRef)
                            )}
                          </strong>
                          <span>{u.lastActiveAction || (activeRef ? fmtDateTime(activeRef) : "Chưa hoạt động")}</span>
                        </div>
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>
                            {fmtDateTime(u.lastLoginAt)} ({fmtNumber(u.loginCount || 0)} lần)
                          </strong>
                          <span>
                            {u.lastHostname || "—"}
                            {u.lastAppVersion ? ` · v${u.lastAppVersion}` : ""}
                            {u.lastIp ? ` · ${u.lastIp}` : ""}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="video-count-stack">
                          <div className="video-count-pill">
                            <strong>{fmtNumber(u.videoCount)}</strong>
                            <span>
                              {hasQuota ? `/ ${fmtNumber(u.videoQuota)} giới hạn` : "video"} · {fmtDuration(u.totalDurationSec)}
                            </span>
                          </div>
                          {hasQuota && u.videoQuota > 0 ? (
                            <div className="progress-track thin" style={{ width: 130 }}>
                              <div
                                className={`progress-fill ${quotaPct >= 100 ? "tone-red" : quotaPct >= 80 ? "tone-amber" : "tone-blue"}`}
                                style={{ width: `${Math.max(4, quotaPct)}%` }}
                              />
                            </div>
                          ) : null}
                          {u.failedVideos > 0 ? (
                            <div className="sub-muted">{fmtNumber(u.failedVideos)} lượt lỗi</div>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${u.status === "locked" ? "badge-red" : "badge-green"}`}>
                          {u.status === "locked" ? "Đã khóa" : "Hoạt động"}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="action-group">
                          <Link to={`/users/${u.id}`} className="btn-icon" title="Xem hồ sơ chi tiết 360°">
                            <Eye size={15} />
                          </Link>
                          <button
                            type="button"
                            className="btn-icon"
                            title="Sửa thông tin & Ghi chú"
                            onClick={() => {
                              setEditModalUser(u);
                              setEditForm({
                                fullName: u.fullName || "",
                                email: u.email || "",
                                role: u.role || "user",
                                videoQuota: hasQuota ? String(u.videoQuota) : "",
                                notes: u.notes || "",
                              });
                            }}
                            disabled={savingAction}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            title="Đặt hạn mức số video"
                            onClick={() => {
                              setQuotaModalUser(u);
                              setQuotaInput(hasQuota ? String(u.videoQuota) : "");
                            }}
                            disabled={savingAction}
                          >
                            <SlidersHorizontal size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            title="Đặt lại mật khẩu"
                            onClick={() => {
                              setPwdModalUser(u);
                              setPwdInput("");
                            }}
                            disabled={savingAction}
                          >
                            <KeyRound size={15} />
                          </button>
                          <button
                            type="button"
                            className={`btn-icon ${u.status === "locked" ? "tone-green" : "tone-red"}`}
                            title={u.status === "locked" ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                            disabled={savingAction || (isSelf && u.status !== "locked")}
                            onClick={() => {
                              const nextStatus = u.status === "locked" ? "active" : "locked";
                              setConfirmState({
                                type: "status",
                                user: u,
                                nextStatus,
                                tone: nextStatus === "locked" ? "danger" : "primary",
                                title: nextStatus === "locked" ? "Khóa tài khoản?" : "Mở khóa tài khoản?",
                                description:
                                  nextStatus === "locked"
                                    ? `Khóa tài khoản "${u.email}"? Người dùng sẽ không thể đăng nhập hoặc xuất video mới.`
                                    : `Mở khóa để "${u.email}" tiếp tục đăng nhập và tạo video?`,
                                confirmLabel: nextStatus === "locked" ? "Khóa tài khoản" : "Mở khóa",
                              });
                            }}
                          >
                            {u.status === "locked" ? <Unlock size={15} /> : <Lock size={15} />}
                          </button>
                          <button
                            type="button"
                            className="btn-icon tone-red"
                            title="Xóa tài khoản"
                            disabled={savingAction || isSelf}
                            onClick={() =>
                              setConfirmState({
                                type: "delete",
                                user: u,
                                tone: "danger",
                                title: "Xóa vĩnh viễn tài khoản?",
                                description: `Xóa tài khoản "${u.email}" cùng toàn bộ lịch sử video & đăng nhập? Hành động này không thể hoàn tác.`,
                                confirmLabel: "Xóa vĩnh viễn",
                              })
                            }
                          >
                            <Trash2 size={15} />
                          </button>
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
          <span>Tổng {fmtNumber(pagination.total)} tài khoản</span>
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

      {/* Modal tạo tài khoản mới */}
      {createOpen ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={() => setCreateOpen(false)}>
          <form className="modal-card" onSubmit={handleCreateUser} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Tạo tài khoản mới</h3>
              <button type="button" className="icon-close" onClick={() => setCreateOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <label className="field-label">
              <span>Họ và tên</span>
              <input
                type="text"
                required
                minLength={2}
                placeholder="VD: Nguyễn Văn A"
                value={createForm.fullName}
                onChange={(e) => setCreateForm((f) => ({ ...f, fullName: e.target.value }))}
              />
            </label>
            <label className="field-label">
              <span>Email</span>
              <input
                type="email"
                required
                placeholder="user@sliveframes.vn"
                value={createForm.email}
                onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
              />
            </label>
            <label className="field-label">
              <span>Mật khẩu (tối thiểu 6 ký tự)</span>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={createForm.password}
                onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
              />
            </label>
            <div className="modal-two-col">
              <label className="field-label">
                <span>Vai trò</span>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value }))}
                >
                  <option value="user">Người dùng</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              <label className="field-label">
                <span>Hạn mức video (tùy chọn)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Không giới hạn"
                  value={createForm.videoQuota}
                  onChange={(e) => setCreateForm((f) => ({ ...f, videoQuota: e.target.value }))}
                />
              </label>
            </div>
            <label className="field-label">
              <span>Ghi chú quản trị (tùy chọn)</span>
              <input
                type="text"
                placeholder="VD: Khách hàng gói Pro / Phòng Marketing"
                value={createForm.notes}
                onChange={(e) => setCreateForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>
                Hủy
              </button>
              <button type="submit" className="btn-primary" disabled={savingAction}>
                {savingAction ? "Đang tạo..." : "Tạo tài khoản"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal sửa thông tin tài khoản */}
      {editModalUser ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={() => setEditModalUser(null)}>
          <form className="modal-card" onSubmit={handleSaveEditUser} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Chỉnh sửa tài khoản</h3>
              <button type="button" className="icon-close" onClick={() => setEditModalUser(null)}>
                <X size={16} />
              </button>
            </div>
            <label className="field-label">
              <span>Họ và tên</span>
              <input
                type="text"
                required
                minLength={2}
                value={editForm.fullName}
                onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
              />
            </label>
            <label className="field-label">
              <span>Email</span>
              <input
                type="email"
                required
                value={editForm.email}
                onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
              />
            </label>
            <div className="modal-two-col">
              <label className="field-label">
                <span>Vai trò</span>
                <select
                  value={editForm.role}
                  disabled={String(editModalUser.id) === String(currentAdmin?.id)}
                  onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                >
                  <option value="user">Người dùng</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              <label className="field-label">
                <span>Hạn mức video</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Không giới hạn"
                  value={editForm.videoQuota}
                  onChange={(e) => setEditForm((f) => ({ ...f, videoQuota: e.target.value }))}
                />
              </label>
            </div>
            <label className="field-label">
              <span>Ghi chú quản trị</span>
              <input
                type="text"
                placeholder="Ghi chú nội bộ về người dùng này..."
                value={editForm.notes}
                onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setEditModalUser(null)}>
                Hủy
              </button>
              <button type="submit" className="btn-primary" disabled={savingAction}>
                {savingAction ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal đặt hạn mức */}
      {quotaModalUser ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={() => setQuotaModalUser(null)}>
          <form className="modal-card" onSubmit={handleSaveQuota} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Đặt hạn mức video</h3>
              <button type="button" className="icon-close" onClick={() => setQuotaModalUser(null)}>
                <X size={16} />
              </button>
            </div>
            <p className="modal-sub">
              Tài khoản: <strong>{quotaModalUser.fullName}</strong> ({quotaModalUser.email})
            </p>
            <label className="field-label">
              <span>Giới hạn tối đa số video được tạo (để trống = không giới hạn)</span>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="VD: 50 hoặc để trống"
                value={quotaInput}
                onChange={(e) => setQuotaInput(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setQuotaModalUser(null)}>
                Hủy
              </button>
              <button type="submit" className="btn-primary" disabled={savingAction}>
                {savingAction ? "Đang lưu..." : "Lưu hạn mức"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal đặt lại mật khẩu */}
      {pwdModalUser ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={() => setPwdModalUser(null)}>
          <form className="modal-card" onSubmit={handleSavePassword} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Đặt lại mật khẩu</h3>
              <button type="button" className="icon-close" onClick={() => setPwdModalUser(null)}>
                <X size={16} />
              </button>
            </div>
            <p className="modal-sub">
              Tài khoản: <strong>{pwdModalUser.fullName}</strong> ({pwdModalUser.email})
            </p>
            <label className="field-label">
              <span>Mật khẩu mới (tối thiểu 6 ký tự)</span>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Nhập mật khẩu mới"
                value={pwdInput}
                onChange={(e) => setPwdInput(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setPwdModalUser(null)}>
                Hủy
              </button>
              <button type="submit" className="btn-primary" disabled={savingAction}>
                {savingAction ? "Đang lưu..." : "Cập nhật mật khẩu"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "Xác nhận"}
        tone={confirmState?.tone || "primary"}
        loading={savingAction}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
