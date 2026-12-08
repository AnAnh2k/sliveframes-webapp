import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { adminApi, buildApiUrl } from "../services/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { BreakdownCard } from "../components/BreakdownCard.jsx";
import { ConfirmModal } from "../components/ConfirmModal.jsx";
import { TableRowsSkeleton } from "../components/Skeleton.jsx";
import { fmtBytes, fmtDateTime, fmtNumber } from "../utils/format.js";

export function ReleasesPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [versionBreakdown, setVersionBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Publish form
  const [mode, setMode] = useState("upload"); // 'upload' | 'url'
  const [version, setVersion] = useState("3.1.0");
  const [title, setTitle] = useState("SliveFrames v3.1.0");
  const [channel, setChannel] = useState("stable");
  const [installerType, setInstallerType] = useState("inno");
  const [isMandatory, setIsMandatory] = useState(false);
  const [minSupportedVersion, setMinSupportedVersion] = useState("");
  const [releaseNotes, setReleaseNotes] = useState("- Cập nhật tính năng mới & tối ưu hiệu năng.");
  const [selectedFile, setSelectedFile] = useState(null);
  const [externalUrl, setExternalUrl] = useState("");
  const [fileNameInput, setFileNameInput] = useState("");
  const [sha256Input, setSha256Input] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  // App update config state
  const [appConfig, setAppConfig] = useState({
    publicDownloadBaseUrl: "",
    defaultChannel: "stable",
    autoCheckEnabled: true,
    autoDownload: true,
    silentInstall: true,
    checkIntervalMinutes: 30,
    minSupportedVersion: "",
    updateNotice: "",
  });
  const [latestDownloadUrl, setLatestDownloadUrl] = useState("");
  const [latestReleaseMeta, setLatestReleaseMeta] = useState(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [savingAction, setSavingAction] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [relRes, cfgRes] = await Promise.all([
        adminApi.listReleases(),
        adminApi.getAppConfig().catch(() => null),
      ]);
      setItems(relRes.items || []);
      setVersionBreakdown(relRes.appVersionBreakdown || []);
      if (cfgRes?.config) {
        setAppConfig((prev) => ({ ...prev, ...cfgRes.config }));
      }
      if (cfgRes?.latestDownloadUrl) {
        setLatestDownloadUrl(cfgRes.latestDownloadUrl);
      }
      setLatestReleaseMeta(cfgRes?.latestRelease || null);
    } catch (err) {
      setError(err.message || "Không tải được danh sách bản phát hành.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveAppConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await adminApi.updateAppConfig(appConfig);
      if (res?.config) setAppConfig((prev) => ({ ...prev, ...res.config }));
      if (res?.latestDownloadUrl) setLatestDownloadUrl(res.latestDownloadUrl);
      if (res?.latestRelease !== undefined) setLatestReleaseMeta(res.latestRelease);
      toast.success("Đã lưu cấu hình Ứng dụng & Cập nhật tự động!");
    } catch (err) {
      toast.error(err.message || "Không lưu được cấu hình ứng dụng.");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSelectExeFile = (file) => {
    setSelectedFile(file);
    if (!file?.name) return;
    const verMatch = file.name.match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
    if (verMatch) {
      const detectedVer = verMatch[1];
      setVersion(detectedVer);
      if (!title || title.startsWith("SliveFrames v")) {
        setTitle(`SliveFrames v${detectedVer}`);
      }
    }
    const lower = file.name.toLowerCase();
    if (lower.includes("inno")) setInstallerType("inno");
    else if (lower.includes("nsis") || lower.includes("setup")) setInstallerType("nsis");
    else if (lower.includes("portable")) setInstallerType("portable");
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    const cleanVer = version.trim().replace(/^v/i, "");
    if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(cleanVer)) {
      toast.error("Phiên bản phải đúng dạng SemVer (VD: 3.1.0).");
      return;
    }

    setUploading(true);
    setUploadPct(0);
    try {
      if (mode === "upload") {
        if (!selectedFile) {
          toast.error("Vui lòng chọn tệp bộ cài .exe (Inno Setup / NSIS / Portable).");
          setUploading(false);
          return;
        }
        await adminApi.uploadReleaseExe(
          selectedFile,
          {
            version: cleanVer,
            title: title.trim() || `SliveFrames v${cleanVer}`,
            channel,
            installerType,
            isMandatory,
            minSupportedVersion: minSupportedVersion.trim(),
            releaseNotes: releaseNotes.trim(),
            isPublished: true,
          },
          (pct) => setUploadPct(pct),
        );
        toast.success(`Đã tải lên & phát hành bản cập nhật v${cleanVer}!`);
        setSelectedFile(null);
      } else {
        await adminApi.createRelease({
          version: cleanVer,
          title: title.trim() || `SliveFrames v${cleanVer}`,
          channel,
          installerType,
          downloadUrl: externalUrl.trim(),
          fileName: fileNameInput.trim() || `SliveFrames-InnoSetup-${cleanVer}.exe`,
          sha256: sha256Input.trim(),
          isMandatory,
          minSupportedVersion: minSupportedVersion.trim(),
          releaseNotes: releaseNotes.trim(),
          isPublished: true,
        });
        toast.success(`Đã phát hành bản cập nhật v${cleanVer}!`);
      }
      await load();
    } catch (err) {
      toast.error(err.message || "Phát hành thất bại.");
    } finally {
      setUploading(false);
    }
  };

  const togglePublished = async (rel) => {
    setSavingAction(true);
    try {
      await adminApi.updateRelease(rel.id, { isPublished: !rel.isPublished });
      toast.success(!rel.isPublished ? `Đã bật phát hành v${rel.version}` : `Đã tạm ẩn v${rel.version}`);
      await load();
    } catch (err) {
      toast.error(err.message || "Cập nhật thất bại.");
    } finally {
      setSavingAction(false);
    }
  };

  const toggleMandatory = async (rel) => {
    setSavingAction(true);
    try {
      await adminApi.updateRelease(rel.id, { isMandatory: !rel.isMandatory });
      toast.success(!rel.isMandatory ? `Đã đặt bắt buộc cập nhật v${rel.version}` : `Đã bỏ bắt buộc v${rel.version}`);
      await load();
    } catch (err) {
      toast.error(err.message || "Cập nhật thất bại.");
    } finally {
      setSavingAction(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSavingAction(true);
    try {
      await adminApi.deleteRelease(confirmDelete.id);
      toast.success(`Đã xóa bản v${confirmDelete.version}`);
      setConfirmDelete(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Xóa thất bại.");
    } finally {
      setSavingAction(false);
    }
  };

  const resolveDownloadHref = (rel) => {
    const raw = String(rel.downloadUrl || "");
    if (/^https?:\/\//i.test(raw)) return raw;
    return buildApiUrl(raw || `/api/updates/download/${rel.id}`);
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Phát hành &amp; Cập nhật Desktop App từ xa</h1>
          <p>
            Tải lên bộ cài <code>.exe</code> (Inno Setup / NSIS / Portable) để toàn bộ người dùng SliveFrames Desktop tự động nhận thông báo, tải về và cài đặt cập nhật từ xa.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={load} disabled={loading}>
          <RefreshCw size={15} className={loading ? "spin" : ""} />
          <span>Làm mới</span>
        </button>
      </header>

      {error ? <div className="alert-error">{error}</div> : null}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Cấu hình Ứng dụng Desktop &amp; Cập nhật không cần gỡ cài đặt</h2>
            <p>
              Thiết lập chính sách kiểm tra/tải ngầm/cài đè <code>.exe</code> và lấy link tải cố định cho khách hàng (chạy đè bản cũ giữ nguyên dữ liệu).
            </p>
          </div>
          {latestReleaseMeta ? (
            <span className="badge badge-green">
              Bản mới nhất ({appConfig.defaultChannel}): v{latestReleaseMeta.version}
            </span>
          ) : (
            <span className="badge badge-slate">Chưa có bản phát hành</span>
          )}
        </div>

        <div className="smtp-note-box" style={{ marginBottom: "14px", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ flex: "1 1 380px" }}>
            <strong>Link tải bản mới nhất cố định cho khách hàng:</strong>{" "}
            <code>{latestDownloadUrl || buildApiUrl("/api/updates/latest/download")}</code>
            <div className="sub-muted" style={{ marginTop: "4px" }}>
              Khách hàng mới tải cài đặt lần đầu, hoặc khách cũ tải lại từ link này chạy <code>.exe</code> sẽ tự cài đè trực tiếp lên bản cũ (không cần xóa app cũ, không mất dự án/tài khoản tại <code>%APPDATA%\SliveFrames</code>).
            </div>
          </div>
          <div className="btn-row" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                const href = latestDownloadUrl || buildApiUrl("/api/updates/latest/download");
                navigator.clipboard?.writeText(href);
                toast.success("Đã sao chép link tải bản mới nhất!");
              }}
            >
              <Copy size={14} />
              <span>Sao chép link</span>
            </button>
            <a
              href={latestDownloadUrl || buildApiUrl("/api/updates/latest/download")}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
            >
              <Download size={14} />
              <span>Tải thử .exe</span>
            </a>
          </div>
        </div>

        <form className="change-pwd-form" onSubmit={handleSaveAppConfig}>
          <div className="modal-two-col">
            <label className="field-label">
              <span>URL Backend công khai cho link tải &amp; cập nhật (tùy chọn)</span>
              <input
                type="url"
                placeholder="VD: https://api.sliveframes.vn/api (để trống = tự nhận theo máy chủ hiện tại)"
                value={appConfig.publicDownloadBaseUrl}
                onChange={(e) => setAppConfig((p) => ({ ...p, publicDownloadBaseUrl: e.target.value }))}
              />
            </label>
            <div className="modal-three-col">
              <label className="field-label">
                <span>Kênh mặc định</span>
                <select
                  value={appConfig.defaultChannel}
                  onChange={(e) => setAppConfig((p) => ({ ...p, defaultChannel: e.target.value }))}
                >
                  <option value="stable">Stable (Chính thức)</option>
                  <option value="beta">Beta (Thử nghiệm)</option>
                </select>
              </label>
              <label className="field-label">
                <span>Chu kỳ kiểm tra (phút)</span>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={appConfig.checkIntervalMinutes}
                  onChange={(e) =>
                    setAppConfig((p) => ({ ...p, checkIntervalMinutes: Number(e.target.value || 30) }))
                  }
                />
              </label>
              <label className="field-label">
                <span>Phiên bản tối thiểu bắt buộc</span>
                <input
                  type="text"
                  placeholder="VD: 3.0.0"
                  value={appConfig.minSupportedVersion}
                  onChange={(e) => setAppConfig((p) => ({ ...p, minSupportedVersion: e.target.value }))}
                />
              </label>
            </div>
          </div>

          <label className="field-label">
            <span>Thông báo ghim trên hộp thoại cập nhật của Desktop App (tùy chọn)</span>
            <input
              type="text"
              placeholder="VD: Đã nâng cấp chất lượng render 4K và tự cài đè không cần xóa bản cũ."
              value={appConfig.updateNotice}
              onChange={(e) => setAppConfig((p) => ({ ...p, updateNotice: e.target.value }))}
            />
          </label>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={Boolean(appConfig.autoCheckEnabled)}
                onChange={(e) => setAppConfig((p) => ({ ...p, autoCheckEnabled: e.target.checked }))}
              />
              <span>
                <strong>Tự động kiểm tra bản mới</strong> khi khách mở Desktop App và theo chu kỳ định kỳ
              </span>
            </label>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={Boolean(appConfig.autoDownload)}
                onChange={(e) => setAppConfig((p) => ({ ...p, autoDownload: e.target.checked }))}
              />
              <span>
                <strong>Tự động tải ngầm bộ cài .exe sẵn về máy khách</strong> (khách chỉ cần bấm 1 nút "Cài đặt &amp; Khởi động lại", không cần tải thủ công)
              </span>
            </label>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={Boolean(appConfig.silentInstall)}
                onChange={(e) => setAppConfig((p) => ({ ...p, silentInstall: e.target.checked }))}
              />
              <span>
                <strong>Cài đè ngầm trực tiếp (/VERYSILENT)</strong> — tự đóng app cũ, chép đè đúng thư mục đang cài và mở lại app mới
              </span>
            </label>
          </div>

          <div className="change-pwd-actions">
            <button type="submit" className="btn-primary" disabled={savingConfig}>
              <span>{savingConfig ? "Đang lưu cấu hình..." : "Lưu cấu hình ứng dụng"}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="dashboard-split">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Phát hành phiên bản mới</h2>
              <p>Hỗ trợ upload trực tiếp tệp .exe (tự tính SHA-256) hoặc gắn link CDN ngoài</p>
            </div>
            <div className="segmented-control small">
              <button
                type="button"
                className={`seg-btn ${mode === "upload" ? "active" : ""}`}
                onClick={() => setMode("upload")}
              >
                Upload file .exe
              </button>
              <button
                type="button"
                className={`seg-btn ${mode === "url" ? "active" : ""}`}
                onClick={() => setMode("url")}
              >
                Link URL ngoài
              </button>
            </div>
          </div>

          <form className="change-pwd-form" onSubmit={handlePublish}>
            <div className="modal-two-col">
              <label className="field-label">
                <span>Phiên bản (SemVer)</span>
                <input
                  type="text"
                  required
                  placeholder="3.1.0"
                  value={version}
                  onChange={(e) => {
                    const v = e.target.value;
                    setVersion(v);
                    if (!title || title.startsWith("SliveFrames v")) {
                      setTitle(`SliveFrames v${v.replace(/^v/i, "")}`);
                    }
                  }}
                />
              </label>
              <label className="field-label">
                <span>Tiêu đề bản cập nhật</span>
                <input
                  type="text"
                  placeholder="SliveFrames v3.1.0"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
            </div>

            <div className="modal-three-col">
              <label className="field-label">
                <span>Loại bộ cài .exe</span>
                <select value={installerType} onChange={(e) => setInstallerType(e.target.value)}>
                  <option value="inno">Inno Setup (.exe) — Khuyên dùng</option>
                  <option value="nsis">NSIS Setup (.exe)</option>
                  <option value="portable">Portable (.exe)</option>
                </select>
              </label>
              <label className="field-label">
                <span>Kênh phát hành</span>
                <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                  <option value="stable">Stable (Chính thức)</option>
                  <option value="beta">Beta (Thử nghiệm)</option>
                </select>
              </label>
              <label className="field-label">
                <span>Phiên bản tối thiểu (tùy chọn)</span>
                <input
                  type="text"
                  placeholder="VD: 3.0.0"
                  value={minSupportedVersion}
                  onChange={(e) => setMinSupportedVersion(e.target.value)}
                />
              </label>
            </div>

            {mode === "upload" ? (
              <label className="field-label">
                <span>Chọn tệp cài đặt Windows (.exe, tối đa 400MB)</span>
                <input
                  type="file"
                  accept=".exe"
                  onChange={(e) => handleSelectExeFile(e.target.files?.[0] || null)}
                />
                {selectedFile ? (
                  <span className="sub-muted">
                    Đã chọn: <strong>{selectedFile.name}</strong> ({fmtBytes(selectedFile.size)})
                  </span>
                ) : null}
              </label>
            ) : (
              <>
                <label className="field-label">
                  <span>Đường dẫn tải trực tiếp (.exe)</span>
                  <input
                    type="url"
                    required
                    placeholder="https://cdn.sliveframes.vn/SliveFrames-InnoSetup-3.1.0.exe"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                  />
                </label>
                <div className="modal-two-col">
                  <label className="field-label">
                    <span>Tên tệp hiển thị</span>
                    <input
                      type="text"
                      placeholder="SliveFrames-InnoSetup-3.1.0.exe"
                      value={fileNameInput}
                      onChange={(e) => setFileNameInput(e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    <span>Mã SHA-256 (tùy chọn)</span>
                    <input
                      type="text"
                      placeholder="64 ký tự hex..."
                      value={sha256Input}
                      onChange={(e) => setSha256Input(e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}

            <label className="field-label">
              <span>Ghi chú thay đổi (Changelog)</span>
              <textarea
                rows={3}
                className="field-textarea"
                placeholder="- Sửa lỗi...\n- Thêm tính năng..."
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
              />
            </label>

            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={isMandatory}
                onChange={(e) => setIsMandatory(e.target.checked)}
              />
              <span>
                <strong>Bắt buộc cập nhật</strong> (App Desktop sẽ yêu cầu người dùng cập nhật mới được dùng tiếp)
              </span>
            </label>

            {uploading && mode === "upload" ? (
              <div className="upload-progress-box">
                <div className="breakdown-meta">
                  <span>Đang tải bộ cài lên máy chủ...</span>
                  <strong>{uploadPct}%</strong>
                </div>
                <div className="progress-track">
                  <div className="progress-fill tone-blue" style={{ width: `${uploadPct}%` }} />
                </div>
              </div>
            ) : null}

            <div className="change-pwd-actions">
              <button type="submit" className="btn-primary" disabled={uploading}>
                <CloudUpload size={16} />
                <span>{uploading ? `Đang tải lên (${uploadPct}%)...` : "Phát hành bản cập nhật"}</span>
              </button>
            </div>
          </form>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Phiên bản người dùng đang chạy</h2>
              <p>Thống kê từ Desktop App đồng bộ về máy chủ</p>
            </div>
          </div>
          <BreakdownCard title="Phân bổ phiên bản App" items={versionBreakdown} tone="indigo" />
          <div className="smtp-note-box">
            <CheckCircle2 size={16} />
            <div>
              <strong>Cơ chế cập nhật từ xa:</strong> Khi mở App hoặc định kỳ mỗi 30 phút, Desktop App gọi{" "}
              <code>GET /api/updates/check</code>. Nếu có bản mới hơn, App tự tải <code>.exe</code>, kiểm tra mã{" "}
              <code>SHA-256</code>, chạy cài đặt ngầm Inno Setup (<code>/VERYSILENT</code>) và tự khởi động lại.
            </div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Danh sách các bản phát hành ({fmtNumber(items.length)})</h2>
            <p>Quản lý trạng thái phát hành, bật/tắt bắt buộc và theo dõi lượt tải từ Desktop App</p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Phiên bản</th>
                <th>Tệp cài đặt &amp; Kiểu</th>
                <th>Dung lượng / SHA-256</th>
                <th>Lượt tải</th>
                <th>Trạng thái</th>
                <th>Phát hành lúc</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading && items.length === 0 ? (
                <TableRowsSkeleton cols={7} rows={4} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    Chưa có bản phát hành nào. Hãy tải lên tệp <code>SliveFrames-InnoSetup-x.y.z.exe</code> ở khung bên trên.
                  </td>
                </tr>
              ) : (
                items.map((rel) => (
                  <tr key={rel.id}>
                    <td>
                      <div className="video-title-cell">
                        <strong>v{rel.version}</strong>
                        <span>{rel.title}</span>
                      </div>
                    </td>
                    <td>
                      <div className="video-title-cell">
                        <strong>{rel.fileName || "—"}</strong>
                        <span>
                          {rel.installerType === "inno"
                            ? "Inno Setup"
                            : rel.installerType === "nsis"
                              ? "NSIS Setup"
                              : "Portable"}{" "}
                          · {rel.channel}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="video-title-cell">
                        <strong>{fmtBytes(rel.fileSize)}</strong>
                        <span className="mono-hash" title={rel.sha256 || ""}>
                          {rel.sha256 ? `${rel.sha256.slice(0, 16)}…` : "Chưa có SHA-256"}
                        </span>
                      </div>
                    </td>
                    <td><strong>{fmtNumber(rel.downloadCount || 0)}</strong></td>
                    <td>
                      <div className="inline-badges">
                        <span className={`badge ${rel.isPublished ? "badge-green" : "badge-slate"}`}>
                          {rel.isPublished ? "Đang phát hành" : "Đang ẩn"}
                        </span>
                        {rel.isMandatory ? <span className="badge badge-red">Bắt buộc</span> : null}
                      </div>
                    </td>
                    <td>{fmtDateTime(rel.publishedAt || rel.createdAt)}</td>
                    <td className="text-right">
                      <div className="action-group">
                        <button
                          type="button"
                          className="btn-icon"
                          title={rel.isPublished ? "Tạm ẩn bản này" : "Bật phát hành"}
                          disabled={savingAction}
                          onClick={() => togglePublished(rel)}
                        >
                          <CheckCircle2 size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          title={rel.isMandatory ? "Bỏ bắt buộc cập nhật" : "Đặt bắt buộc cập nhật"}
                          disabled={savingAction}
                          onClick={() => toggleMandatory(rel)}
                        >
                          <ShieldAlert size={15} />
                        </button>
                        {rel.sha256 ? (
                          <button
                            type="button"
                            className="btn-icon"
                            title="Sao chép mã SHA-256"
                            onClick={() => {
                              navigator.clipboard?.writeText(rel.sha256);
                              toast.success("Đã sao chép SHA-256.");
                            }}
                          >
                            <Copy size={15} />
                          </button>
                        ) : null}
                        <a
                          href={resolveDownloadHref(rel)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-icon"
                          title="Tải xuống kiểm tra"
                        >
                          {rel.localFileName ? <Download size={15} /> : <ExternalLink size={15} />}
                        </a>
                        <button
                          type="button"
                          className="btn-icon tone-red"
                          title="Xóa bản phát hành"
                          disabled={savingAction}
                          onClick={() => setConfirmDelete(rel)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Xóa bản phát hành?"
        description={confirmDelete ? `Xóa bản v${confirmDelete.version} (${confirmDelete.fileName}) khỏi hệ thống?` : ""}
        confirmLabel="Xóa bản này"
        tone="danger"
        loading={savingAction}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
