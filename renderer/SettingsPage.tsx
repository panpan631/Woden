import { useState, useEffect } from "react";
import { CheckCircle2, Download, RefreshCw, Upload, XCircle, Sun, Type, Keyboard } from "lucide-react";
import type { BackupResult, ImportMode, ImportPreview } from "../shared/backupTypes";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardHeader } from "./components/ui/card";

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

  async function confirmImportBackup(mode: ImportMode) {
    setBackupLoading(true);
    setBackupResult(null);
    try {
      setBackupResult(await window.workspace.backup.import(mode));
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
                  className="h-4 w-4 rounded border-gray-300 text-[var(--accent)] focus:ring-[var(--accent)]"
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
                  className="h-4 w-4 rounded border-gray-300 text-[var(--accent)] focus:ring-[var(--accent)]"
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
                  className="rounded-lg border border-[var(--content-border)] bg-[var(--content-bg)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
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

          {/* ── 备份与恢复（只保留导入备份） ────────────────────────────── */}
          <Card className="border-[var(--content-border)]">
            <CardHeader>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">备份与恢复</h3>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="text-sm leading-6 text-[var(--text-secondary)]">
                从备份文件恢复数据。工作空间/知识库/AI对话各自页面已有独立导出。
              </p>

              {backupResult && (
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
              )}

              <div className="flex gap-3">
                <Button onClick={() => void handleImportBackup()} disabled={backupLoading}>
                  {backupLoading ? <RefreshCw size={15} className="animate-spin" /> : <Upload size={15} />}
                  导入备份
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      {importPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-5 shadow-md">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">导入预览</h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              版本：{importPreview.version} · 导出时间：{new Date(importPreview.exportedAt).toLocaleString("zh-CN")}
            </p>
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
    </section>
  );
}
