import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { adminApi, getStoredToken, setStoredToken, setUnauthorizedHandler } from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setStoredToken("");
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    adminApi
      .me()
      .then((res) => {
        if (res.user?.role !== "admin") {
          logout();
          return;
        }
        setUser(res.user);
      })
      .catch(() => {
        logout();
      })
      .finally(() => {
        setLoading(false);
      });
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const res = await adminApi.login({ email, password });
    if (res.user?.role !== "admin") {
      throw new Error("Tài khoản này không có quyền Quản trị viên (Admin).");
    }
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const loginWithOtp = useCallback(async (email, otp) => {
    const res = await adminApi.verifyLoginOtp(email, otp);
    if (res.user?.role !== "admin") {
      throw new Error("Tài khoản này không có quyền Quản trị viên (Admin).");
    }
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithOtp, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
