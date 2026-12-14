import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { adminApi } from "../services/api.js";

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState("password"); // 'password' | 'forgot'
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
        </div>

        <div className="login-card">
          <div className="login-brand">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none">
              <rect x="1.5" y="1.5" width="21" height="21" rx="5.8" fill="url(#sfLogin)" />
              <path
                d="M 15.35 8.15 C 14.65 6.75 13.35 6.35 11.85 6.35 C 9.75 6.35 8.45 7.35 8.45 8.95 C 8.45 10.65 9.95 11.35 12.15 11.95 C 14.35 12.55 15.75 13.35 15.75 15.10 C 15.75 16.85 14.25 17.75 11.95 17.75 C 10.30 17.75 9.00 17.15 8.40 15.85"
                stroke="#FFFFFF"
                strokeWidth="2.84"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <defs>
                <linearGradient id="sfLogin" x1="1.5" y1="1.5" x2="22.5" y2="22.5" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#2563EB" />
                  <stop offset="0.5" stopColor="#3B55EB" />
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

          {mode === "forgot" ? (
            <button type="button" className="back-link-btn" onClick={() => switchMode("password")}>
              <ArrowLeft size={14} />
              <span>Quay lại đăng nhập</span>
            </button>
          ) : null}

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
        </div>
      </div>
    </div>
  );
}
