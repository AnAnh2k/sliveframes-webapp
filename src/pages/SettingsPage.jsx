import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Database, KeyRound, Mail, Monitor, RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { adminApi, getApiBaseUrl } from "../services/api.js";
import { fmtDateTime } from "../utils/format.js";

function CopyBlock({ label, code }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(`Đã sao chép ${label}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động.");
    }
  };

  return (
    <div className="code-snippet-box">
      <div className="code-snippet-head">
        <span>{label}</span>
        <button type="button" className="btn-copy" onClick={handleCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? "Đã chép" : "Sao chép"}</span>
        </button>
      </div>
      <pre>{code}</pre>
    </div>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPwd, setChangingPwd] = useState(false);

  const check = useCallback(
    async (notify = false) => {
      setChecking(true);
      try {
        const res = await adminApi.health();
        setHealth(res);
        if (notify) toast.success("Kết nối Backend & MongoDB ổn định.");
      } catch (err) {
        setHealth({ ok: false, dbState: "unreachable", error: err.message });
        if (notify) toast.error("Không kết nối được tới Backend API.");
      } finally {
        setChecking(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    check(false);
  }, [check]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp.");
      return;
    }
    setChangingPwd(true);
    try {
      const res = await adminApi.changePassword(currentPassword, newPassword);
      toast.success(res.message || "Đã đổi mật khẩu thành công!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast.error(err.message || "Đổi mật khẩu thất bại.");
    } finally {
      setChangingPwd(false);
    }
  };

  const dbConnected = health?.dbState === "connected";
  const smtpReady = Boolean(health?.smtpConfigured);

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Hệ thống, Email OTP &amp; Bảo mật</h1>
          <p>Kiểm tra kết nối MongoDB, cấu hình SMTP gửi OTP qua Email và đổi mật khẩu tài khoản Admin.</p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => check(true)} disabled={checking}>
          <RefreshCw size={15} className={checking ? "spin" : ""} />
          <span>Kiểm tra lại kết nối</span>
        </button>
      </header>

      <section className="settings-grid">
        <div className="panel">
          <div className="panel-head">
            <div className="title-with-icon">
              <Database size={18} className="text-brand" />
              <div>
                <h2>Trạng thái Backend &amp; MongoDB</h2>
                <p>Dữ liệu từ endpoint <code>GET /api/health</code></p>
              </div>
            </div>
            <span className={`badge ${dbConnected ? "badge-green" : "badge-red"}`}>
              {dbConnected ? "Đã kết nối MongoDB" : `DB: ${health?.dbState || "Chưa kết nối"}`}
            </span>
          </div>

          <div className="info-kv-list">
            <div className="info-kv">
              <span>Dịch vụ API</span>
              <strong>{health?.service || "sliveframes-backend"}</strong>
            </div>
            <div className="info-kv">
              <span>Gửi Email OTP (SMTP)</span>
              <strong>{smtpReady ? "Đã cấu hình SMTP" : "Chế độ Dev (in OTP ở console / devOtp)"}</strong>
            </div>
            <div className="info-kv">
              <span>Kiểm tra lúc</span>
              <strong>{fmtDateTime(health?.timestamp)}</strong>
            </div>
          </div>

          <CopyBlock
            label="Backend .env (MongoDB + Gmail App Password)"
            code={`MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority\nMONGODB_DB_NAME=sliveframes\n\nSMTP_HOST=smtp.gmail.com\nSMTP_PORT=587\nSMTP_SECURE=false\nSMTP_USER=your-email@gmail.com\nSMTP_PASS=your-16-char-app-password`}
          />
        </div>

        <div className="panel">
          <div className="panel-head">
            <div className="title-with-icon">
              <KeyRound size={18} className="text-brand" />
              <div>
                <h2>Đổi mật khẩu Quản trị viên</h2>
                <p>Cập nhật mật khẩu mới cho tài khoản <strong>{user?.email}</strong></p>
              </div>
            </div>
          </div>

          <form className="change-pwd-form" onSubmit={handleChangePassword}>
            <label className="field-label">
              <span>Mật khẩu hiện tại</span>
              <input
                type="password"
                required
                placeholder="Nhập mật khẩu đang dùng"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </label>
            <div className="modal-two-col">
              <label className="field-label">
                <span>Mật khẩu mới (tối thiểu 6 ký tự)</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>
              <label className="field-label">
                <span>Xác nhận mật khẩu mới</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>
            </div>
            <div className="change-pwd-actions">
              <button type="submit" className="btn-primary" disabled={changingPwd}>
                {changingPwd ? "Đang cập nhật..." : "Lưu mật khẩu mới"}
              </button>
            </div>
          </form>

          <div className="smtp-note-box">
            <Mail size={15} />
            <span>
              Nếu dùng Gmail để gửi OTP thật: bật Xác minh 2 bước trong Google Account, tạo{" "}
              <strong>App Password</strong> 16 ký tự và dán vào <code>SMTP_PASS</code> trong <code>.env</code>.
            </span>
          </div>
        </div>
      </section>

      <section className="settings-grid">
        <div className="panel">
          <div className="panel-head">
            <div className="title-with-icon">
              <Monitor size={18} className="text-brand" />
              <div>
                <h2>Kết nối SliveFrames Desktop App</h2>
                <p>Đồng bộ đăng ký/đăng nhập OTP và đếm lượt xuất MP4</p>
              </div>
            </div>
          </div>
          <CopyBlock
            label="URL kết nối từ Desktop App (SLIVEFRAMES_API_URL)"
            code={health?.publicApiUrl || getApiBaseUrl() || `${window.location.origin}/api`}
          />
          <CopyBlock label="Tạo dữ liệu mẫu test Admin (chạy ở sliveframes-backend)" code="npm run seed:demo" />
        </div>

        <div className="panel">
          <div className="panel-head">
            <div className="title-with-icon">
              <ShieldCheck size={18} className="text-brand" />
              <div>
                <h2>Tài khoản Quản trị viên hiện tại</h2>
                <p>Thông tin phiên đăng nhập</p>
              </div>
            </div>
          </div>
          <div className="info-kv-list">
            <div className="info-kv">
              <span>Họ và tên</span>
              <strong>{user?.fullName || "—"}</strong>
            </div>
            <div className="info-kv">
              <span>Email</span>
              <strong>{user?.email || "—"}</strong>
            </div>
            <div className="info-kv">
              <span>Đăng nhập gần nhất</span>
              <strong>{fmtDateTime(user?.lastLoginAt)}</strong>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
