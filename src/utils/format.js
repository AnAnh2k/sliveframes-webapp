export function fmtNumber(n) {
  return Number(n || 0).toLocaleString("vi-VN");
}

export function fmtDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtRelativeTime(iso) {
  if (!iso) return "Chưa ghi nhận";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return "Vừa xong";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return fmtDateTime(iso);
}

export function fmtDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec || 0)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r}s`;
  return `${m}p ${String(r).padStart(2, "0")}s`;
}

export function fmtBytes(bytes) {
  const b = Number(bytes || 0);
  if (!Number.isFinite(b) || b <= 0) return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function statusBadgeMeta(status) {
  if (status === "completed") return { label: "Hoàn thành", cls: "badge-green" };
  if (status === "failed") return { label: "Lỗi / Hủy", cls: "badge-red" };
  return { label: "Đang xử lý", cls: "badge-amber" };
}

export function loginStatusBadge(status) {
  if (status === "success") return { label: "Thành công", cls: "badge-green" };
  if (status === "blocked") return { label: "Bị chặn (Khóa)", cls: "badge-amber" };
  return { label: "Thất bại", cls: "badge-red" };
}

export function loginMethodLabel(method) {
  const map = {
    password: "Mật khẩu",
    otp: "OTP Email",
    register: "Đăng ký",
    register_otp: "Đăng ký OTP",
  };
  return map[method] || method || "Mật khẩu";
}

export function loginSourceLabel(source) {
  const map = {
    desktop: "Desktop App",
    admin_web: "Admin Web",
    api: "API",
  };
  return map[source] || source || "Desktop App";
}

export function activityTypeLabel(type) {
  const map = {
    login: "Đăng nhập",
    project_created: "Tạo dự án",
    stage_started: "Chạy khâu AI",
    stage_completed: "Xong khâu AI",
    video_started: "Bắt đầu xuất MP4",
    video_completed: "Xuất xong MP4",
    video_failed: "Xuất video lỗi",
    password_changed: "Đổi mật khẩu",
    app_updated: "Cập nhật App",
    admin_action: "Thao tác Admin",
    heartbeat: "Trực tuyến",
  };
  return map[type] || type || "Hoạt động";
}

export function agentLabel(agentId) {
  const map = {
    codex: "ChatGPT (Codex)",
    agy: "Antigravity Agent",
    claude: "Claude Code",
    gemini: "Gemini CLI",
    api: "API Trực tiếp",
  };
  return map[agentId] || agentId || "—";
}

export function qualityLabel(q) {
  const map = {
    draft: "Nháp nhanh",
    standard: "Chuẩn HD",
    high: "Full HD",
    ultra: "Siêu mượt 60fps",
  };
  return map[q] || q || "Full HD";
}

export function getInitials(name, fallback = "SF") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}
