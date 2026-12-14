import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Github,
  Pencil,
  RefreshCw,
  Rocket,
  SearchCheck,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { adminApi, buildApiUrl } from "../services/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { BreakdownCard } from "../components/BreakdownCard.jsx";
import { ConfirmModal } from "../components/ConfirmModal.jsx";
import { TableRowsSkeleton } from "../components/Skeleton.jsx";
import { fmtBytes, fmtDateTime, fmtNumber } from "../utils/format.js";

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA256_RE = /^[a-f0-9]{64}$/i;
const DEFAULT_RELEASE_NOTES = "- Cập nhật tính năng mới & tối ưu hiệu năng.";

function suggestNextPatchVersion(items) {
  const topVer = String(items?.[0]?.version || "3.0.0")
    .trim()
    .replace(/^v/i, "")
    .split("-")[0];
  const parts = topVer.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
    return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  }
  return "3.1.0";
}

function getReleaseSourceInfo(rel) {
  if (rel?.localFileName) {
    return { label: "Server cũ", badgeClass: "badge-amber" };
  }
  const url = String(rel?.downloadUrl || "").toLowerCase();
  if (url.includes("github.com/") || url.includes("githubusercontent.com/")) {
    return { label: "GitHub Releases", badgeClass: "badge-blue" };
  }
  return { label: "CDN ngoài", badgeClass: "badge-indigo" };
}

export function ReleasesPage() {
  const toast = useToast();
  const jsonInputRef = useRef(null);

  const [items, setItems] = useState([]);
  const [versionBreakdown, setVersionBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Publish form state (GitHub Releases / External .exe URL)
  const [sourceUrl, setSourceUrl] = useState("");
  const [version, setVersion] = useState("3.1.0");
  const [title, setTitle] = useState("SliveFrames v3.1.0");
  const [channel, setChannel] = useState("stable");
  const [fileName, setFileName] = useState("SliveFrames-Setup-3.1.0.exe");
  const [fileSize, setFileSize] = useState("");
  const [sha256, setSha256] = useState("");
  const [releaseNotes, setReleaseNotes] = useState(DEFAULT_RELEASE_NOTES);
  const [isMandatory, setIsMandatory] = useState(false);

  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState(null);
  const [inspectWarning, setInspectWarning] = useState("");
  const [publishing, setPublishing] = useState(false);

  // App update policy config state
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

  // Row actions & Edit modal
  const [editingRelease, setEditingRelease] = useState(null);
  const [editInspecting, setEditInspecting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [savingAction, setSavingAction] = useState(false);

  const applySuggestedVersion = useCallback((nextVer) => {
    setVersion(nextVer);
    setTitle(`SliveFrames v${nextVer}`);
    setFileName(`SliveFrames-Setup-${nextVer}.exe`);
  }, []);

  const load = useCallback(async ({ syncVersionSuggestion = false } = {}) => {
    setLoading(true);
    setError("");
    try {
      const [relRes, cfgRes] = await Promise.all([
        adminApi.listReleases(),
        adminApi.getAppConfig().catch(() => null),
      ]);
      const loadedItems = relRes.items || [];
      setItems(loadedItems);
      setVersionBreakdown(relRes.appVersionBreakdown || []);
      if (syncVersionSuggestion && loadedItems.length > 0) {
        applySuggestedVersion(suggestNextPatchVersion(loadedItems));
      }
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
  }, [applySuggestedVersion]);

  useEffect(() => {
    load({ syncVersionSuggestion: true });
  }, [load]);

  const handleInspectUrl = async () => {
    const trimmed = sourceUrl.trim();
    if (!trimmed) {
      toast.error("Vui lòng dán link GitHub Release hoặc URL tệp .exe trước.");
      return;
    }
    setInspecting(true);
    setInspectWarning("");
    try {
      const info = await adminApi.inspectReleaseUrl(trimmed);
      setInspectResult(info);
      if (info.downloadUrl) setSourceUrl(info.downloadUrl);
      if (info.version) {
        setVersion(info.version);
        setTitle(info.title || `SliveFrames v${info.version}`);
      } else if (info.title) {
        setTitle(info.title);
      }
      if (info.channel) setChannel(info.channel === "beta" ? "beta" : "stable");
      if (info.fileName) setFileName(info.fileName);
      if (info.fileSize) setFileSize(String(info.fileSize));
      if (info.sha256) setSha256(info.sha256);
      if (info.releaseNotes) setReleaseNotes(info.releaseNotes);
      toast.success(
        info.source === "github_release"
          ? `Đã lấy thông tin từ GitHub Release (${info.fileName})!`
          : `Đã xác thực tệp .exe hợp lệ (${fmtBytes(info.fileSize || 0)})!`,
      );
    } catch (err) {
      setInspectResult(null);
      setInspectWarning(err.message || "Không kiểm tra được đường dẫn này.");
      toast.error(err.message || "Không kiểm tra được đường dẫn.");
    } finally {
      setInspecting(false);
    }
  };

  const handleSelectExeAsset = (assetUrl) => {
    const chosen = inspectResult?.exeAssets?.find((a) => a.downloadUrl === assetUrl);
    if (!chosen) return;
    setSourceUrl(chosen.downloadUrl);
    setFileName(chosen.name || fileName);
    if (chosen.size) setFileSize(String(chosen.size));
    if (chosen.sha256) setSha256(chosen.sha256);
    const verMatch = String(chosen.name || "").match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
    if (verMatch) {
      setVersion(verMatch[1]);
      if (!title || title.startsWith("SliveFrames v")) {
        setTitle(`SliveFrames v${verMatch[1]}`);
      }
    }
  };

  const handleLoadLocalJson = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const meta = JSON.parse(String(reader.result || "{}"));
        const ver = String(meta.version || "").trim().replace(/^v/i, "");
        if (ver) {
          setVersion(ver);
          if (!title || title.startsWith("SliveFrames v")) {
            setTitle(`SliveFrames v${ver}`);
          }
        }
        if (meta.fileName) setFileName(String(meta.fileName));
        if (meta.fileSize) setFileSize(String(meta.fileSize));
        if (meta.sha256) setSha256(String(meta.sha256).trim().toLowerCase());
        toast.success(`Đã nạp metadata từ ${file.name}${ver ? ` (v${ver})` : ""}!`);
      } catch {
        toast.error("Tệp latest-release.json không đúng định dạng JSON.");
      }
    };
    reader.readAsText(file, "utf8");
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    const cleanVer = version.trim().replace(/^v/i, "");
    if (!SEMVER_RE.test(cleanVer)) {
      toast.error("Phiên bản phải đúng dạng SemVer (VD: 3.1.0).");
      return;
    }
    const cleanUrl = sourceUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      toast.error("Vui lòng nhập URL tải .exe hợp lệ (https://...).");
      return;
    }
    if (/^https?:\/\/github\.com\/[^/]+\/[^/]+\/releases\/tag\//i.test(cleanUrl)) {
      toast.error("Hãy bấm 'Lấy từ GitHub / Kiểm tra' để tự lấy link tải tệp .exe trực tiếp.");
      return;
    }
    const cleanSha = sha256.trim().toLowerCase();
    if (cleanSha && !SHA256_RE.test(cleanSha)) {
      toast.error("Mã SHA-256 phải gồm đúng 64 ký tự hex (hoặc để trống).");
      return;
    }

    setPublishing(true);
    try {
      await adminApi.createRelease({
        version: cleanVer,
        title: title.trim() || `SliveFrames v${cleanVer}`,
        channel,
        installerType: "inno",
        downloadUrl: cleanUrl,
        fileName: fileName.trim() || `SliveFrames-Setup-${cleanVer}.exe`,
        fileSize: Math.max(0, Number(fileSize || 0)),
        sha256: cleanSha,
        isMandatory,
        releaseNotes: releaseNotes.trim(),
        isPublished: true,
      });
      toast.success(`Đã phát hành bản cập nhật v${cleanVer}!`);
      setSourceUrl("");
      setFileSize("");
      setSha256("");
      setReleaseNotes(DEFAULT_RELEASE_NOTES);
      setIsMandatory(false);
      setInspectResult(null);
      setInspectWarning("");
      await load({ syncVersionSuggestion: true });
    } catch (err) {
      toast.error(err.message || "Phát hành thất bại.");
    } finally {
      setPublishing(false);
    }
  };

  const handleSaveAppConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await adminApi.updateAppConfig(appConfig);
      if (res?.config) setAppConfig((prev) => ({ ...prev, ...res.config }));
      if (res?.latestDownloadUrl) setLatestDownloadUrl(res.latestDownloadUrl);
      if (res?.latestRelease !== undefined) setLatestReleaseMeta(res.latestRelease);
      toast.success("Đã lưu chính sách cập nhật Desktop App!");
    } catch (err) {
      toast.error(err.message || "Không lưu được cấu hình ứng dụng.");
    } finally {
      setSavingConfig(false);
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

  const openEditModal = (rel) => {
    setEditingRelease({
      id: rel.id,
      version: rel.version,
      title: rel.title || `SliveFrames v${rel.version}`,
      downloadUrl: /^https?:\/\//i.test(String(rel.downloadUrl || "")) ? rel.downloadUrl : "",
      fileName: rel.fileName || `SliveFrames-Setup-${rel.version}.exe`,
      fileSize: rel.fileSize ? String(rel.fileSize) : "",
      sha256: rel.sha256 || "",
      channel: rel.channel === "beta" ? "beta" : "stable",
      releaseNotes: rel.releaseNotes || "",
      isMandatory: Boolean(rel.isMandatory),
      isPublished: rel.isPublished !== false,
    });
  };

  const handleInspectEditUrl = async () => {
    if (!editingRelease?.downloadUrl?.trim()) {
      toast.error("Vui lòng nhập đường dẫn GitHub Release hoặc URL tệp .exe.");
      return;
    }
    setEditInspecting(true);
    try {
      const info = await adminApi.inspectReleaseUrl(editingRelease.downloadUrl.trim());
      setEditingRelease((prev) =>
        prev
          ? {
              ...prev,
              downloadUrl: info.downloadUrl || prev.downloadUrl,
              fileName: info.fileName || prev.fileName,
              fileSize: info.fileSize ? String(info.fileSize) : prev.fileSize,
              sha256: info.sha256 || prev.sha256,
              releaseNotes: info.releaseNotes || prev.releaseNotes,
            }
          : null,
      );
      toast.success("Đã kiểm tra và cập nhật thông tin tệp .exe!");
    } catch (err) {
      toast.error(err.message || "Không kiểm tra được đường dẫn.");
    } finally {
      setEditInspecting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingRelease) return;
    const cleanSha = String(editingRelease.sha256 || "").trim().toLowerCase();
    if (cleanSha && !SHA256_RE.test(cleanSha)) {
      toast.error("Mã SHA-256 phải gồm đúng 64 ký tự hex (hoặc để trống).");
      return;
    }
    const cleanUrl = String(editingRelease.downloadUrl || "").trim();
    if (cleanUrl && /^https?:\/\/github\.com\/[^/]+\/[^/]+\/releases\/tag\//i.test(cleanUrl)) {
      toast.error("Hãy bấm 'Kiểm tra link' để lấy URL tải .exe trực tiếp thay vì link trang releases/tag.");
      return;
    }

    setSavingAction(true);
    try {
      await adminApi.updateRelease(editingRelease.id, {
        title: editingRelease.title.trim() || `SliveFrames v${editingRelease.version}`,
        ...(cleanUrl ? { downloadUrl: cleanUrl } : {}),
        fileName: editingRelease.fileName.trim(),
        fileSize: Math.max(0, Number(editingRelease.fileSize || 0)),
        sha256: cleanSha,
        channel: editingRelease.channel,
        releaseNotes: editingRelease.releaseNotes.trim(),
        isMandatory: Boolean(editingRelease.isMandatory),
        isPublished: Boolean(editingRelease.isPublished),
      });
      toast.success(`Đã cập nhật bản phát hành v${editingRelease.version}`);
      setEditingRelease(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Lưu thay đổi thất bại.");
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

  const cleanShaInput = sha256.trim();
  const shaValidState = !cleanShaInput ? "empty" : SHA256_RE.test(cleanShaInput) ? "valid" : "invalid";
  const permanentLatestHref = latestDownloadUrl || buildApiUrl("/api/updates/latest/download");

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Phát hành &amp; Cập nhật Desktop App (GitHub Releases)</h1>
          <p>
            Đẩy bộ cài Inno Setup <code>.exe</code> lên GitHub Releases rồi dán link vào đây — Backend chỉ điều hướng{" "}
            <code>302 Redirect</code> nhẹ nhàng, không tốn dung lượng hay băng thông server.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => load()} disabled={loading}>
          <RefreshCw size={15} className={loading ? "spin" : ""} />
          <span>Làm mới</span>
        </button>
      </header>

      {error ? <div className="alert-error">{error}</div> : null}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Link tải bản mới nhất cố định cho khách hàng</h2>
            <p>
              Link này tự động chuyển hướng (302) tới tệp <code>.exe</code> mới nhất trên GitHub Releases. Khách chạy đè
              bản cũ không cần gỡ, giữ nguyên toàn bộ dữ liệu tại <code>%APPDATA%\SliveFrames</code>.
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

        <div className="smtp-note-box" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ flex: "1 1 380px" }}>
            <code>{permanentLatestHref}</code>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-secondary small"
              onClick={() => {
                navigator.clipboard?.writeText(permanentLatestHref);
                toast.success("Đã sao chép link tải bản mới nhất!");
              }}
            >
              <Copy size={14} />
              <span>Sao chép link</span>
            </button>
            <a href={permanentLatestHref} target="_blank" rel="noreferrer" className="btn-secondary small">
              <Download size={14} />
              <span>Tải thử .exe</span>
            </a>
          </div>
        </div>
      </section>

      <section className="dashboard-split">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Phát hành phiên bản mới</h2>
              <p>Dán link GitHub Release (trang tag hoặc link tải .exe) để tự động điền thông tin</p>
            </div>
            <button
              type="button"
              className="btn-secondary small"
              onClick={() => jsonInputRef.current?.click()}
              title="Đọc metadata phiên bản, dung lượng và SHA-256 từ tệp dist/latest-release.json trên máy bạn (không upload file .exe)"
            >
              <FileJson size={14} />
              <span>Nạp latest-release.json</span>
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: "none" }}
              onChange={(e) => {
                handleLoadLocalJson(e.target.files?.[0] || null);
                e.target.value = "";
              }}
            />
          </div>

          <form className="change-pwd-form" onSubmit={handlePublish}>
            <label className="field-label">
              <span>Link GitHub Release hoặc URL tải .exe trực tiếp</span>
              <div className="url-inspect-row">
                <input
                  type="url"
                  required
                  placeholder="https://github.com/<user>/<repo>/releases/tag/v3.1.0 hoặc .../releases/download/.../SliveFrames-Setup-3.1.0.exe"
                  value={sourceUrl}
                  onChange={(e) => {
                    setSourceUrl(e.target.value);
                    setInspectResult(null);
                    setInspectWarning("");
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={inspecting || !sourceUrl.trim()}
                  onClick={handleInspectUrl}
                >
                  {inspecting ? <RefreshCw size={15} className="spin" /> : <Github size={15} />}
                  <span>{inspecting ? "Đang lấy..." : "Lấy từ GitHub / Kiểm tra"}</span>
                </button>
              </div>
            </label>

            {inspectResult ? (
              <div className="verify-banner ok">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <SearchCheck size={16} />
                  <span>
                    Đã xác thực tệp <code>.exe</code> hợp lệ: <strong>{inspectResult.fileName}</strong> (
                    {fmtBytes(inspectResult.fileSize || 0)})
                    {inspectResult.sha256 ? " · Đã nhận SHA-256" : ""}
                  </span>
                </div>
                {inspectResult.exeAssets?.length > 1 ? (
                  <select
                    value={sourceUrl}
                    onChange={(e) => handleSelectExeAsset(e.target.value)}
                    style={{ padding: "4px 8px", borderRadius: "8px", fontSize: "12px" }}
                  >
                    {inspectResult.exeAssets.map((a) => (
                      <option key={a.downloadUrl} value={a.downloadUrl}>
                        {a.name} ({fmtBytes(a.size)})
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            ) : null}

            {inspectWarning ? (
              <div className="verify-banner warn">
                <span>{inspectWarning}</span>
              </div>
            ) : null}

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
                    const cleanV = v.trim().replace(/^v/i, "");
                    setVersion(v);
                    if (!title || title.startsWith("SliveFrames v")) {
                      setTitle(`SliveFrames v${cleanV}`);
                    }
                    if (!fileName || fileName.startsWith("SliveFrames-Setup-")) {
                      setFileName(`SliveFrames-Setup-${cleanV || "3.1.0"}.exe`);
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
                <span>Kênh phát hành</span>
                <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                  <option value="stable">Stable (Chính thức)</option>
                  <option value="beta">Beta (Thử nghiệm)</option>
                </select>
              </label>
              <label className="field-label">
                <span>Tên tệp hiển thị (.exe)</span>
                <input
                  type="text"
                  placeholder="SliveFrames-Setup-3.1.0.exe"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                />
              </label>
              <label className="field-label">
                <span>Dung lượng (bytes){fileSize ? ` · ${fmtBytes(Number(fileSize || 0))}` : ""}</span>
                <input
                  type="number"
                  min={0}
                  placeholder="VD: 118420992"
                  value={fileSize}
                  onChange={(e) => setFileSize(e.target.value)}
                />
              </label>
            </div>

            <label className="field-label">
              <div className="release-form-toolbar">
                <span>Mã SHA-256 (khuyên dùng để Desktop App kiểm tra toàn vẹn)</span>
                {shaValidState === "valid" ? (
                  <span className="input-hint-row ok">Hợp lệ (64 ký tự hex)</span>
                ) : shaValidState === "invalid" ? (
                  <span className="input-hint-row bad">Chưa đủ 64 ký tự hex</span>
                ) : (
                  <span className="input-hint-row">Lấy từ GitHub hoặc dist/latest-release.json</span>
                )}
              </div>
              <input
                type="text"
                className="mono-hash"
                placeholder="64 ký tự hex (tự động điền khi bấm Lấy từ GitHub hoặc Nạp latest-release.json)"
                value={sha256}
                onChange={(e) => setSha256(e.target.value)}
              />
            </label>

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
                <strong>Bắt buộc cập nhật</strong> (App Desktop yêu cầu người dùng cập nhật mới được tiếp tục)
              </span>
            </label>

            <div className="change-pwd-actions">
              <button type="submit" className="btn-primary" disabled={publishing}>
                <Rocket size={16} />
                <span>{publishing ? "Đang phát hành..." : "Phát hành phiên bản"}</span>
              </button>
            </div>
          </form>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Phiên bản người dùng &amp; Cơ chế cập nhật</h2>
              <p>Thống kê từ Desktop App đồng bộ về máy chủ</p>
            </div>
          </div>

          <BreakdownCard title="Phân bổ phiên bản App" items={versionBreakdown} tone="indigo" />

          <div className="release-steps-list">
            <div className="release-step-item">
              <span className="release-step-num">1</span>
              <div>
                <strong>Build bộ cài Inno Setup:</strong> Chạy <code>npm run release:patch</code> để tạo{" "}
                <code>SliveFrames-Setup-x.y.z.exe</code> và <code>latest-release.json</code>.
              </div>
            </div>
            <div className="release-step-item">
              <span className="release-step-num">2</span>
              <div>
                <strong>Tải lên GitHub Releases:</strong> Đính kèm tệp <code>.exe</code> (và{" "}
                <code>latest-release.json</code> nếu muốn tự lấy SHA-256) vào Release mới trên GitHub.
              </div>
            </div>
            <div className="release-step-item">
              <span className="release-step-num">3</span>
              <div>
                <strong>Dán link &amp; Phát hành:</strong> Dán link Release rồi bấm <strong>Lấy từ GitHub</strong> để
                tự điền toàn bộ thông tin, sau đó bấm <strong>Phát hành phiên bản</strong>.
              </div>
            </div>
          </div>

          <div className="smtp-note-box">
            <CheckCircle2 size={16} />
            <div>
              <strong>Cơ chế cập nhật thực tế:</strong> Khi mở App hoặc định kỳ mỗi{" "}
              <code>{appConfig.checkIntervalMinutes}</code> phút, Desktop App gọi{" "}
              <code>GET /api/updates/check</code>. Backend trả metadata + link đếm lượt tải{" "}
              <code>302 Redirect</code> thẳng sang GitHub Releases (không tốn băng thông server). App tải{" "}
              <code>.exe</code>, kiểm tra header PE (<code>MZ</code>) + <code>SHA-256</code>, chạy cài đè{" "}
              <code>/VERYSILENT /DIR=&quot;...&quot;</code> (giữ nguyên 100% dữ liệu ở{" "}
              <code>%APPDATA%\SliveFrames</code>) và tự khởi động lại.
            </div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Danh sách các bản phát hành ({fmtNumber(items.length)})</h2>
            <p>Quản lý link GitHub Releases, chỉnh sửa metadata, bật/tắt bắt buộc và theo dõi lượt tải</p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Phiên bản</th>
                <th>Tệp cài đặt &amp; Nguồn</th>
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
                    Chưa có bản phát hành nào. Hãy dán link GitHub Release ở khung bên trên để phát hành bản đầu tiên.
                  </td>
                </tr>
              ) : (
                items.map((rel) => {
                  const sourceInfo = getReleaseSourceInfo(rel);
                  return (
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
                          <div className="inline-badges">
                            <span className={`badge mini ${sourceInfo.badgeClass}`}>{sourceInfo.label}</span>
                            <span>
                              Windows x64 · {rel.channel}
                            </span>
                          </div>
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
                            title="Chỉnh sửa bản phát hành"
                            disabled={savingAction}
                            onClick={() => openEditModal(rel)}
                          >
                            <Pencil size={15} />
                          </button>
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
                            title="Mở link tải xuống kiểm tra"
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Chính sách tự động cập nhật Desktop App</h2>
            <p>Điều khiển hành vi kiểm tra, tải ngầm và cài đè của ứng dụng khách từ xa</p>
          </div>
        </div>

        <form className="change-pwd-form" onSubmit={handleSaveAppConfig}>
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
              <span>Chu kỳ tự kiểm tra (phút)</span>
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
                placeholder="VD: 3.0.0 (tùy chọn)"
                value={appConfig.minSupportedVersion}
                onChange={(e) => setAppConfig((p) => ({ ...p, minSupportedVersion: e.target.value }))}
              />
            </label>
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

          <div className="policy-toggle-grid">
            <label className="policy-toggle-card">
              <input
                type="checkbox"
                checked={Boolean(appConfig.autoCheckEnabled)}
                onChange={(e) => setAppConfig((p) => ({ ...p, autoCheckEnabled: e.target.checked }))}
              />
              <span>
                <strong>Tự kiểm tra bản mới</strong>
                <br />
                Kiểm tra ngay khi mở app và theo chu kỳ định kỳ.
              </span>
            </label>
            <label className="policy-toggle-card">
              <input
                type="checkbox"
                checked={Boolean(appConfig.autoDownload)}
                onChange={(e) => setAppConfig((p) => ({ ...p, autoDownload: e.target.checked }))}
              />
              <span>
                <strong>Tự tải ngầm từ GitHub</strong>
                <br />
                Tải sẵn bộ cài về máy, khách chỉ bấm 1 nút để cài.
              </span>
            </label>
            <label className="policy-toggle-card">
              <input
                type="checkbox"
                checked={Boolean(appConfig.silentInstall)}
                onChange={(e) => setAppConfig((p) => ({ ...p, silentInstall: e.target.checked }))}
              />
              <span>
                <strong>Cài đè ngầm (/VERYSILENT)</strong>
                <br />
                Tự đóng app cũ, chép đè đúng thư mục cài và mở lại.
              </span>
            </label>
          </div>

          <details className="advanced-details">
            <summary>Cài đặt nâng cao: URL Backend công khai (nếu dùng tên miền riêng)</summary>
            <div className="advanced-details-body">
              <label className="field-label">
                <span>URL Backend công khai cho link kiểm tra &amp; điều hướng tải (để trống = tự nhận theo máy chủ)</span>
                <input
                  type="url"
                  placeholder="VD: https://api.sliveframes.vn/api"
                  value={appConfig.publicDownloadBaseUrl}
                  onChange={(e) => setAppConfig((p) => ({ ...p, publicDownloadBaseUrl: e.target.value }))}
                />
              </label>
            </div>
          </details>

          <div className="change-pwd-actions">
            <button type="submit" className="btn-primary" disabled={savingConfig}>
              <span>{savingConfig ? "Đang lưu chính sách..." : "Lưu chính sách cập nhật"}</span>
            </button>
          </div>
        </form>
      </section>

      {editingRelease ? (
        <div className="modal-overlay" onClick={() => !savingAction && setEditingRelease(null)}>
          <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head-row">
              <h3>Chỉnh sửa bản phát hành v{editingRelease.version}</h3>
              <button
                type="button"
                className="icon-close"
                disabled={savingAction}
                onClick={() => setEditingRelease(null)}
              >
                <X size={16} />
              </button>
            </div>

            <form className="change-pwd-form" onSubmit={handleSaveEdit}>
              <label className="field-label">
                <span>Đường dẫn GitHub Release / URL tệp .exe</span>
                <div className="url-inspect-row">
                  <input
                    type="url"
                    placeholder="https://github.com/<user>/<repo>/releases/download/..."
                    value={editingRelease.downloadUrl}
                    onChange={(e) => setEditingRelease((p) => ({ ...p, downloadUrl: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn-secondary small"
                    disabled={editInspecting || !editingRelease.downloadUrl.trim()}
                    onClick={handleInspectEditUrl}
                  >
                    {editInspecting ? <RefreshCw size={14} className="spin" /> : <SearchCheck size={14} />}
                    <span>{editInspecting ? "Đang kiểm tra..." : "Kiểm tra link"}</span>
                  </button>
                </div>
              </label>

              <div className="modal-two-col">
                <label className="field-label">
                  <span>Tiêu đề bản cập nhật</span>
                  <input
                    type="text"
                    value={editingRelease.title}
                    onChange={(e) => setEditingRelease((p) => ({ ...p, title: e.target.value }))}
                  />
                </label>
                <label className="field-label">
                  <span>Kênh phát hành</span>
                  <select
                    value={editingRelease.channel}
                    onChange={(e) => setEditingRelease((p) => ({ ...p, channel: e.target.value }))}
                  >
                    <option value="stable">Stable (Chính thức)</option>
                    <option value="beta">Beta (Thử nghiệm)</option>
                  </select>
                </label>
              </div>

              <div className="modal-two-col">
                <label className="field-label">
                  <span>Tên tệp .exe</span>
                  <input
                    type="text"
                    value={editingRelease.fileName}
                    onChange={(e) => setEditingRelease((p) => ({ ...p, fileName: e.target.value }))}
                  />
                </label>
                <label className="field-label">
                  <span>
                    Dung lượng (bytes)
                    {editingRelease.fileSize ? ` · ${fmtBytes(Number(editingRelease.fileSize || 0))}` : ""}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={editingRelease.fileSize}
                    onChange={(e) => setEditingRelease((p) => ({ ...p, fileSize: e.target.value }))}
                  />
                </label>
              </div>

              <label className="field-label">
                <span>Mã SHA-256 (64 ký tự hex)</span>
                <input
                  type="text"
                  className="mono-hash"
                  value={editingRelease.sha256}
                  onChange={(e) => setEditingRelease((p) => ({ ...p, sha256: e.target.value }))}
                />
              </label>

              <label className="field-label">
                <span>Ghi chú thay đổi (Changelog)</span>
                <textarea
                  rows={3}
                  className="field-textarea"
                  value={editingRelease.releaseNotes}
                  onChange={(e) => setEditingRelease((p) => ({ ...p, releaseNotes: e.target.value }))}
                />
              </label>

              <div className="modal-two-col">
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={Boolean(editingRelease.isPublished)}
                    onChange={(e) => setEditingRelease((p) => ({ ...p, isPublished: e.target.checked }))}
                  />
                  <span>Đang phát hành công khai</span>
                </label>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={Boolean(editingRelease.isMandatory)}
                    onChange={(e) => setEditingRelease((p) => ({ ...p, isMandatory: e.target.checked }))}
                  />
                  <span>Bắt buộc cập nhật</span>
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={savingAction}
                  onClick={() => setEditingRelease(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn-primary" disabled={savingAction}>
                  {savingAction ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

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
