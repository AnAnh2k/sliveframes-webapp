import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { adminApi } from "../services/api.js";

export function LoginPage() {
  const { login, loginWithOtp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState("password"); // 'password' | 'otp' | 'forgot'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  // OTP / Forgot steps
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // Forgot password fields
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [apiStatus, setApiStatus] = useState("checking");

  useEffect(() => {
    adminApi
      .health()
      .then((res) => setApiStatus(res.dbState === "connected" ? "ok" : "warn"))
      .catch(() => setApiStatus("off"));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setOtpSent(false);
    setOtp("");
    setDevOtpHint("");
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Chào mừng ${user.fullName} đã đăng nhập!`);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestLoginOtp = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await adminApi.requestLoginOtp(email.trim());
      setOtpSent(true);
      setDevOtpHint(res.devOtp || "");
      setCooldown(Number(res.retryAfterSec || 60));
      toast.success("Đã gửi mã OTP tới email của bạn.");
    } catch (err) {
      setError(err.message || "Không gửi được mã OTP.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyLoginOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await loginWithOtp(email.trim(), otp.trim());
      toast.success(`Chào mừng ${user.fullName} đã đăng nhập!`);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Xác thực OTP thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestForgotOtp = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await adminApi.requestForgotPasswordOtp(email.trim());
      setOtpSent(true);
      setDevOtpHint(res.devOtp || "");
      setCooldown(Number(res.retryAfterSec || 60));
      toast.success("Đã gửi mã OTP khôi phục mật khẩu.");
    } catch (err) {
      setError(err.message || "Không gửi được mã OTP.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 6) {
      setError("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setSubmitting(true);
    try {
      await adminApi.verifyForgotPasswordOtp(email.trim(), otp.trim(), newPassword);
      toast.success("Đã đặt lại mật khẩu thành công! Hãy đăng nhập lại.");
      setNewPassword("");
      setConfirmPassword("");
      switchMode("password");
    } catch (err) {
      setError(err.message || "Không đặt lại được mật khẩu.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-shell">
        <div className="login-aside">
          <div className="login-aside-badge">
            <Sparkles size={14} />
            <span>SliveFrames Control Center</span>
          </div>
          <h2>Quản lý tài khoản &amp; sản lượng video tập trung</h2>
          <p>
            Theo dõi chính xác từng tài khoản đã tạo bao nhiêu video từ ứng dụng desktop SliveFrames,
            cấp hạn mức, khóa tài khoản vi phạm và xuất báo cáo CSV chỉ trong một chạm.
          </p>
          <div className={`login-health-pill health-${apiStatus}`}>
            <span className="health-dot" />
            <span>
              {apiStatus === "ok"
                ? "Backend & MongoDB đang sẵn sàng"
                : apiStatus === "warn"
                  ? "Backend đang chạy (chưa kết nối MongoDB)"
                  : apiStatus === "checking"
                    ? "Đang kiểm tra kết nối Backend..."
                    : "Chưa kết nối được Backend API (cổng 4500)"}
            </span>
          </div>
        </div>

        <div className="login-card">
          <div className="login-brand">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#sfLogin)" />
              <path d="M9.5 7.75L16.5 12L9.5 16.25V7.75Z" fill="#FFFFFF" />
              <defs>
                <linearGradient id="sfLogin" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#2563EB" />
                  <stop offset="1" stopColor="#4F46E5" />
                </linearGradient>
              </defs>
            </svg>
            <div>
              <h1>{mode === "forgot" ? "Khôi phục mật khẩu" : "Đăng nhập Admin"}</h1>
              <p>
                {mode === "forgot"
                  ? "Nhận mã OTP qua email để đặt lại mật khẩu mới"
                  : "Sử dụng tài khoản có quyền Quản trị viên"}
              </p>
            </div>
          </div>

          {mode !== "forgot" ? (
            <div className="login-mode-tabs">
              <button
                type="button"
                className={`login-mode-btn ${mode === "password" ? "active" : ""}`}
                onClick={() => switchMode("password")}
              >
                Mật khẩu
              </button>
              <button
                type="button"
                className={`login-mode-btn ${mode === "otp" ? "active" : ""}`}
                onClick={() => switchMode("otp")}
              >
                OTP Email
              </button>
            </div>
          ) : (
            <button type="button" className="back-link-btn" onClick={() => switchMode("password")}>
              <ArrowLeft size={14} />
              <span>Quay lại đăng nhập</span>
            </button>
          )}

          {error ? <div className="alert-error">{error}</div> : null}

          {devOtpHint ? (
            <div className="dev-otp-banner">
              Chế độ Dev (chưa cấu hình SMTP): mã OTP của bạn là <strong>{devOtpHint}</strong>
            </div>
          ) : null}

          {mode === "password" ? (
            <form className="login-form-stack" onSubmit={handlePasswordLogin}>
              <label className="field-label">
                <span>Email quản trị viên</span>
                <div className="input-icon-wrap">
                  <Mail size={16} />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="admin@sliveframes.local"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </label>

              <label className="field-label">
                <span>Mật khẩu</span>
                <div className="input-icon-wrap has-right">
                  <Lock size={16} />
                  <input
                    type={showPwd ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="input-eye-btn"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <div className="login-aux-row">
                <button type="button" className="text-link-btn" onClick={() => switchMode("forgot")}>
                  Quên mật khẩu?
                </button>
              </div>

              <button type="submit" className="btn-primary full-width" disabled={submitting}>
                {submitting ? "Đang xác thực..." : "Đăng nhập vào Dashboard"}
              </button>
            </form>
          ) : null}

          {mode === "otp" ? (
            <form
              className="login-form-stack"
              onSubmit={otpSent ? handleVerifyLoginOtp : handleRequestLoginOtp}
            >
              <label className="field-label">
                <span>Email quản trị viên</span>
                <div className="input-icon-wrap">
                  <Mail size={16} />
                  <input
                    type="email"
                    required
                    disabled={otpSent}
                    placeholder="admin@sliveframes.local"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </label>

              {otpSent ? (
                <>
                  <label className="field-label">
                    <span>Mã OTP 6 chữ số (đã gửi tới email)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      className="otp-input"
                      placeholder="••••••"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                  </label>
                  <div className="login-aux-row">
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp("");
                        setDevOtpHint("");
                      }}
                    >
                      Đổi email khác
                    </button>
                    <button
                      type="button"
                      className="text-link-btn"
                      disabled={cooldown > 0 || submitting}
                      onClick={() => handleRequestLoginOtp()}
                    >
                      {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại mã OTP"}
                    </button>
                  </div>
                </>
              ) : null}

              <button type="submit" className="btn-primary full-width" disabled={submitting}>
                {submitting
                  ? "Đang xử lý..."
                  : otpSent
                    ? "Xác nhận OTP & Đăng nhập"
                    : "Gửi mã OTP qua Email"}
              </button>
            </form>
          ) : null}

          {mode === "forgot" ? (
            <form
              className="login-form-stack"
              onSubmit={otpSent ? handleResetPassword : handleRequestForgotOtp}
            >
              <label className="field-label">
                <span>Email tài khoản</span>
                <div className="input-icon-wrap">
                  <Mail size={16} />
                  <input
                    type="email"
                    required
                    disabled={otpSent}
                    placeholder="admin@sliveframes.local"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </label>

              {otpSent ? (
                <>
                  <label className="field-label">
                    <span>Mã OTP 6 chữ số</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      className="otp-input"
                      placeholder="••••••"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                  </label>
                  <label className="field-label">
                    <span>Mật khẩu mới (tối thiểu 6 ký tự)</span>
                    <div className="input-icon-wrap">
                      <KeyRound size={16} />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="••••••••"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                  </label>
                  <label className="field-label">
                    <span>Xác nhận mật khẩu mới</span>
                    <div className="input-icon-wrap">
                      <KeyRound size={16} />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="••••••••"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  </label>
                  <div className="login-aux-row">
                    <button
                      type="button"
                      className="text-link-btn"
                      disabled={cooldown > 0 || submitting}
                      onClick={() => handleRequestForgotOtp()}
                    >
                      {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại mã OTP"}
                    </button>
                  </div>
                </>
              ) : null}

              <button type="submit" className="btn-primary full-width" disabled={submitting}>
                {submitting
                  ? "Đang xử lý..."
                  : otpSent
                    ? "Xác nhận OTP & Đặt lại mật khẩu"
                    : "Gửi mã OTP khôi phục"}
              </button>
            </form>
          ) : null}

          <div className="login-hint">
            Mặc định sau khi seed: <code>admin@sliveframes.local</code> / <code>Admin@123456</code>
          </div>
        </div>
      </div>
    </div>
  );
}
