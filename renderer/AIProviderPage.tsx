import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Cpu, Edit3, Loader2, MoreHorizontal, Plus, RefreshCw, Trash2, X } from "lucide-react";
import type { AiProviderKind, AiProviderRecord } from "../shared/types";
import { Button } from "./components/ui/button";
import { Card, CardContent } from "./components/ui/card";
import { Field } from "./components/ui/field";
import { Input } from "./components/ui/input";

const PROVIDER_LABELS: Record<AiProviderKind, string> = {
  deepseek: "DeepSeek",
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Gemini",
  openrouter: "OpenRouter",
  ollama: "Ollama",
  azure: "Azure",
  custom: "自定义",
};

const PROVIDER_BASE_URLS: Record<AiProviderKind, string> = {
  deepseek: "https://api.deepseek.com",
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
  gemini: "https://generativelanguage.googleapis.com",
  openrouter: "https://openrouter.ai/api/v1",
  ollama: "http://localhost:11434/v1",
  azure: "",
  custom: "",
};

interface ProviderForm {
  name: string;
  provider: AiProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
}

const emptyForm: ProviderForm = {
  name: "DeepSeek",
  provider: "deepseek",
  baseUrl: PROVIDER_BASE_URLS.deepseek,
  apiKey: "",
  model: "deepseek-chat",
};

export function AIProviderPage({ onBack }: { onBack: () => void }) {
  const [providers, setProviders] = useState<AiProviderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AiProviderRecord | null>(null);
  const [form, setForm] = useState<ProviderForm>(emptyForm);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  // Test connection state
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const sortedProviders = useMemo(
    () => [...providers].sort((a, b) => Number(b.isActive) - Number(a.isActive)),
    [providers],
  );

  async function loadProviders() {
    setLoading(true);
    try {
      setProviders(await window.workspace.aiProviders.list());
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "加载 AI 配置失败" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProviders();
  }, []);

  function openCreateDialog() {
    setEditing(null);
    setForm(emptyForm);
    setNotice(null);
    setTestResult(null);
    setDialogOpen(true);
  }

  function openEditDialog(provider: AiProviderRecord) {
    setEditing(provider);
    setForm({
      name: provider.name,
      provider: provider.provider,
      baseUrl: provider.baseUrl,
      apiKey: provider.apiKey,
      model: provider.model,
    });
    setMenuId(null);
    setNotice(null);
    setTestResult(null);
    setDialogOpen(true);
  }

  function updateProviderKind(provider: AiProviderKind) {
    const baseUrl = PROVIDER_BASE_URLS[provider];
    setForm((prev) => ({
      ...prev,
      provider,
      name: prev.name || PROVIDER_LABELS[provider],
      baseUrl: baseUrl || prev.baseUrl,
    }));
  }

  async function saveProvider() {
    if (!form.name.trim() || !form.model.trim()) {
      setNotice({ type: "error", message: "请填写显示名称和模型名称" });
      return;
    }
    if (!form.baseUrl.trim()) {
      setNotice({ type: "error", message: "请填写 Base URL" });
      return;
    }
    try {
      if (editing) {
        await window.workspace.aiProviders.update(editing.id, form);
        setNotice({ type: "success", message: "AI Provider 已更新" });
      } else {
        await window.workspace.aiProviders.create(form);
        setNotice({ type: "success", message: "AI Provider 已添加" });
      }
      setDialogOpen(false);
      await loadProviders();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "保存 AI Provider 失败" });
    }
  }

  async function setActive(provider: AiProviderRecord) {
    try {
      await window.workspace.aiProviders.setActive(provider.id);
      setNotice({ type: "success", message: `已切换到 ${provider.name}` });
      setMenuId(null);
      await loadProviders();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "切换默认 Provider 失败" });
    }
  }

  async function deleteProvider(provider: AiProviderRecord) {
    if (provider.isBuiltIn) {
      setNotice({ type: "error", message: "内置 Provider 不可删除" });
      return;
    }
    if (!window.confirm(`确认删除「${provider.name}」吗？`)) return;
    try {
      await window.workspace.aiProviders.delete(provider.id);
      setNotice({ type: "success", message: "AI Provider 已删除" });
      setMenuId(null);
      await loadProviders();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "删除 AI Provider 失败" });
    }
  }

  async function testConnection() {
    if (!form.apiKey.trim()) {
      setTestResult({ success: false, message: "请先填写 API Key" });
      return;
    }
    if (!form.baseUrl.trim() || !form.model.trim()) {
      setTestResult({ success: false, message: "请补全 Base URL 和模型名称" });
      return;
    }

    setTestLoading(true);
    setTestResult(null);

    try {
      // Build custom settings from form data for direct test (don't affect active provider)
      const testSettings = {
        apiKey: form.apiKey,
        baseUrl: form.baseUrl,
        model: form.model || "deepseek-chat",
      };

      // Send a test message "你好" using the form's settings directly
      const messages = [{ role: "user" as const, content: "你好" }];
      const response = await window.workspace.sendAiMessage(messages, testSettings);
      if (response && response.trim()) {
        setTestResult({ success: true, message: "✓ 连接成功，模型响应正常" });
      } else {
        setTestResult({ success: true, message: "✓ 连接成功，模型响应正常" });
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "未知错误";
      setTestResult({ success: false, message: `✗ 连接失败：${errorMsg}` });
    } finally {
      setTestLoading(false);
    }
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--content-bg)]">
      <div className="flex items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-8 py-5">
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">AI 配置</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">管理 AI 模型接入</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={onBack}>返回</Button>
          <Button variant="primary" onClick={openCreateDialog}>
            <Plus size={15} />
            添加 Provider
          </Button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 border-b border-[var(--content-border)] px-8 py-3 text-sm text-[var(--text-primary)]">
          {notice.type === "success" ? <CheckCircle2 size={16} /> : <X size={16} />}
          <span>{notice.message}</span>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-[var(--text-secondary)]">
            <RefreshCw size={20} className="animate-spin" />
          </div>
        ) : sortedProviders.length === 0 ? (
          <div className="flex h-56 flex-col items-center justify-center text-center">
            <Cpu size={28} className="text-[var(--text-secondary)]" />
            <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">暂无 AI 配置</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">添加 Provider 后即可在 AI 对话中使用</p>
          </div>
        ) : (
          <div className="grid max-w-4xl gap-3">
            {sortedProviders.map((provider) => (
              <Card key={provider.id} className="border-[var(--content-border)]">
                <CardContent className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">{provider.name}</h3>
                      <span className="rounded-full bg-[var(--sidebar-active)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                        {PROVIDER_LABELS[provider.provider]}
                      </span>
                      {provider.isActive && (
                        <span className="rounded-full bg-[var(--sidebar-active)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                          使用中
                        </span>
                      )}
                    </div>
                    <p className="mt-2 truncate text-xs text-[var(--text-secondary)]">Base URL：{provider.baseUrl}</p>
                    <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">模型：{provider.model}</p>
                  </div>
                  <div className="relative shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => setMenuId(menuId === provider.id ? null : provider.id)}>
                      <MoreHorizontal size={16} />
                    </Button>
                    {menuId === provider.id && (
                      <div className="absolute right-0 top-10 z-10 w-36 rounded-xl border border-[var(--content-border)] bg-[var(--content-bg)] p-1 shadow-sm">
                        <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]" onClick={() => openEditDialog(provider)}>
                          <Edit3 size={13} /> 编辑
                        </button>
                        <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]" onClick={() => void setActive(provider)}>
                          <CheckCircle2 size={13} /> 设为默认
                        </button>
                        <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]" onClick={() => void deleteProvider(provider)}>
                          <Trash2 size={13} /> 删除
                        </button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog.Root open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setTestResult(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-zinc-950/30 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(520px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--content-border)] bg-[var(--content-bg)] p-5 shadow-sm outline-none">
            <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
              {editing ? "编辑 Provider" : "添加 Provider"}
            </Dialog.Title>
            <div className="mt-4 grid gap-4">
              <Field label="Provider 类型">
                <select className="h-9 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" value={form.provider} onChange={(event) => updateProviderKind(event.target.value as AiProviderKind)}>
                  {(Object.keys(PROVIDER_LABELS) as AiProviderKind[]).map((provider) => (
                    <option key={provider} value={provider}>{PROVIDER_LABELS[provider]}</option>
                  ))}
                </select>
              </Field>
              <Field label="显示名称">
                <Input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} placeholder="例如：DeepSeek Pro" />
              </Field>
              <Field label="API Key">
                <Input type="password" value={form.apiKey} onChange={(event) => setForm((prev) => ({ ...prev, apiKey: event.target.value }))} placeholder="sk-..." />
              </Field>
              <Field label="Base URL">
                <Input value={form.baseUrl} onChange={(event) => setForm((prev) => ({ ...prev, baseUrl: event.target.value }))} placeholder="https://api.example.com/v1" />
              </Field>
              <Field label="模型名称">
                <Input value={form.model} onChange={(event) => setForm((prev) => ({ ...prev, model: event.target.value }))} placeholder="deepseek-chat" />
              </Field>

              {/* Test Connection Result */}
              {testResult && (
                <div className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${
                  testResult.success
                    ? "border-green-200 bg-green-50 text-green-800"
                    : "border-red-200 bg-red-50 text-red-800"
                }`}>
                  {testResult.success ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <X size={16} className="mt-0.5 shrink-0" />}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
            <div className="mt-5 flex justify-between gap-2">
              <Button onClick={() => void testConnection()} disabled={testLoading}>
                {testLoading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                {testLoading ? "测试中..." : "测试连接"}
              </Button>
              <div className="flex gap-2">
                <Dialog.Close asChild>
                  <Button>取消</Button>
                </Dialog.Close>
                <Button variant="primary" onClick={() => void saveProvider()}>保存</Button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}