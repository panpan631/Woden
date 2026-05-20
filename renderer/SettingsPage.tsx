import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  Download,
  Upload,
  Eye,
  EyeOff,
  Info,
  RefreshCw,
  Save,
  Wifi,
  XCircle
} from "lucide-react";
import type { AiSettings } from "../shared/types";
import type { BackupResult } from "../shared/backupTypes";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardHeader } from "./components/ui/card";
import { Field } from "./components/ui/field";
import { Input } from "./components/ui/input";
import { CrashLogViewer } from "./components/CrashLogViewer";

export function SettingsPage({ onBack }: { onBack: () => void }) {
  const [settings, setSettings] = useState<AiSettings>({
    apiKey: "",
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat"
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setSettings(await window.workspace.getAiSettings());
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    try {
      await window.workspace.saveAiSettings(settings);
      setNotice({ type: "success", message: "设置已保存。" });
    } catch (err) {
      setNotice({ type: "error", message: err instanceof Error ? err.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  }

  // ── Backup / Restore ────────────────────────────────────────────
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupResult, setBackupResult] = useState<BackupResult | null>(null);

  async function handleExportBackup() {
    setBackupLoading(true);
    setBackupResult(null);
    try {
      const result = await window.workspace.backup.export();
      setBackupResult(result);
    } catch (err) {
      setBackupResult({
        success: false,
        error: err instanceof Error ? err.message : "导出失败",
      });
    } finally {
      setBackupLoading(false);
    }
  }

  async function handleImportBackup() {
    setBackupLoading(true);
    setBackupResult(null);
    try {
      const result = await window.workspace.backup.import();
      setBackupResult(result);
    } catch (err) {
      setBackupResult({
        success: false,
        error: err instanceof Error ? err.message : "导入失败",
      });
    } finally {
      setBackupLoading(false);
    }
  }

  async function handleTest() {
    if (!settings.apiKey.trim()) {
      setNotice({ type: "error", message: "请先填写 API Key，然后点击测试。" });
      return;
    }

    setTesting(true);
    setNotice(null);
    try {
      const reply = await window.workspace.sendAiMessage(
        [{ role: "user", content: "请用中文回复：连接成功" }],
        settings
      );
      setNotice({ type: "success", message: `连接成功。模型回复：${reply.slice(0, 100)}` });
    } catch (err) {
      setNotice({
        type: "error",
        message: `连接失败：${err instanceof Error ? err.message : "未知错误"}`
      });
    } finally {
      setTesting(false);
    }
  }

  function copyKey() {
    if (settings.apiKey) void navigator.clipboard.writeText(settings.apiKey);
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-zinc-50">
        <RefreshCw size={22} className="animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-zinc-50">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-5">
        <div>
          <h2 className="text-xl font-semibold text-zinc-950">设置</h2>
          <p className="mt-1 text-sm text-zinc-500">DeepSeek AI 功能配置</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => void handleTest()} disabled={testing || saving}>
            {testing ? <RefreshCw size={15} className="animate-spin" /> : <Wifi size={15} />}
            测试连接
          </Button>
          <Button variant="primary" onClick={() => void handleSave()} disabled={saving || testing}>
            {saving ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
            保存设置
          </Button>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-start gap-3 border-b px-8 py-3 text-sm ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          ) : (
            <XCircle size={16} className="mt-0.5 shrink-0" />
          )}
          <span>{notice.message}</span>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
        <div className="grid max-w-2xl gap-5">
          <Card>
            <CardHeader>
              <h3 className="text-sm font-semibold text-zinc-900">API 密钥</h3>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Field label="DeepSeek API Key" hint="本地保存，不会上传到其他服务">
                <div className="flex gap-2">
                  <Input
                    type={showApiKey ? "text" : "password"}
                    value={settings.apiKey}
                    onChange={(e) => setSettings((s) => ({ ...s, apiKey: e.target.value }))}
                    placeholder="sk-..."
                    className="flex-1"
                  />
                  <Button variant="ghost" onClick={() => setShowApiKey((v) => !v)}>
                    {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    {showApiKey ? "隐藏" : "显示"}
                  </Button>
                  <Button variant="ghost" onClick={copyKey} disabled={!settings.apiKey}>
                    <ClipboardCopy size={15} />
                    复制
                  </Button>
                </div>
              </Field>

              <div className="flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs leading-5 text-zinc-600">
                <Info size={13} className="mt-0.5 shrink-0 text-zinc-400" />
                <span>
                  前往 <span className="font-mono text-zinc-800">platform.deepseek.com</span>{" "}
                  创建 API Key，粘贴到上方输入框后点击「保存设置」。
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h3 className="text-sm font-semibold text-zinc-900">接口配置</h3>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Field label="API Base URL">
                <Input
                  value={settings.baseUrl}
                  onChange={(e) => setSettings((s) => ({ ...s, baseUrl: e.target.value }))}
                  placeholder="https://api.deepseek.com"
                />
              </Field>

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                <Info size={13} className="mt-0.5 shrink-0 text-amber-500" />
                <span>
                  <strong>注意：</strong>API Base URL 是程序调用接口的地址，不是网页地址。浏览器直接打开显示认证失败是正常现象。
                </span>
              </div>

              <Field label="模型" hint="默认：deepseek-chat">
                <Input
                  value={settings.model}
                  onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
                  placeholder="deepseek-chat"
                />
              </Field>
            </CardContent>
          </Card>

          {/* ── Backup & Restore ─────────────────────────────────── */}
          <Card>
            <CardHeader>
              <h3 className="text-sm font-semibold text-zinc-900">备份与恢复</h3>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="text-sm text-zinc-600">
                导出所有工作空间、知识库条目和 AI 对话到单个 JSON 文件，或从备份文件恢复数据。
              </p>

              {backupResult && (
                <div
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
                    backupResult.success
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-800"
                  }`}
                >
                  {backupResult.success ? (
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                  ) : (
                    <XCircle size={16} className="mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p className="font-medium">
                      {backupResult.success ? "操作成功" : "操作失败"}
                    </p>
                    {backupResult.success && backupResult.stats && (
                      <ul className="mt-1 list-inside list-disc text-xs opacity-80">
                        <li>工作空间: {backupResult.stats.workspaces}</li>
                        <li>知识库条目: {backupResult.stats.vaultItems}</li>
                        <li>AI 对话: {backupResult.stats.conversations}</li>
                        <li>消息: {backupResult.stats.messages}</li>
                      </ul>
                    )}
                    {!backupResult.success && backupResult.error && (
                      <p className="mt-1 text-xs opacity-80">{backupResult.error}</p>
                    )}
                    {backupResult.success && backupResult.filePath && (
                      <p className="mt-1 text-xs opacity-70">
                        文件: {backupResult.filePath}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  variant="secondary"
                  onClick={() => void handleExportBackup()}
                  disabled={backupLoading}
                >
                  {backupLoading ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <Download size={15} />
                  )}
                  导出备份
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => void handleImportBackup()}
                  disabled={backupLoading}
                >
                  {backupLoading ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <Upload size={15} />
                  )}
                  导入备份
                </Button>
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                <Info size={13} className="mt-0.5 shrink-0 text-amber-500" />
                <span>
                  <strong>注意：</strong>导入备份会合并现有数据。如果现有记录与备份中的 ID 冲突，会被备份数据覆盖。
                  建议在导入前先导出当前数据作为预防措施。
                </span>
              </div>
            </CardContent>
          </Card>

          {/* ── Crash Logs (Phase 3-C) ──────────────────────────── */}
          <Card>
            <CardContent>
              <CrashLogViewer />
            </CardContent>
          </Card>

          <Card className="bg-zinc-50">
            <CardContent>
              <p className="mb-2 text-sm font-medium text-zinc-700">配置完成后你可以：</p>
              <ul className="grid gap-1.5 text-sm text-zinc-600">
                {[
                  "在工作空间卡片上点击「AI 助手」开始对话",
                  "在工作空间编辑器第 5 步中填写 AI 上下文，作为对话的项目背景",
                  "在 AI 对话中拖入文件（Excel、CSV、PDF、Word 等），让 AI 帮你分析"
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
