import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  CloudUpload,
  Cpu,
  Film,
  LogIn,
  Radio,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { adminApi } from "../services/api.js";
import { StatCard } from "../components/StatCard.jsx";
import { DailyChart } from "../components/DailyChart.jsx";
import { BreakdownCard } from "../components/BreakdownCard.jsx";
import { StatGridSkeleton } from "../components/Skeleton.jsx";
import {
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

const DAY_OPTIONS = [
  { value: 7, label: "7 ngày" },
  { value: 14, label: "14 ngày" },
  { value: 30, label: "30 ngày" },
];

export function DashboardPage() {
  const [days, setDays] = useState(14);
  const [chartMetric, setChartMetric] = useState("videos");
  const [recentTab, setRecentTab] = useState("all");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminApi.overview(days);
      setData(res);
    } catch (err) {
      setError(err.message || "Không tải được dữ liệu tổng quan.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = data?.totals || {};
  const topCreators = data?.topCreators || [];
  const recentlyActiveUsers = data?.recentlyActiveUsers || [];
  const recentLogins = data?.recentLogins || [];
  const maxCreatorVideos = Math.max(1, ...topCreators.map((u) => Number(u.videoCount || 0)));

  const filteredRecentVideos = useMemo(() => {
    const list = data?.recentVideos || [];
    if (recentTab === "all") return list;
    return list.filter((v) => v.status === recentTab);
  }, [data, recentTab]);

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Tổng quan hệ thống</h1>
          <p>
            Giám sát thời gian thực: số người dùng, trạng thái hoạt động, lịch sử đăng nhập, sản lượng video và phiên bản Desktop App.
          </p>
        </div>
        <div className="header-actions">
          <div className="segmented-control" role="group" aria-label="Khoảng thời gian biểu đồ">
            {DAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`seg-btn ${days === opt.value ? "active" : ""}`}
                onClick={() => setDays(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            <span>Làm mới</span>
          </button>
        </div>
      </header>

      {error ? <div className="alert-error">{error}</div> : null}

      {loading && !data ? (
        <StatGridSkeleton count={6} />
      ) : (
        <section className="stats-grid six-cols">
          <StatCard
            title="Tổng người dùng"
            value={fmtNumber(totals.totalUsers)}
            trend={totals.newUsersLast7Days > 0 ? `+${totals.newUsersLast7Days} mới (7d)` : null}
            subtitle={`${fmtNumber(totals.activeUsers)} hoạt động · ${fmtNumber(totals.lockedUsers)} đã khóa`}
            icon={Users}
            tone="blue"
          />
          <StatCard
            title="Đang Online / Hoạt động"
            value={fmtNumber(totals.onlineUsers)}
            trend={`${fmtNumber(totals.activeUsersToday)} hôm nay`}
            subtitle={`7 ngày qua: ${fmtNumber(totals.activeUsersLast7Days)} · 30 ngày: ${fmtNumber(totals.activeUsersLast30Days)}`}
            icon={Radio}
            tone="emerald"
          />
          <StatCard
            title="Tổng video đã tạo"
            value={fmtNumber(totals.completedVideos)}
            trend={totals.totalAttempts > 0 ? `${totals.successRate ?? 100}% đạt` : null}
            subtitle={`${fmtNumber(totals.failedVideos)} lỗi · TB ${fmtDuration(totals.avgDurationSec)}/video`}
            icon={Film}
            tone="indigo"
          />
          <StatCard
            title="Sản lượng hôm nay"
            value={fmtNumber(totals.videosToday)}
            trend={`7 ngày: ${fmtNumber(totals.videosLast7Days)}`}
            subtitle={`Tổng thời lượng: ${fmtDuration(totals.totalDurationSec)}`}
            icon={CalendarDays}
            tone="amber"
          />
          <StatCard
            title="Đăng nhập hôm nay"
            value={fmtNumber(totals.loginsToday)}
            trend={`Tổng: ${fmtNumber(totals.totalLogins)}`}
            subtitle={
              totals.failedLoginsToday > 0
                ? `${fmtNumber(totals.failedLoginsToday)} thất bại/bị chặn hôm nay`
                : `7 ngày thất bại: ${fmtNumber(totals.failedLoginsLast7Days)}`
            }
            icon={LogIn}
            tone="blue"
          />
          <StatCard
            title="Token AI & Phiên bản"
            value={totals.latestAppVersion ? `v${totals.latestAppVersion}` : fmtNumber(totals.totalTokens)}
            trend={totals.totalReleaseDownloads > 0 ? `${fmtNumber(totals.totalReleaseDownloads)} lượt tải` : null}
            subtitle={`Token: ${fmtNumber(totals.totalTokens)} · Chi phí: $${Number(totals.totalCostUsd || 0).toFixed(2)}`}
            icon={totals.latestAppVersion ? CloudUpload : Cpu}
            tone="indigo"
          />
        </section>
      )}

      <section className="dashboard-split">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>
                {chartMetric === "logins"
                  ? `Lưu lượng đăng nhập ${days} ngày gần đây`
                  : `Sản lượng video ${days} ngày gần đây`}
              </h2>
              <p>Di chuột vào cột để xem chi tiết từng ngày</p>
            </div>
            <div className="segmented-control small">
              <button
                type="button"
                className={`seg-btn ${chartMetric === "videos" ? "active" : ""}`}
                onClick={() => setChartMetric("videos")}
              >
                Video
              </button>
              <button
                type="button"
                className={`seg-btn ${chartMetric === "logins" ? "active" : ""}`}
                onClick={() => setChartMetric("logins")}
              >
                Đăng nhập
              </button>
            </div>
          </div>
          <DailyChart data={data?.dailyStats || []} metric={chartMetric} />
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Phân bổ định dạng, AI &amp; Phiên bản</h2>
              <p>Thống kê video thành công và phiên bản App đang sử dụng</p>
            </div>
          </div>
          <div className="breakdown-stack">
            <BreakdownCard
              title="Tỷ lệ khung hình"
              items={(data?.aspectRatioBreakdown || []).map((r) => ({ ...r, label: r.key }))}
              tone="blue"
            />
            <BreakdownCard
              title="Chất lượng xuất MP4"
              items={data?.qualityBreakdown || []}
              tone="indigo"
            />
            {(data?.agentBreakdown || []).length > 0 ? (
              <BreakdownCard
                title="Công cụ AI được dùng"
                items={data.agentBreakdown}
                tone="blue"
              />
            ) : null}
            <BreakdownCard
              title="Phiên bản Desktop App"
              items={data?.appVersionBreakdown || []}
              tone="indigo"
            />
          </div>
        </div>
      </section>

      <section className="dashboard-bottom equal">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Người dùng hoạt động gần nhất</h2>
              <p>Biết ai đang Online hoặc tương tác gần nhất lúc nào</p>
            </div>
            <Link to="/users?sort=last_active" className="link-more">Quản lý →</Link>
          </div>
          <div className="table-scroll">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Hoạt động gần nhất</th>
                  <th>Thiết bị / App</th>
                  <th className="text-right">Video</th>
                </tr>
              </thead>
              <tbody>
                {recentlyActiveUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="empty-cell">Chưa có dữ liệu hoạt động.</td>
                  </tr>
                ) : (
                  recentlyActiveUsers.map((u) => (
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
                            <strong>{u.fullName}</strong>
                            <span>{u.email}</span>
                          </div>
                        </Link>
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>
                            {u.isOnline ? (
                              <span className="online-text">Đang Online</span>
                            ) : (
                              fmtRelativeTime(u.effectiveActiveAt)
                            )}
                          </strong>
                          <span>{u.lastActiveAction || fmtDateTime(u.effectiveActiveAt)}</span>
                        </div>
                      </td>
                      <td>
                        <div className="video-title-cell">
                          <strong>{u.lastHostname || "—"}</strong>
                          <span>
                            {u.lastAppVersion ? `v${u.lastAppVersion}` : "—"}
                            {u.lastPlatform ? ` · ${u.lastPlatform}` : ""}
                          </span>
                        </div>
                      </td>
                      <td className="text-right">
                        <strong>{fmtNumber(u.videoCount)}</strong>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Lịch sử đăng nhập mới nhất</h2>
              <p>Theo dõi đăng nhập thành công, sai mật khẩu và tài khoản bị chặn</p>
            </div>
            <Link to="/logins" className="link-more">Xem tất cả →</Link>
          </div>
          <div className="table-scroll">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Phương thức</th>
                  <th>IP / Thiết bị</th>
                  <th>Trạng thái</th>
                  <th>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {recentLogins.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-cell">Chưa có lịch sử đăng nhập nào.</td>
                  </tr>
                ) : (
                  recentLogins.map((lg) => {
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
                            <strong>{lg.ipAddress || "—"}</strong>
                            <span>{lg.deviceName || lg.osInfo || "—"}</span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${badge.cls}`} title={lg.failReason || ""}>
                            {badge.label}
                          </span>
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
        </div>
      </section>

      <section className="dashboard-bottom">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Top 5 tài khoản tạo nhiều video</h2>
              <p>Xếp hạng theo số video hoàn thành</p>
            </div>
            <Link to="/users" className="link-more">Xem tất cả →</Link>
          </div>
          <div className="top-list">
            {topCreators.length === 0 ? (
              <div className="empty-box">Chưa có dữ liệu tài khoản.</div>
            ) : (
              topCreators.map((u, idx) => {
                const ratioPct = Math.round((Number(u.videoCount || 0) / maxCreatorVideos) * 100);
                return (
                  <Link key={u.id} to={`/users/${u.id}`} className="top-item">
                    <div className={`top-rank rank-${idx + 1}`}>{idx + 1}</div>
                    <div className="avatar-circle small">{getInitials(u.fullName)}</div>
                    <div className="top-info">
                      <div className="top-name">{u.fullName}</div>
                      <div className="top-email">{u.email}</div>
                      <div className="progress-track thin">
                        <div className="progress-fill tone-blue" style={{ width: `${Math.max(4, ratioPct)}%` }} />
                      </div>
                    </div>
                    <div className="top-count">
                      <TrendingUp size={14} />
                      <strong>{fmtNumber(u.videoCount)}</strong>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Video tạo gần đây</h2>
              <p>Cập nhật từ ứng dụng SliveFrames Desktop</p>
            </div>
            <div className="panel-head-right">
              <div className="segmented-control small">
                <button
                  type="button"
                  className={`seg-btn ${recentTab === "all" ? "active" : ""}`}
                  onClick={() => setRecentTab("all")}
                >
                  Tất cả
                </button>
                <button
                  type="button"
                  className={`seg-btn ${recentTab === "completed" ? "active" : ""}`}
                  onClick={() => setRecentTab("completed")}
                >
                  Hoàn thành
                </button>
                <button
                  type="button"
                  className={`seg-btn ${recentTab === "failed" ? "active" : ""}`}
                  onClick={() => setRecentTab("failed")}
                >
                  Lỗi
                </button>
              </div>
              <Link to="/videos" className="link-more">Tất cả →</Link>
            </div>
          </div>

          <div className="table-scroll">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Video / Dự án</th>
                  <th>Định dạng</th>
                  <th>Trạng thái</th>
                  <th>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecentVideos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-cell">
                      <CheckCircle2 size={18} style={{ opacity: 0.45, marginBottom: 4 }} />
                      <div>Chưa có video nào phù hợp bộ lọc.</div>
                    </td>
                  </tr>
                ) : (
                  filteredRecentVideos.map((v) => {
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
                            <span>
                              {fmtDuration(v.durationSec)} · {qualityLabel(v.quality)}
                              {v.agentId ? ` · ${v.agentId}` : ""}
                            </span>
                          </div>
                        </td>
                        <td>{v.aspectRatio || "16:9"}</td>
                        <td><span className={`badge ${badge.cls}`}>{badge.label}</span></td>
                        <td>{fmtDateTime(v.createdAt)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
