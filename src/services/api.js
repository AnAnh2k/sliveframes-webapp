const API_BASE = String(import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = typeof fn === "function" ? fn : null;
}

export function getStoredToken() {
  return localStorage.getItem("sliveframes_admin_token") || "";
}

export function setStoredToken(token) {
  if (token) localStorage.setItem("sliveframes_admin_token", token);
  else localStorage.removeItem("sliveframes_admin_token");
}

export function getApiBaseUrl() {
  return API_BASE;
}

export function buildApiUrl(path) {
  const cleanPath = String(path || "").startsWith("/") ? String(path || "") : `/${String(path || "")}`;
  if (!API_BASE) return cleanPath;
  if (/\/api$/i.test(API_BASE) && (cleanPath === "/api" || cleanPath.startsWith("/api/"))) {
    return `${API_BASE}${cleanPath.slice(4)}`;
  }
  return `${API_BASE}${cleanPath}`;
}

export async function apiRequest(path, { method = "GET", body, token } = {}) {
  const authToken = token ?? getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    "X-SliveFrames-Client": "admin",
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(buildApiUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && unauthorizedHandler) {
    unauthorizedHandler();
  }
  if (!res.ok) {
    throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
  }
  return data;
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

function uploadReleaseExe(file, meta = {}, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", buildApiUrl("/api/admin/releases/upload"), true);
    const token = getStoredToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-SliveFrames-Client", "admin");
    xhr.setRequestHeader("X-Release-Version", String(meta.version || ""));
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name || "SliveFrames-Setup.exe"));
    xhr.setRequestHeader("X-Installer-Type", String(meta.installerType || "inno"));
    xhr.setRequestHeader("X-Channel", String(meta.channel || "stable"));
    xhr.setRequestHeader("X-Mandatory", meta.isMandatory ? "true" : "false");
    xhr.setRequestHeader("X-Published", meta.isPublished === false ? "false" : "true");
    if (meta.minSupportedVersion) {
      xhr.setRequestHeader("X-Min-Version", String(meta.minSupportedVersion));
    }
    if (meta.title) {
      xhr.setRequestHeader("X-Release-Title", encodeURIComponent(meta.title));
    }
    if (meta.releaseNotes) {
      xhr.setRequestHeader("X-Release-Notes", encodeURIComponent(meta.releaseNotes));
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && typeof onProgress === "function") {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)), ev.loaded, ev.total);
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        data = {};
      }
      if (xhr.status === 401 && unauthorizedHandler) {
        unauthorizedHandler();
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (typeof onProgress === "function") onProgress(100, file.size, file.size);
        resolve(data);
      } else {
        reject(new Error(data.error || `Tải lên thất bại (mã ${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error("Lỗi kết nối mạng khi tải tệp .exe lên máy chủ."));
    xhr.send(file);
  });
}

export const adminApi = {
  health: () => apiRequest("/api/health", { token: "" }),
  login: (payload) => apiRequest("/api/auth/login", { method: "POST", body: payload, token: "" }),
  requestLoginOtp: (email) =>
    apiRequest("/api/auth/login/request-otp", { method: "POST", body: { email }, token: "" }),
  verifyLoginOtp: (email, otp) =>
    apiRequest("/api/auth/login/verify-otp", { method: "POST", body: { email, otp }, token: "" }),
  requestForgotPasswordOtp: (email) =>
    apiRequest("/api/auth/forgot-password/request-otp", { method: "POST", body: { email }, token: "" }),
  verifyForgotPasswordOtp: (email, otp, newPassword) =>
    apiRequest("/api/auth/forgot-password/verify-otp", {
      method: "POST",
      body: { email, otp, newPassword },
      token: "",
    }),
  changePassword: (currentPassword, newPassword) =>
    apiRequest("/api/auth/change-password", {
      method: "POST",
      body: { currentPassword, newPassword },
    }),
  me: () => apiRequest("/api/auth/me"),
  overview: (days = 14) => apiRequest(`/api/admin/overview${buildQuery({ days })}`),
  listUsers: (params = {}) => apiRequest(`/api/admin/users${buildQuery(params)}`),
  createUser: (payload) => apiRequest("/api/admin/users", { method: "POST", body: payload }),
  updateUser: (id, payload) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),
  getUserDetail: (id) => apiRequest(`/api/admin/users/${encodeURIComponent(id)}/detail`),
  getUserVideos: (id, params = {}) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}/videos${buildQuery(params)}`),
  updateUserStatus: (id, status) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { status },
    }),
  updateUserQuota: (id, videoQuota) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}/quota`, {
      method: "PATCH",
      body: { videoQuota },
    }),
  updateUserRole: (id, role) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}/role`, {
      method: "PATCH",
      body: { role },
    }),
  resetUserPassword: (id, newPassword) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}/password`, {
      method: "PATCH",
      body: { newPassword },
    }),
  deleteUser: (id) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  listVideos: (params = {}) => apiRequest(`/api/admin/videos${buildQuery(params)}`),
  listLoginHistory: (params = {}) => apiRequest(`/api/admin/login-history${buildQuery(params)}`),
  listActivities: (params = {}) => apiRequest(`/api/admin/activities${buildQuery(params)}`),
  listReleases: () => apiRequest("/api/admin/releases"),
  getAppConfig: () => apiRequest("/api/admin/app-config"),
  updateAppConfig: (payload) =>
    apiRequest("/api/admin/app-config", {
      method: "PUT",
      body: payload,
    }),
  createRelease: (payload) => apiRequest("/api/admin/releases", { method: "POST", body: payload }),
  uploadReleaseExe,
  updateRelease: (id, payload) =>
    apiRequest(`/api/admin/releases/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),
  deleteRelease: (id) =>
    apiRequest(`/api/admin/releases/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
