import { useState, useEffect } from "react";
import { CheckCircle2, Download, RefreshCw, Upload, XCircle, Sun, Type, Keyboard, AlertTriangle } from "lucide-react";
import type { BackupResult, ImportMode, ImportOptions, ImportPreview } from "../shared/backupTypes";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardHeader } from "./components/ui/card";
import { AIConfigPanel } from "./components/AIConfigPanel";

/**
 * Return a readable label for an ISO exportedAt date string.
 * Falls back to "未知时间" when the date is missing or cannot be parsed.
 */
function labelForDate(iso: string | undefined | null): string {
  if (!iso) return "未知时间";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "未知时间";
    return d.toLocaleString("zh-CN");
  } catch {
    return "未知时间";
  }
}

/**
 * Return true when at least one count field is > 0.
 * Returns false for all-zero previews (empty backup or incomplete metadata).
 */
function hasAnyCounts(counts: ImportPreview["counts"] | undefined): boolean {
  if (!counts) return false;
  return (
    counts.workspaces > 0 ||
    counts.vaultEntries > 0 ||
    counts.conversations > 0 ||
    counts.skillProjects > 0
  );
}

export function SettingsPage({
  onBack,
  onOpenAiProviders,
}: {
  onBack: () => void;
  onOpenAiProviders?: () => void;
}) {
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupResult, setBackupResult] = useState<BackupResult | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [minimizeToTray, setMinimizeToTray] = useState(false);
  const [fontSize, setFontSize] = useState<"small" | "medium" | "large">("medium");
  const [language, setLanguage] = useState("zh-CN");

  // ── Overwrite confirmation state ─────────────────────────────────────────
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const [overwriteTypedConfirmation, setOverwriteTypedConfirmation] = useState("");

  useEffect(() => {
    window.workspace.settings?.getAll().then((s) => {
      if (s) {
        setAutoLaunch(s.autoLaunch);
        setMinimizeToTray(s.minimizeToTray);
        setFontSize(s.fontSize);
        setLanguage(s.language);
      }
    }).catch(() => {});
  }, []);

  // Apply font size to root element
  useEffect(() => {
    document.documentElement.style.fontSize =
      fontSize === "small" ? "14px" : fontSize === "large" ? "18px" : "16px";
  }, [fontSize]);

  async function handleFontSizeChange(size: "small" | "medium" | "large") {
    setFontSize(size);
    await window.workspace.settings.setFontSize(size).catch(() => {});
  }

  async function handleAutoLaunchChange(enabled: boolean) {
    setAutoLaunch(enabled);
    const result = await window.workspace.settings.setLoginItem(enabled).catch(() => ({ success: false }));
    if (!result.success) {
      setAutoLaunch(!enabled);
    }
  }

  async function handleMinimizeToTrayChange(enabled: boolean) {
    setMinimizeToTray(enabled);
    await window.workspace.settings.setMinimizeToTray(enabled).catch(() => {});
  }

  // ── Export Backup ────────────────────────────────────────────────────────
  async function handleExportBackup() {
    setBackupLoading(true);
    setBackupResult(null);
    try {
      const result = await window.workspace.backup.export();
      setBackupResult(result);
    } catch (error) {
      setBackupResult({
        success: false,
        error: error instanceof Error ? error.message : "导出失败",
      });
    } finally {
      setBackupLoading(false);
    }
  }

  // ── Import Preview ───────────────────────────────────────────────────────
  async function handleImportBackup() {
    setBackupLoading(true);
    setBackupResult(null);
    try {
      const preview = await window.workspace.backup.previewImport();
      setImportPreview(preview);
      if (!preview) {
        setBackupResult({ success: false, error: "已取消导入" });
      }
    } catch (error) {
      setBackupResult({
        success: false,
        error: error instanceof Error ? error.message : "导入失败",
      });
    } finally {
      setBackupLoading(false);
    }
  }

  // ── Merge Import (no confirmation) ───────────────────────────────────────
  async function confirmImportBackup(mode: ImportMode) {
    if (mode === "overwrite") {
      setShowOverwriteConfirm(true);
      return;
    }
    await doImport({ mode });
  }

  // ── Execute the actual import ────────────────────────────────────────────
  async function doImport(modeOrOptions: ImportMode | ImportOptions) {
    setBackupLoading(true);
    setBackupResult(null);
    setShowOverwriteConfirm(false);
    setOverwriteTypedConfirmation("");
    try {
      setBackupResult(await window.workspace.backup.import(modeOrOptions));
      setImportPreview(null);
    } catch (error) {
      setBackupResult({
        success: false,
        error: error instanceof Error ? error.message : "导入失败",
      });
    } finally {
      setBackupLoading(false);
    }
  }

  // ── Overwrite confirmation helpers ───────────────────────────────────────
  function cancelOverwrite() {
    setShowOverwriteConfirm(false);
    setOverwriteTypedConfirmation("");
  }

  async function executeOverwrite() {
    if (overwriteTypedConfirmation !== "覆盖") return;
    await doImport({ mode: "overwrite" });
  }

  // ── Safety backup warning ────────────────────────────────────────────────
  function renderSafetyBackupFailed(result: BackupResult) {
    if (!result.safetyBackupFailed) return null;
    return (
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-medium">覆盖前安全备份失败</p>
          <p className="mt-1 text-xs">
            覆盖操作已被阻止。请先手动导出一次备份，确保当前数据不丢失后再重试覆盖。
          </p>
        </div>
      </div>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--content-bg)]">
      <div className="flex items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-8 py-5">
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">设置</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">应用偏好与数据备份</p>
        </div>
        <Button onClick={onBack}>返回</Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
        <div className="grid max-w-2xl gap-5">
          {/* ── AI 配置 ──────────────────────────────────────────────── */}
          <AIConfigPanel onOpenAiProviders={onOpenAiProviders} />
          {/* ── 应用设置 ────────────────────────────────────────────────── */}
          <Card className="border-[var(--content-border)]">
            <CardHeader>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">应用设置</h3>
            </CardHeader>
            <CardContent className="grid gap-4">
              {/* 开机自启 */}
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--text-primary)]">开机自启</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">系统启动时自动运行 Woden</p>
                </div>
                <input
                  type="checkbox"
                  checked={autoLaunch}
                  onChange={(e) => handleAutoLaunchChange(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-[var(--accent)] outline-none focus:ring-0"
                />
              </label>

              {/* 最小化到托盘 */}
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--text-primary)]">最小化到托盘</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">关闭窗口时最小化而非退出</p>
                </div>
                <input
                  type="checkbox"
                  checked={minimizeToTray}
                  onChange={(e) => handleMinimizeToTrayChange(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-[var(--accent)] outline-none focus:ring-0"
                />
              </label>

              {/* 语言 */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--text-primary)]">语言</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">界面显示语言</p>
                </div>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="rounded-lg border border-[var(--content-border)] bg-[var(--content-bg)] px-3 py-1.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]"
                  disabled
                >
                  <option value="zh-CN">简体中文</option>
                </select>
                <span className="text-xs text-[var(--text-tertiary)]">更多语言即将推出</span>
              </div>
            </CardContent>
          </Card>

          {/* ── 显示设置 ────────────────────────────────────────────────── */}
          <Card className="border-[var(--content-border)]">
            <CardHeader>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">显示设置</h3>
            </CardHeader>
            <CardContent className="grid gap-4">
              {/* 字体大小 */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] px-4 py-3">
                <div className="flex items-center gap-3">
                  <Type size={18} className="text-[var(--text-secondary)]" />
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">字体大小</p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">调整界面文字大小，实时生效</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {(["small", "medium", "large"] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => handleFontSizeChange(s)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        fontSize === s
                          ? "bg-[var(--accent)] text-white"
                          : "border border-[var(--content-border)] text-[var(--text-secondary)] hover:bg-[var(--hover-bg)]"
                      }`}
                    >
                      {s === "small" ? "小" : s === "medium" ? "中" : "大"}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── 快捷键（只展示，不可修改） ────────────────────────────── */}
          <Card className="border-[var(--content-border)]">
            <CardHeader>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">快捷键</h3>
            </CardHeader>
            <CardContent className="grid gap-3">
              {[
                { label: "新建对话", keys: ["Ctrl", "N"] },
                { label: "搜索", keys: ["Ctrl", "K"] },
                { label: "切换侧边栏", keys: ["Ctrl", "B"] },
              ].map((shortcut) => (
                <div
                  key={shortcut.label}
                  className="flex items-center justify-between rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Keyboard size={16} className="text-[var(--text-secondary)]" />
                    <span className="text-sm text-[var(--text-primary)]">{shortcut.label}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-[var(--text-tertiary)]">预留</span>
                    <kbd className="rounded-md border border-[var(--content-border)] bg-[var(--content-bg)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                      {shortcut.keys.map((k, i) => (
                        <span key={k}>
                          {i > 0 && <span className="mx-0.5">+</span>}
                          {k}
                        </span>
                      ))}
                    </kbd>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* ── 备份与恢复 ────────────────────────────────────────────── */}
          <Card className="border-[var(--content-border)]">
            <CardHeader>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">备份与恢复</h3>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="text-sm leading-6 text-[var(--text-secondary)]">
                导出或恢复完整备份。覆盖导入会替换当前所有本地数据，请谨慎操作。
              </p>

              {backupResult && (
                <>
                  {renderSafetyBackupFailed(backupResult)}
                  <div className="flex items-start gap-3 rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] px-4 py-3 text-sm text-[var(--text-primary)]">
                    {backupResult.success ? (
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                    ) : (
                      <XCircle size={16} className="mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className="font-medium">{backupResult.success ? "操作成功" : "操作失败"}</p>
                      {backupResult.success && backupResult.stats && (
                        <ul className="mt-1 grid gap-1 text-xs text-[var(--text-secondary)]">
                          <li>工作空间：{backupResult.stats.workspaces}</li>
                          <li>知识库条目：{backupResult.stats.vaultEntries ?? backupResult.stats.vaultItems}</li>
                          <li>AI 对话：{backupResult.stats.conversations}</li>
                          <li>消息：{backupResult.stats.messages}</li>
                          {backupResult.stats.skillProjects !== undefined && <li>技能项目：{backupResult.stats.skillProjects}</li>}
                          {backupResult.stats.aiProviders !== undefined && <li>AI Provider：{backupResult.stats.aiProviders}</li>}
                        </ul>
                      )}
                      {backupResult.error && (
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">{backupResult.error}</p>
                      )}
                      {backupResult.filePath && (
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">文件：{backupResult.filePath}</p>
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-wrap gap-3">
                <Button onClick={() => void handleExportBackup()} disabled={backupLoading}>
                  {backupLoading ? <RefreshCw size={15} className="animate-spin" /> : <Download size={15} />}
                  导出备份
                </Button>
                <Button variant="secondary" onClick={() => void handleImportBackup()} disabled={backupLoading}>
                  {backupLoading ? <RefreshCw size={15} className="animate-spin" /> : <Upload size={15} />}
                  导入备份
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Import Preview Modal ──────────────────────────────────────────── */}
      {importPreview && !showOverwriteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-5 shadow-md">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">导入预览</h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              版本：{importPreview.version} · 导出时间：{labelForDate(importPreview.exportedAt)}
            </p>
            {!hasAnyCounts(importPreview.counts) && (
              <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                备份文件为空或元数据不完整，请确认文件来源。
              </p>
            )}
            <ul className="mt-4 grid gap-1 text-sm text-[var(--text-secondary)]">
              <li>工作空间：{importPreview.counts.workspaces}</li>
              <li>知识库条目：{importPreview.counts.vaultEntries}</li>
              <li>AI 对话历史：{importPreview.counts.conversations}</li>
              <li>技能项目数据：{importPreview.counts.skillProjects}</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setImportPreview(null)}>取消</Button>
              <Button onClick={() => void confirmImportBackup("merge")} disabled={backupLoading}>合并导入</Button>
              <Button variant="primary" onClick={() => void confirmImportBackup("overwrite")} disabled={backupLoading}>覆盖导入</Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Overwrite Confirmation Modal ───────────────────────────────────── */}
      {showOverwriteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-[var(--content-bg)] p-5 shadow-lg dark:border-red-800">
            <div className="flex items-start gap-3 mb-4">
              <AlertTriangle size={20} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-semibold text-red-800 dark:text-red-300">
                  覆盖导入 – 破坏性操作
                </h3>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  此操作将<strong>替换所有</strong>当前本地 Woden 数据，包括：
                </p>
                <ul className="mt-1 list-disc list-inside text-xs text-[var(--text-secondary)]">
                  <li>工作空间</li>
                  <li>知识库条目</li>
                  <li>AI 对话记录</li>
                  <li>技能项目</li>
                  <li>AI Provider 设置</li>
                </ul>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  导入前会自动创建安全备份。备份文件内容将成为数据的唯一来源。
                </p>
              </div>
            </div>

            <div className="mb-4">
              <p className="text-sm text-[var(--text-primary)] mb-2">
                请输入"覆盖"以确认：
              </p>
              <input
                type="text"
                value={overwriteTypedConfirmation}
                onChange={(e) => setOverwriteTypedConfirmation(e.target.value)}
                placeholder='输入"覆盖"'
                className="w-full rounded-lg border border-[var(--content-border)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] outline-none transition focus:border-[var(--accent)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={cancelOverwrite} disabled={backupLoading}>
                取消
              </Button>
              <Button
                variant="primary"
                onClick={() => void executeOverwrite()}
                disabled={backupLoading || overwriteTypedConfirmation !== "覆盖"}
              >
                {backupLoading ? "导入中..." : "确认覆盖"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}