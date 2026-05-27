/**
 * EnvironmentCheckWorkspace — dedicated workspace for the environment_check Skill.
 *
 * Category: Runtime 工具
 * Purpose: Check installed dev tools (python, node, git, ffmpeg).
 *
 * Authority constraints:
 *   - checks run in main process only (constrained execFile)
 *   - renderer only invokes safe IPC (skill:environmentCheck)
 *   - no install / repair / pip / npm / shell / freeform command
 *   - download via main process only (safe HTTP GET to Downloads/Woden)
 *   - no auto-install, no shell, no subprocess
 *
 * UX constraints (Runtime Workspace UI Rules v0):
 *   - left = primary operation area (58% width)
 *   - right = status/result (42% width)
 *   - primary button = visually dominant (emerald, full width, tall)
 *   - safety details = collapsed (when applicable)
 *   - neutral workspace style (white/zinc palette)
 *
 * v3 changes (download flow):
 *   - When tool.downloadUrl is a direct download link (has file extension):
 *     → show "下载安装文件" button
 *     → click shows confirmation: "是否下载 [Tool Name] 安装文件？"
 *     → user confirms → download via IPC to Downloads/Woden
 *     → progress shown during download
 *     → on complete → "下载完成" with file info + "打开下载目录"
 *   - When tool.downloadUrl is a download page (no file extension):
 *     → show "打开官方下载页" button
 *     → click opens page in default browser via shell.openExternal
 *   - "打开国内方案" always copies china-friendly text to clipboard
 *   - No auto-install, no shell commands, no PATH modification
 */

import { useCallback, useState, useRef, useEffect } from "react";
import { ArrowLeft, Check, X, Monitor, Loader2, RefreshCw, AlertTriangle, Info, ExternalLink, ClipboardCopy, Download, FolderOpen } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import { environmentToolInstallGuidance } from "../../../shared/environmentToolInstallGuidance";
import type { ToolInstallGuidance } from "../../../shared/environmentToolInstallGuidance";

// ── Types ───────────────────────────────────────────────────────────────────

interface EnvironmentCheckItem {
  tool: string;
  command: string;
  status: "installed" | "missing" | "error";
  version?: string;
  note?: string;
}

interface EnvironmentCheckResult {
  items: EnvironmentCheckItem[];
  summary: string;
  checkedAt: string;
}

interface EnvironmentCheckWorkspaceProps {
  skill: HubSkillDefinition;
  onBack: () => void;
}

type DownloadState =
  | { kind: "idle" }
  | { kind: "confirming" }
  | { kind: "downloading"; percent: number; bytes: number; total: number }
  | { kind: "complete"; filePath: string; fileName: string }
  | { kind: "error"; message: string };

// ── Clipboard helper — safe text copy (renderer-safe) ──────────────────────

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ── Detect if URL is a direct download link (has file extension) ───────────

function isDirectDownloadUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const pathname = parsed.pathname;
    return /\.(exe|msi|7z|zip|tar\.gz|tgz|dmg|pkg|deb|rpm)$/i.test(pathname);
  } catch {
    return false;
  }
}

// ── Single tool status row ──────────────────────────────────────────────────

function ToolStatusRow({ item }: { item: EnvironmentCheckItem }) {
  const isInstalled = item.status === "installed";
  const isMissing = item.status === "missing";

  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        {/* Status icon */}
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            isInstalled
              ? "bg-emerald-100 text-emerald-600"
              : isMissing
              ? "bg-red-100 text-red-500"
              : "bg-amber-100 text-amber-500"
          }`}
        >
          {isInstalled ? (
            <Check size={13} />
          ) : isMissing ? (
            <X size={13} />
          ) : (
            <AlertTriangle size={13} />
          )}
        </span>

        {/* Tool info */}
        <div>
          <p className="text-sm font-semibold text-zinc-800">{item.tool}</p>
          <p className="text-[10px] text-zinc-400">
            {item.command} {item.version ? `v${item.version}` : ""}
          </p>
        </div>
      </div>

      {/* Status badge */}
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
          isInstalled
            ? "bg-emerald-50 text-emerald-600"
            : isMissing
            ? "bg-red-50 text-red-500"
            : "bg-amber-50 text-amber-600"
        }`}
      >
        {isInstalled ? "已安装" : isMissing ? "未安装" : "错误"}
      </span>
    </div>
  );
}

// ── Status summary card ─────────────────────────────────────────────────────

function StatusSummary({ items }: { items: EnvironmentCheckItem[] }) {
  const installed = items.filter((i) => i.status === "installed").length;
  const missing = items.filter((i) => i.status === "missing").length;
  const errors = items.filter((i) => i.status === "error").length;
  const total = items.length;

  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-600">检查结果</span>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1 text-emerald-600">
            <Check size={10} />
            {installed}/{total}
          </span>
          {missing > 0 && (
            <span className="flex items-center gap-1 text-red-500">
              <X size={10} />
              {missing} 缺失
            </span>
          )}
          {errors > 0 && (
            <span className="flex items-center gap-1 text-amber-500">
              <AlertTriangle size={10} />
              {errors} 错误
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Confirmation Dialog Component ──────────────────────────────────────────

function ConfirmDialog({
  toolName,
  onConfirm,
  onCancel,
}: {
  toolName: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-3">
      <p className="text-xs font-semibold text-zinc-800">
        是否下载 {toolName} 安装文件？
      </p>
      <p className="text-[10px] text-zinc-500">
        下载完成后请手动安装。Woden 不会自动安装或修改系统设置。
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-[11px] font-medium text-white hover:bg-amber-700 active:bg-amber-800 transition-colors"
        >
          <Download size={12} />
          确认下载
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 active:bg-zinc-100 transition-colors"
        >
          取消
        </button>
      </div>
    </div>
  );
}

// ── Download Progress Component ────────────────────────────────────────────

function DownloadProgressBar({ percent, bytes, total }: { percent: number; bytes: number; total: number }) {
  const displayPercent = Math.min(percent, 100);
  const formattedBytes = (bytes / 1024 / 1024).toFixed(1);
  const formattedTotal = total > 0 ? (total / 1024 / 1024).toFixed(1) : "?";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[10px] text-zinc-500">
        <span className="flex items-center gap-1">
          <Loader2 size={10} className="animate-spin text-amber-500" />
          下载中…
        </span>
        <span>{displayPercent}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
        <div
          className="h-full rounded-full bg-amber-500 transition-all duration-300 ease-out"
          style={{ width: `${displayPercent}%` }}
        />
      </div>
      <p className="text-[9px] text-zinc-400 text-right">
        {formattedBytes} MB / {formattedTotal} MB
      </p>
    </div>
  );
}

// ── Download Complete Component ────────────────────────────────────────────

function DownloadCompleteCard({
  toolName,
  fileName,
  filePath,
  onOpenFolder,
  onDismiss,
}: {
  toolName: string;
  fileName: string;
  filePath: string;
  onOpenFolder: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 space-y-2.5">
      <div className="flex items-center gap-1.5">
        <Check size={14} className="text-emerald-600" />
        <span className="text-xs font-semibold text-emerald-700">下载完成</span>
      </div>

      <p className="text-[11px] text-zinc-600 leading-relaxed">
        下载完成，请手动安装。安装完成后重启 Woden 并点击重新检查。
      </p>

      <div className="rounded-lg border border-emerald-100 bg-white px-3 py-2 text-[10px] text-zinc-500 space-y-1">
        <p><span className="font-medium text-zinc-700">文件名：</span>{fileName}</p>
        <p className="break-all"><span className="font-medium text-zinc-700">路径：</span>{filePath}</p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onOpenFolder}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 active:bg-emerald-100 transition-colors"
        >
          <FolderOpen size={12} />
          打开下载目录
        </button>
      </div>
    </div>
  );
}

// ── Guidance card for a single missing tool ────────────────────────────────

function MissingToolGuidanceCard({
  toolName,
  guidance,
  onRecheck,
}: {
  toolName: string;
  guidance: ToolInstallGuidance;
  onRecheck: () => void;
}) {
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [downloadState, setDownloadState] = useState<DownloadState>({ kind: "idle" });
  const statusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDirectDownload = isDirectDownloadUrl(guidance.downloadUrl);

  // Cleanup download event listener
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
      }
    };
  }, []);

  const showStatus = useCallback((msg: string) => {
    if (statusTimeoutRef.current) clearTimeout(statusTimeoutRef.current);
    setActionStatus(msg);
    statusTimeoutRef.current = setTimeout(() => {
      setActionStatus(null);
    }, 3000);
  }, []);

  const handleOpenOfficial = useCallback(async () => {
    // For direct download URLs: show confirmation
    if (isDirectDownload) {
      setDownloadState({ kind: "confirming" });
      return;
    }

    // For download page URLs: open in browser
    try {
      await window.workspace.skills.openDownloadPage(guidance.officialUrl);
      showStatus("已打开下载页面");
    } catch {
      // Fallback to clipboard if openExternal fails
      const ok = await copyToClipboard(guidance.officialUrl);
      showStatus(ok ? "链接已复制" : "复制失败，请手动复制 URL");
    }
  }, [guidance.officialUrl, isDirectDownload, showStatus]);

  const handleStartDownload = useCallback(async () => {
    setDownloadState({ kind: "downloading", percent: 0, bytes: 0, total: 0 });

    try {
      // Listen for download events
      const cleanup = window.workspace.skills.onDownloadEvent((event) => {
        if (event.type === "progress" && event.progress) {
          setDownloadState({
            kind: "downloading",
            percent: event.progress.percent,
            bytes: event.progress.bytes,
            total: event.progress.total,
          });
        } else if (event.type === "complete" && event.filePath && event.fileName) {
          setDownloadState({
            kind: "complete",
            filePath: event.filePath,
            fileName: event.fileName,
          });
        } else if (event.type === "error" && event.error) {
          setDownloadState({ kind: "error", message: event.error });
        }
      });

      cleanupRef.current = cleanup;

      // Start download via main process
      const result = await window.workspace.skills.downloadTool(toolName, guidance.downloadUrl);

      if (result.success && result.filePath) {
        // Extract filename from path
        const fileName = result.fileName || result.filePath.split(/[/\\]/).pop() || toolName;
        setDownloadState({
          kind: "complete",
          filePath: result.filePath,
          fileName,
        });
      } else {
        setDownloadState({
          kind: "error",
          message: result.error || "下载失败",
        });
      }
    } catch (err) {
      setDownloadState({
        kind: "error",
        message: err instanceof Error ? err.message : "下载失败",
      });
    }
  }, [toolName, guidance.downloadUrl]);

  const handleCancelDownload = useCallback(() => {
    setDownloadState({ kind: "idle" });
  }, []);

  const handleOpenFolder = useCallback(async () => {
    try {
      if (downloadState.kind === "complete") {
        await window.workspace.showItemInFolder(downloadState.filePath);
      }
    } catch {
      // Fallback
      const downloadDir = await window.workspace.skills.getDownloadDir();
      showStatus(`下载目录: ${downloadDir}`);
    }
  }, [downloadState, showStatus]);

  const handleOpenChinaFriendly = useCallback(async () => {
    const ok = await copyToClipboard(guidance.chinaFriendly);
    if (ok) {
      showStatus("已复制国内方案信息");
    } else {
      showStatus("复制失败，请手动复制内容");
    }
  }, [guidance.chinaFriendly, showStatus]);

  return (
    <div className="rounded-lg border border-amber-200 bg-white px-4 py-3.5">
      {/* Card header: [Tool Name] 未安装 */}
      <p className="text-sm font-bold text-zinc-800 mb-3">
        {guidance.name} <span className="font-medium text-red-500">未安装</span>
      </p>

      <div className="space-y-2.5 text-[11px] text-zinc-600">
        {/* 用途 */}
        <div>
          <span className="font-semibold text-zinc-700">用途：</span>
          {guidance.purpose}
        </div>

        {/* 推荐安装 */}
        <div>
          <span className="font-semibold text-zinc-700">推荐安装：</span>
          <ul className="mt-1 space-y-1">
            <li className="flex items-start gap-1.5">
              <span className="shrink-0 font-medium text-zinc-700">官方下载：</span>
              <span className="text-amber-700 select-all break-all">{guidance.officialUrl}</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="shrink-0 font-medium text-zinc-700">国内可用方案：</span>
              <span className="text-amber-700">{guidance.chinaFriendly}</span>
            </li>
          </ul>
        </div>

        {/* 安装步骤 */}
        <div>
          <span className="font-semibold text-zinc-700">安装步骤：</span>
          <ol className="list-decimal list-inside mt-1 space-y-0.5 text-zinc-500">
            <li>{isDirectDownload ? "下载安装文件" : "打开下载页面"}</li>
            <li>按页面提示完成安装</li>
            <li>重启 Woden</li>
            <li>点击「重新检查」</li>
          </ol>
        </div>

        {/* Confirmation dialog */}
        {downloadState.kind === "confirming" && (
          <ConfirmDialog
            toolName={guidance.name}
            onConfirm={handleStartDownload}
            onCancel={handleCancelDownload}
          />
        )}

        {/* Download progress */}
        {downloadState.kind === "downloading" && (
          <DownloadProgressBar
            percent={downloadState.percent}
            bytes={downloadState.bytes}
            total={downloadState.total}
          />
        )}

        {/* Download complete */}
        {downloadState.kind === "complete" && (
          <DownloadCompleteCard
            toolName={guidance.name}
            fileName={downloadState.fileName}
            filePath={downloadState.filePath}
            onOpenFolder={handleOpenFolder}
            onDismiss={handleCancelDownload}
          />
        )}

        {/* Download error */}
        {downloadState.kind === "error" && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10px] text-red-600">
            下载失败：{downloadState.message}
          </div>
        )}

        {/* Action buttons — shown when not in a download flow */}
        {(downloadState.kind === "idle" || downloadState.kind === "confirming") && (
          <div className="mt-3 space-y-2">
            <div className="flex gap-2">
              {isDirectDownload ? (
                <button
                  type="button"
                  onClick={handleOpenOfficial}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-700 hover:bg-amber-100 active:bg-amber-200 transition-colors"
                >
                  <Download size={12} />
                  下载安装文件
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenOfficial}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-700 hover:bg-amber-100 active:bg-amber-200 transition-colors"
                >
                  <ExternalLink size={12} />
                  打开官方下载页
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenChinaFriendly}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-700 hover:bg-amber-100 active:bg-amber-200 transition-colors"
              >
                <ClipboardCopy size={12} />
                打开国内方案
              </button>
            </div>

            <button
              type="button"
              onClick={onRecheck}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 active:bg-emerald-200 transition-colors"
            >
              <RefreshCw size={12} />
              我已安装，重新检查
            </button>

            {/* Action status message */}
            {actionStatus && (
              <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-[10px] font-medium text-blue-600 text-center">
                {actionStatus}
              </div>
            )}
          </div>
        )}

        {/* Re-check button always visible after download complete/error */}
        {(downloadState.kind === "complete" || downloadState.kind === "error") && (
          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={onRecheck}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 active:bg-emerald-200 transition-colors"
            >
              <RefreshCw size={12} />
              我已安装，重新检查
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Guidance section for missing tools ─────────────────────────────────────

function MissingToolGuidance({
  items,
  onRecheck,
}: {
  items: EnvironmentCheckItem[];
  onRecheck: () => void;
}) {
  const missingItems = items.filter((i) => i.status === "missing");
  if (missingItems.length === 0) return null;

  const [guidanceStatus, setGuidanceStatus] = useState<string | null>(null);
  const guidanceStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showGuidanceStatus = useCallback((msg: string) => {
    if (guidanceStatusTimeoutRef.current) clearTimeout(guidanceStatusTimeoutRef.current);
    setGuidanceStatus(msg);
    guidanceStatusTimeoutRef.current = setTimeout(() => {
      setGuidanceStatus(null);
    }, 3000);
  }, []);

  return (
    <div className="space-y-3">
      {/* Section title */}
      <div className="flex items-center gap-1.5">
        <Info size={12} className="text-amber-600" />
        <span className="text-[11px] font-bold text-amber-700">缺失工具安装指引</span>
      </div>

      {/* Per-tool guidance cards */}
      <div className="space-y-2.5">
        {missingItems.map((item) => {
          const guidance = environmentToolInstallGuidance[item.tool];
          if (!guidance) {
            // Fallback for unknown tool
            return (
              <div key={item.tool} className="rounded-lg border border-amber-200 bg-white px-4 py-3.5">
                <p className="text-sm font-bold text-zinc-800 mb-3">
                  {item.tool} <span className="font-medium text-red-500">未安装</span>
                </p>
                <div className="space-y-2.5 text-[11px] text-zinc-600">
                  <div>
                    <span className="font-semibold text-zinc-700">推荐安装：</span>
                    <ul className="mt-1 space-y-1">
                      <li className="flex items-start gap-1.5">
                        <span className="shrink-0 font-medium text-zinc-700">官方下载：</span>
                        <span className="text-amber-700 select-all break-all">
                          https://{item.tool.toLowerCase()}.org
                        </span>
                      </li>
                    </ul>
                  </div>
                  <div>
                    <span className="font-semibold text-zinc-700">安装步骤：</span>
                    <ol className="list-decimal list-inside mt-1 space-y-0.5 text-zinc-500">
                      <li>打开下载页面</li>
                      <li>按页面提示完成安装</li>
                      <li>重启 Woden</li>
                      <li>点击「重新检查」</li>
                    </ol>
                  </div>
                </div>

                {/* Action buttons for fallback tool */}
                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const url = `https://${item.tool.toLowerCase()}.org`;
                      try {
                        await window.workspace.skills.openDownloadPage(url);
                        showGuidanceStatus("已打开下载页面");
                      } catch {
                        const ok = await copyToClipboard(url);
                        showGuidanceStatus(ok ? "链接已复制" : "复制失败");
                      }
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-700 hover:bg-amber-100 active:bg-amber-200 transition-colors"
                  >
                    <ExternalLink size={12} />
                    打开官方下载页
                  </button>

                  <button
                    type="button"
                    onClick={onRecheck}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 active:bg-emerald-200 transition-colors"
                  >
                    <RefreshCw size={12} />
                    我已安装，重新检查
                  </button>

                  {guidanceStatus && (
                    <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-[10px] font-medium text-blue-600 text-center">
                      {guidanceStatus}
                    </div>
                  )}
                </div>
              </div>
            );
          }
          return (
            <MissingToolGuidanceCard
              key={item.tool}
              toolName={item.tool}
              guidance={guidance}
              onRecheck={onRecheck}
            />
          );
        })}
      </div>

      {/* Global note — Woden does not auto-install */}
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
        <p className="flex items-center gap-1.5 text-[10px] text-zinc-500">
          <Info size={10} className="shrink-0" />
          Woden 不会自动安装工具。请手动安装后重新检查。
        </p>
      </div>

      {/* Safety reminder */}
      <div className="rounded-lg border border-zinc-100 bg-white px-3 py-2">
        <p className="flex items-center gap-1.5 text-[10px] text-zinc-400">
          <Info size={10} className="shrink-0" />
          Woden 只负责检测和引导，不会自动安装或修改系统设置。
        </p>
      </div>
    </div>
  );
}

// ── Main workspace ──────────────────────────────────────────────────────────

/**
 * EnvironmentCheckWorkspace — full workspace for checking installed dev tools.
 *
 * Authority:
 *   - Invokes only the safe IPC bridge (skill:environmentCheck)
 *   - Main process owns all actual environment checks (constrained execFile)
 *   - Renderer displays results — zero execution authority
 *   - No install / repair / pip / npm / shell / freeform command
 *   - Download via main process only (safe HTTP GET to Downloads/Woden)
 *   - No auto-install, no shell, no subprocess
 */
export function EnvironmentCheckWorkspace({
  skill,
  onBack,
}: EnvironmentCheckWorkspaceProps) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EnvironmentCheckResult | null>(null);
  const [checkedOnce, setCheckedOnce] = useState(false);

  const handleCheck = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await window.workspace.skills.environmentCheck();
      setResult(res as EnvironmentCheckResult);
      setCheckedOnce(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "环境检查失败");
    } finally {
      setChecking(false);
    }
  }, []);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Identity strip */}
      <div className="shrink-0 border-b border-zinc-100 px-4 py-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回技能中心"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            <ArrowLeft size={14} />
            返回
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
              <Monitor size={14} className="text-zinc-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900">{skill.name}</p>
              <p className="text-[11px] text-zinc-400">{skill.description}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Two-column workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Primary operation area */}
        <div className="w-[58%] shrink-0 overflow-y-auto border-r border-zinc-100 p-5">
          <span className="mb-3 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            操作区
          </span>

          <Card>
            <CardContent className="space-y-4 p-5">
              {/* Info card */}
              <div className="rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <p className="text-[11px] font-semibold text-zinc-500">检查范围</p>
                <ul className="mt-1 space-y-0.5">
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    Python
                  </li>
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    Node.js
                  </li>
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    Git
                  </li>
                  <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <Monitor size={9} className="shrink-0 text-zinc-400" />
                    FFmpeg
                  </li>
                </ul>
              </div>

              {/* Guidance */}
              <div className="rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  此检查仅读取工具版本信息，不会安装或修改任何系统文件。
                  所有检查在主进程中执行（受限 execFile），渲染器无权执行命令。
                </p>
              </div>

              {/* Primary button — visually dominant */}
              <button
                type="button"
                onClick={handleCheck}
                disabled={checking}
                className="flex w-full items-center justify-center rounded-lg bg-emerald-600 h-12 text-sm font-bold text-white shadow-md transition-all hover:bg-emerald-700 hover:shadow-lg active:bg-emerald-800 active:shadow-sm disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 disabled:shadow-none"
              >
                {checking ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    检查中…
                  </>
                ) : (
                  <>
                    <RefreshCw size={16} className="mr-2" />
                    {checkedOnce ? "重新检查" : "开始检查"}
                  </>
                )}
              </button>

              {/* Error display */}
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                  {error}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Result area */}
        <div className="w-[42%] shrink-0 space-y-2 overflow-y-auto p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            检查结果
          </span>

          {!result && !checkedOnce && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <Monitor size={12} className="text-zinc-500" />
                <p className="text-xs font-semibold text-zinc-600">点击「开始检查」运行环境检测</p>
              </div>
              <p className="text-[10px] text-zinc-400 leading-relaxed">
                检查将安全查询系统中已安装的开发工具版本。
                所有检查在主进程中执行，渲染器仅显示结果。
              </p>
            </div>
          )}

          {checking && !result && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-center gap-2">
                <Loader2 size={14} className="animate-spin text-emerald-500" />
                <span className="text-xs text-zinc-500">正在检查工具环境…</span>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              {/* Summary */}
              <StatusSummary items={result.items} />

              {/* Timestamp */}
              <div className="text-[10px] text-zinc-400">
                检查时间: {new Date(result.checkedAt).toLocaleString()}
              </div>

              {/* Tool status rows */}
              <div className="space-y-2">
                {result.items.map((item) => (
                  <ToolStatusRow key={item.tool} item={item} />
                ))}
              </div>

              {/* Missing tool guidance — includes per-tool cards + global note + safety reminder */}
              <MissingToolGuidance items={result.items} onRecheck={handleCheck} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}