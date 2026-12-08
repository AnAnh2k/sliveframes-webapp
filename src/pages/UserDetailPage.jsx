import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Film,
  History,
  KeyRound,
  Lock,
  Monitor,
  Pencil,
  Shield,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import { adminApi } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { StatCard } from "../components/StatCard.jsx";
import { ConfirmModal } from "../components/ConfirmModal.jsx";
import { StatGridSkeleton, TableRowsSkeleton } from "../components/Skeleton.jsx";
import { exportToCsv } from "../utils/csv.js";
import {
  activityTypeLabel,
  agentLabel,
  fmtDateTime,
  fmtDuration,
  fmtNumber,
  fmtRelativeTime,
  getInitials,
  loginMethodLabel,
  loginSourceLabel,
  loginStatusBadge,
  qualityLabel,
  statusBadgeMeta,
} from "../utils/format.js";

export function UserDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentAdmin } = useAuth();
  const toast = useToast();

  const [detail, setDetail] = useState(null);
  const [videosData, setVideosData] = useState(null);
  const [loginsData, setLoginsData] = useState(null);
  const [activitiesData, setActivitiesData] = useState(null);

  const [activeTab, setActiveTab] = useState("videos");
  const [statusFilter, setStatusFilter] = useState("");
  const [videoPage, setVideoPage] = useState(1);
  const [loginPage, setLoginPage] = useState(1);
  const [actPage, setActPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ fullName: "", email: "", notes: "" });
  const [quotaOpen, setQuotaOpen] = useState(false);
  const [quotaInput, setQuotaInput] = useState("");
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdInput, setPwdInput] = useState("");
  const [confirmState, setConfirmState] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detRes, vidRes, logRes, actRes] = await Promise.all([
        adminApi.getUserDetail(id),
        adminApi.getUserVideos(id, { page: videoPage, limit: 15, status: statusFilter }),
        adminApi.listLoginHistory({ userId: id, page: loginPage, limit: 15 }),
        adminApi.listActivities({ userId: id, page: actPage, limit: 15 }),
      ]);
      setDetail(detRes);
      setVideosData(vidRes);
      setLoginsData(logRes);
      setActivitiesData(actRes);
    } catch (err) {
      setError(err.message || "Không tải được thông tin tài khoản.");
    } finally {
      setLoading(false);
    }
  }, [id, videoPage, statusFilter, loginPage, actPage]);

  useEffect(() => {
    load();
  }, [load]);

  const user = detail?.user || videosData?.user;
  const stats = detail?.stats || videosData?.stats || {};
  const videoPagination = videosData?.pagination || { page: 1, totalPages: 1, total: 0 };
  const loginPagination = loginsData?.pagination || { page: 1, totalPages: 1, total: 0 };
  const actPagination = activitiesData?.pagination || { page: 1, totalPages: 1, total: 0 };
  const isSelf = user && String(user.id) === String(currentAdmin?.id);

  const finishedCount = Number(stats.completedVideos || 0) + Number(stats.failedVideos || 0);
  const successRate = finishedCount > 0 ? Math.round((Number(stats.completedVideos || 0) / finishedCount) * 100) : 100;

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await adminApi.updateUser(user.id, {
        fullName: editForm.fullName.trim(),
        email: editForm.email.trim(),
        notes: editForm.notes.trim(),
      });
      toast.success("Đã cập nhật thông tin tài khoản.");
      setEditOpen(false);
      await load();
    } catch (err) {
      toast.error(err.message || "Cập nhật thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveQuota = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const val = quotaInput.trim() === "" ? null : Number.parseInt(quotaInput.trim(), 10);
      await adminApi.updateUserQuota(user.id, val);
      toast.success("Đã cập nhật hạn mức video.");
      setQuotaOpen(false);
      await load();
    } catch (err) {
      toast.error(err.message || "Không cập nhật được hạn mức.");
    } finally {
      setSaving(false);
    }
  };

  const handleSavePwd = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await adminApi.resetUserPassword(user.id, pwdInput);
      toast.success("Đã đặt lại mật khẩu thành công.");
      setPwdOpen(false);
      setPwdInput("");
    } catch (err) {
      toast.error(err.message || "Không đặt lại được mật khẩu.");
    } finally {
      setSaving(false);
    }
  };

  const handleExportUserVideos = async () => {
    if (!user) return;
    try {
      const res = await adminApi.getUserVideos(user.id, { page: 1, limit: 100, status: statusFilter });
      const rows = res.items || [];
      if (rows.length === 0) {
        toast.info("Tài khoản này chưa có video để xuất.");
        return;
      }
      exportToCsv(
        `sliveframes-videos-${user.email.split("@")[0]}-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          { label: "Tên video", key: "title" },
          { label: "Mã dự án", key: "projectSlug" },
          { label: "Công cụ AI", value: (r) => agentLabel(r.agentId) },
          { label: "Model", key: "model" },
          { label: "Khung hình", key: "aspectRatio" },
          { label: "Chất lượng", value: (r) => qualityLabel(r.quality) },
          { label: "Thời lượng (giây)", key: "durationSec" },
          { label: "Token AI", key: "totalTokens" },
          { label: "Trạng thái", value: (r) => statusBadgeMeta(r.status).label },
          { label: "Lỗi (nếu có)", key: "errorMessage" },
          { label: "Thời gian tạo", value: (r) => fmtDateTime(r.createdAt) },
        ],
        rows,
      );
      toast.success(`Đã xuất ${rows.length} video của ${user.fullName}.`);
    } catch (err) {
      toast.error(err.message || "Xuất CSV thất bại.");
    }
  };

  const executeConfirm = async () => {
    if (!confirmState || !user) return;
    setSaving(true);
    try {
      if (confirmState.type === "status") {
        await adminApi.updateUserStatus(user.id, confirmState.nextStatus);
        toast.success(confirmState.nextStatus === "locked" ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.");
        setConfirmState(null);
        await load();
      } else if (confirmState.type === "role") {
        await adminApi.updateUserRole(user.id, confirmState.nextRole);
        toast.success(`Đã đổi vai trò sang ${confirmState.nextRole === "admin" ? "Admin" : "Người dùng"}.`);
        setConfirmState(null);
        await load();
      } else if (confirmState.type === "delete") {
        await adminApi.deleteUser(user.id);
        toast.success("Đã xóa tài khoản.");
        navigate("/users", { replace: true });
      }
    } catch (err) {
      toast.error(err.message || "Thao tác thất bại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="breadcrumb-row">
        <Link to="/users" className="btn-secondary small">
          <ArrowLeft size={15} />
          <span>Quay lại danh sách tài khoản</span>
        </Link>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}

      {loading && !user ? (
        <StatGridSkeleton count={4} />
      ) : user ? (
        <>
          <header className="page-header user-detail-head">
            <div className="user-detail-identity">
              <div className="avatar-wrap-dot">
                <div className="avatar-circle large">{getInitials(user.fullName)}</div>
                <span className={`online-dot large ${user.isOnline ? "online" : "offline"}`} />
              </div>
              <div>
                <div className="title-badges">
                  <h1>{user.fullName}</h1>
                  {user.isOnline ? <span className="badge badge-green">Đang Online</span> : null}
                  <span className={`badge ${user.status === "locked" ? "badge-red" : "badge-green"}`}>
                    {user.status === "locked" ? "Đã khóa" : "Hoạt động"}
                  </span>
                  <span className={`badge ${user.role === "admin" ? "badge-indigo" : "badge-slate"}`}>
                    {user.role === "admin" ? "Admin" : "Người dùng"}
                  </span>
                </div>
                <p>
                  {user.email} · Đăng ký: {fmtDateTime(user.createdAt)} · Đăng nhập gần nhất:{" "}
                  {fmtDateTime(user.lastLoginAt)} ({fmtNumber(user.loginCount || 0)} lần)
                </p>
                {user.notes ? <p className="note-inline">Ghi chú: {user.notes}</p> : null}
              </div>
            </div>

            <div className="header-actions">
              <button
                type="button"
                className="btn-secondary small"
                onClick={() => {
                  setEditForm({
                    fullName: user.fullName || "",
                    email: user.email || "",
                    notes: user.notes || "",
                  });
                  setEditOpen(true);
                }}
              >
                <Pencil size={14} />
                <span>Sửa thông tin</span>
              </button>
              <button
                type="button"
                className="btn-secondary small"
                onClick={() => {
                  setQuotaInput(
                    user.videoQuota === null || user.videoQuota === undefined ? "" : String(user.videoQuota),
                  );
                  setQuotaOpen(true);
                }}
              >
                <SlidersHorizontal size={14} />
                <span>Hạn mức</span>
              </button>
              <button
                type="button"
                className="btn-secondary small"
                onClick={() => {
                  setPwdInput("");
                  setPwdOpen(true);
                }}
              >
                <KeyRound size={14} />
                <span>Đổi mật khẩu</span>
              </button>
              {!isSelf ? (
                <button
                  type="button"
                  className="btn-secondary small"
                  onClick={() => {
                    const nextRole = user.role === "admin" ? "user" : "admin";
                    setConfirmState({
                      type: "role",
                      nextRole,
                      tone: "primary",
                      title: nextRole === "admin" ? "Cấp quyền Admin?" : "Hạ xuống Người dùng?",
                      description:
                        nextRole === "admin"
                          ? `Cho phép "${user.email}" truy cập cổng quản trị Admin?`
                          : `Thu hồi quyền Admin của "${user.email}"?`,
                      confirmLabel: "Xác nhận",
                    });
                  }}
                >
                  <Shield size={14} />
                  <span>{user.role === "admin" ? "Hạ quyền User" : "Nâng Admin"}</span>
                </button>
              ) : null}
              {!isSelf ? (
                <button
                  type="button"
                  className="btn-secondary small"
                  onClick={() => {
                    const nextStatus = user.status === "locked" ? "active" : "locked";
                    setConfirmState({
                      type: "status",
                      nextStatus,
                      tone: nextStatus === "locked" ? "danger" : "primary",
                      title: nextStatus === "locked" ? "Khóa tài khoản?" : "Mở khóa tài khoản?",
                      description:
                        nextStatus === "locked"
                          ? `Khóa tài khoản "${user.email}"?`
                          : `Mở khóa tài khoản "${user.email}"?`,
                      confirmLabel: nextStatus === "locked" ? "Khóa" : "Mở khóa",
                    });
                  }}
                >
                  {user.status === "locked" ? <Unlock size={14} /> : <Lock size={14} />}
                  <span>{user.status === "locked" ? "Mở khóa" : "Khóa"}</span>
                </button>
              ) : null}
              {!isSelf ? (
                <button
                  type="button"
                  className="btn-danger small"
                  onClick={() =>
                    setConfirmState({
                      type: "delete",
                      tone: "danger",
                      title: "Xóa vĩnh viễn tài khoản?",
                      description: `Xóa "${user.email}" và toàn bộ lịch sử tạo video, đăng nhập? Không thể hoàn tác.`,
                      confirmLabel: "Xóa tài khoản",
                    })
                  }
                >
                  <Trash2 size={14} />
                  <span>Xóa</span>
                </button>
              ) : null}
            </div>
          </header>

          <section className="stats-grid">
            <StatCard
              title="Video đã hoàn thành"
              value={fmtNumber(stats.completedVideos)}
              trend={`${successRate}% đạt`}
              subtitle={
                user.videoQuota !== null && user.videoQuota !== undefined
                  ? `Hạn mức: ${fmtNumber(user.videoQuota)} video`
                  : "Không giới hạn"
              }
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              title="Tổng lượt tạo & Thời lượng"
              value={fmtNumber(stats.totalAttempts)}
              subtitle={`${fmtNumber(stats.failedVideos)} lỗi · ${fmtDuration(stats.totalDurationSec)}`}
              icon={Film}
              tone="blue"
            />
            <StatCard
              title="Hoạt động gần nhất"
              value={user.isOnline ? "Đang Online" : fmtRelativeTime(user.lastActiveAt || user.lastLoginAt)}
              subtitle={user.lastActiveAction || fmtDateTime(user.lastActiveAt)}
              icon={Clock}
              tone="indigo"
            />
            <StatCard
              title="Thiết bị & Token AI"
              value={user.lastHostname || "—"}
              subtitle={`${user.lastAppVersion ? `v${user.lastAppVersion}` : "—"} · ${user.lastIp || "—"} · ${fmtNumber(stats.totalTokens)} tok`}
              icon={user.lastHostname ? Monitor : Cpu}
              tone="amber"
            />
          </section>

          <div className="detail-tabs">
            <button
              type="button"
              className={`detail-tab-btn ${activeTab === "videos" ? "active" : ""}`}
              onClick={() => setActiveTab("videos")}
            >
              <Film size={15} />
              <span>Video đã tạo ({fmtNumber(videoPagination.total)})</span>
            </button>
            <button
              type="button"
              className={`detail-tab-btn ${activeTab === "logins" ? "active" : ""}`}
              onClick={() => setActiveTab("logins")}
            >
              <History size={15} />
              <span>Lịch sử đăng nhập ({fmtNumber(loginPagination.total)})</span>
            </button>
            <button
              type="button"
              className={`detail-tab-btn ${activeTab === "activities" ? "active" : ""}`}
              onClick={() => setActiveTab("activities")}
            >
              <Activity size={15} />
              <span>Nhật ký hoạt động ({fmtNumber(actPagination.total)})</span>
            </button>
          </div>

          {activeTab === "videos" ? (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Lịch sử video đã tạo</h2>
                  <p>Danh sách từng video được tạo bởi {user.fullName}</p>
                </div>
                <div className="panel-head-right">
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setVideoPage(1);
                      setStatusFilter(e.target.value);
                    }}
                  >
                    <option value="">Tất cả trạng thái</option>
                    <option value="completed">Hoàn thành</option>
                    <option value="failed">Lỗi / Hủy</option>
                    <option value="started">Đang xử lý</option>
                  </select>
                  <button type="button" className="btn-secondary small" onClick={handleExportUserVideos}>
                    <Download size={14} />
                    <span>Xuất CSV</span>
                  </button>
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tên video / Dự án</th>
                      <th>Công cụ AI</th>
                      <th>Khung hình</th>
                      <th>Chất lượng</th>
                      <th>Thời lượng</th>
                      <th>Token AI</th>
                      <th>Trạng thái</th>
                      <th>Thời gian tạo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && !(videosData?.items || []).length ? (
                      <TableRowsSkeleton cols={8} rows={5} />
                    ) : (videosData?.items || []).length === 0 ? (
                      <tr>
                        <td colSpan={8} className="empty-cell">
                          Tài khoản này chưa tạo video nào.
                        </td>
                      </tr>
                    ) : (
                      videosData.items.map((v) => {
                        const badge = statusBadgeMeta(v.status);
                        return (
                          <tr key={v.id}>
                            <td>
                              <div className="video-title-cell">
                                <strong>{v.title}</strong>
                                {v.projectSlug ? <span>{v.projectSlug}</span> : null}
                                {v.errorMessage ? <span className="err-inline">{v.errorMessage}</span> : null}
                              </div>
                            </td>
                            <td>
                              <div className="video-title-cell">
                                <strong>{agentLabel(v.agentId)}</strong>
                                <span>{v.model || (v.sceneCount ? `${v.sceneCount} cảnh` : "—")}</span>
                              </div>
                            </td>
                            <td>{v.aspectRatio || "16:9"}</td>
                            <td>{qualityLabel(v.quality)}</td>
                            <td>{fmtDuration(v.durationSec)}</td>
                            <td>{fmtNumber(v.totalTokens)}</td>
                            <td><span className={`badge ${badge.cls}`}>{badge.label}</span></td>
                            <td>{fmtDateTime(v.createdAt)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span>Tổng {fmtNumber(videoPagination.total)} video</span>
                <div className="pager-btns">
                  <button
                    type="button"
                    className="btn-secondary small"
                    disabled={videoPage <= 1}
                    onClick={() => setVideoPage((p) => Math.max(1, p - 1))}
                  >
                    ‹ Trước
                  </button>
                  <span>Trang {videoPagination.page} / {videoPagination.totalPages}</span>
                  <button
                    type="button"
                    className="btn-secondary small"
                    disabled={videoPage >= videoPagination.totalPages}
                    onClick={() => setVideoPage((p) => p + 1)}
                  >
                    Sau ›
                  </button>
                </div>
              </div>
            </section>
          ) : null}

          {activeTab === "logins" ? (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Lịch sử đăng nhập của {user.fullName}</h2>
                  <p>Mọi lượt đăng nhập từ Desktop App hoặc Web (kể cả sai mật khẩu / bị khóa)</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Phương thức</th>
                      <th>Nguồn</th>
                      <th>Thiết bị / OS</th>
                      <th>Phiên bản</th>
                      <th>Địa chỉ IP</th>
                      <th>Trạng thái</th>
                      <th>Thời gian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(loginsData?.items || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="empty-cell">Chưa có lịch sử đăng nhập nào.</td>
                      </tr>
                    ) : (
                      loginsData.items.map((lg) => {
                        const badge = loginStatusBadge(lg.status);
                        return (
                          <tr key={lg.id}>
                            <td><strong>{loginMethodLabel(lg.method)}</strong></td>
                            <td>{loginSourceLabel(lg.source)}</td>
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
                            <td>{fmtDateTime(lg.createdAt)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="pagination-bar">
                <span>Tổng {fmtNumber(loginPagination.total)} lượt đăng nhập</span>
                <div className="pager-btns">
                  <button
                    type="button"
                    className="btn-secondary small"
                    disabled={loginPage <= 1}
                    onClick={() => setLoginPage((p) => Math.max(1, p - 1))}
                  >
                    ‹ Trước
                  </button>
                  <span>Trang {loginPagination.page} / {loginPagination.totalPages}</span>
                  <button
                    type="button"
                    className="btn-secondary small"
                    disabled={loginPage >= loginPagination.totalPages}
                    onClick={() => setLoginPage((p) => p + 1)}
                  >
                    Sau ›
                  </button>
                </div>
              </div>
            </section>
          ) : null}

          {activeTab === "activities" ? (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Nhật ký hoạt động của {user.fullName}</h2>
                  <p>Các thao tác tạo dự án, chạy AI, xuất video và đổi mật khẩu</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Loại sự kiện</th>
                      <th>Chi tiết hành động</th>
                      <th>Dự án</th>
                      <th>Thiết bị / IP</th>
                      <th>Thời gian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activitiesData?.items || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="empty-cell">Chưa có nhật ký hoạt động nào.</td>
                      </tr>
                    ) : (
                      activitiesData.items.map((act) => (
                        <tr key={act.id}>
                          <td><span className="badge badge-slate">{activityTypeLabel(act.type)}</span></td>
                          <td><strong>{act.action}</strong></td>
                          <td>{act.projectSlug || "—"}</td>
                          <td>
                            <div className="video-title-cell">
                              <strong>{act.deviceName || "—"}</strong>
                              <span>{act.ipAddress || "—"}{act.appVersion ? ` · v${act.appVersion}` : ""}</span>
                            </div>
                          </td>
                          <td>{fmtDateTime(act.createdAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="pagination-bar">
                <span>Tổng {fmtNumber(actPagination.total)} hoạt động</span>
                <div className="pager-btns">
                  <button
                    type="button"
                    className="btn-secondary small"
                    disabled={actPage <= 1}
                    onClick={() => setActPage((p) => Math.max(1, p - 1))}
                  >
                    ‹ Trước
                  </button>
                  <span>Trang {actPagination.page} / {actPagination.totalPages}</span>
                  <button
                    type="button"
                    className="btn-secondary small"
                    disabled={actPage >= actPagination.totalPages}
                    onClick={() => setActPage((p) => p + 1)}
                  >
                    Sau ›
                  </button>
                </div>
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      {editOpen ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={() => setEditOpen(false)}>
          <form className="modal-card" onSubmit={handleSaveEdit} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Chỉnh sửa thông tin tài khoản</h3>
              <button type="button" className="icon-close" onClick={() => setEditOpen(false)}>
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
            <label className="field-label">
              <span>Ghi chú quản trị</span>
              <input
                type="text"
                placeholder="VD: Khách hàng VIP, phòng ban..."
                value={editForm.notes}
                onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setEditOpen(false)}>Hủy</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {quotaOpen ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={() => setQuotaOpen(false)}>
          <form className="modal-card" onSubmit={handleSaveQuota} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Đặt hạn mức video</h3>
              <button type="button" className="icon-close" onClick={() => setQuotaOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <label className="field-label">
              <span>Giới hạn tối đa số video (để trống = không giới hạn)</span>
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
              <button type="button" className="btn-secondary" onClick={() => setQuotaOpen(false)}>Hủy</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Đang lưu..." : "Lưu hạn mức"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {pwdOpen ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={() => setPwdOpen(false)}>
          <form className="modal-card" onSubmit={handleSavePwd} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Đặt lại mật khẩu</h3>
              <button type="button" className="icon-close" onClick={() => setPwdOpen(false)}>
                <X size={16} />
              </button>
            </div>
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
              <button type="button" className="btn-secondary" onClick={() => setPwdOpen(false)}>Hủy</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Đang lưu..." : "Cập nhật mật khẩu"}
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
        loading={saving}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
