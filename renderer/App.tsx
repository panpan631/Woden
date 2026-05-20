import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { motion } from "framer-motion";
import {
  BookOpen,
  Bot,
  Brain,
  Cpu,
  Copy,
  Edit3,
  FileDown,
  FileUp,
  FolderKanban,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2
} from "lucide-react";
import { ToolIcon } from "./components/ToolBuilder";
import { WorkspaceCard } from "./components/WorkspaceCard";
import type { LaunchResult, UpdateInfo, Workspace } from "../shared/types";
import {
  emptyFormState,
  formStateToInput,
  type WorkspaceFormState,
  workspaceToFormState
} from "./workspaceForm";
import { WorkspaceFormPage } from "./WorkspaceFormPage";
import { KnowledgeVaultPage } from "./KnowledgeVaultPage";
import { SkillsPage } from "./SkillsPage";
import { SettingsPage } from "./SettingsPage";
import { AIProviderPage } from "./AIProviderPage";
import { AIWorkspaceWindow } from "./AIWorkspaceWindow";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Card } from "./components/ui/card";
import { Input } from "./components/ui/input";
import { cn } from "./lib/utils";
import { FirstRunOnboarding } from "./components/onboarding/FirstRunOnboarding";

// ── Types ─────────────────────────────────────────────────────────────────────

type ViewMode = "list" | "create" | "edit" | "settings" | "vault" | "skills" | "aiProviders";

interface Notice {
  tone: "success" | "error";
  message: string;
}

// ── Update notification state ─────────────────────────────────────────────

interface UpdateNotificationState {
  info: UpdateInfo | null;
  dismissed: boolean;
}

// ── Sidebar helpers ───────────────────────────────────────────────────────────

function SidebarActionBtn({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      variant="secondary"
      size="sm"
      className={cn("w-full justify-start", className)}
      {...props}
    >
      {children}
    </Button>
  );
}

function SidebarNavItem({
  icon: Icon,
  label,
  active,
  onClick
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      onClick={onClick}
      variant="ghost"
      size="sm"
      className={cn(
        "w-full justify-start gap-2.5",
        active
          ? "bg-[var(--sidebar-active)] text-[var(--text-primary)] font-medium"
          : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)]"
      )}
    >
      <Icon size={15} style={{ color: "var(--sidebar-text-secondary)" }} />
      {label}
    </Button>
  );
}

function WorkspaceNavItem({
  workspace,
  active,
  onClick
}: {
  workspace: Workspace;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-lg px-2.5 py-2 text-left transition-colors",
        active
          ? "bg-[var(--sidebar-active)]"
          : "hover:bg-[var(--sidebar-hover)]"
      )}
    >
      <div className="truncate text-xs font-semibold text-[var(--sidebar-text)] leading-tight">
        {workspace.name}
      </div>
      <div className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)] leading-tight">
        {workspace.projectFolder || workspace.description || "—"}
      </div>
    </button>
  );
}

// ── Card action button ────────────────────────────────────────────────────────

function CardBtn({
  children,
  variant = "secondary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  return (
    <Button
      variant={variant}
      size="sm"
      className={cn("gap-1.5 rounded-xl px-2.5", className)}
      {...props}
    >
      {children}
    </Button>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────

export function App() {
  // ── First-run onboarding ────────────────────────────────────────────
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    async function checkFirstRun() {
      try {
        if (window.workspace?.onboarding?.isFirstRun) {
          const isFirst = await window.workspace.onboarding.isFirstRun();
          setShowOnboarding(isFirst);
        } else {
          setShowOnboarding(false);
        }
      } catch {
        setShowOnboarding(false);
      }
    }
    void checkFirstRun();
  }, []);

  async function handleOnboardingComplete() {
    try {
      await window.workspace.onboarding?.complete();
    } catch {
      // Silently ignore – onboarding will show again only if file write fails
    }
    setShowOnboarding(false);
  }

  // ── Route detection ──────────────────────────────────────────────────
  const hash = window.location.hash;
  if (hash.startsWith("#/ai-workspace")) {
    return <AIWorkspaceWindow />;
  }
  if (hash.startsWith("#/settings")) {
    // Clear hash so we don't loop
    window.location.hash = "";
    return <SettingsPage onBack={() => { window.location.reload(); }} />;
  }
  // ── End route detection ──────────────────────────────────────────────

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<ViewMode>("list");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formState, setFormState] = useState<WorkspaceFormState>(emptyFormState());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [launchingId, setLaunchingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [importingJson, setImportingJson] = useState(false);
  const [runningTool, setRunningTool] = useState<string | null>(null);
  const [workspaceToDelete, setWorkspaceToDelete] = useState<Workspace | null>(null);
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState<number | null>(null);
  const [updateNotification, setUpdateNotification] = useState<UpdateNotificationState>({
    info: null,
    dismissed: false,
  });

  const filteredWorkspaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? workspaces.filter(
          (w) =>
            w.name.toLowerCase().includes(q) ||
            w.description.toLowerCase().includes(q)
        )
      : workspaces;
  }, [query, workspaces]);

  // ── Data loading ──────────────────────────────────────────────────────────

  async function loadWorkspaces() {
    // Defensive guard: check that workspace API exists
    if (!window.workspace || typeof window.workspace.list !== "function") {
      showNotice("error", "工作空间 API 未就绪");
      setLoading(false);
      setWorkspaces([]);
      return;
    }
    setLoading(true);
    try {
      setWorkspaces(await window.workspace.list());
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "加载工作空间失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadWorkspaces(); }, []);

  // ── Update notification on mount ──────────────────────────────────────
  useEffect(() => {
    async function checkUpdate() {
      try {
        const result = await window.workspace.updates.checkForUpdates();
        if (result) {
          setUpdateNotification({ info: result, dismissed: false });
        }
      } catch {
        // Silently ignore – app starts normally on failure
      }
    }
    void checkUpdate();
  }, []);

  // ── Notice helpers ────────────────────────────────────────────────────────

  function showNotice(tone: "success" | "error", message: string) {
    setNotice({ tone, message });
    if (tone === "success") setTimeout(() => setNotice(null), 4000);
  }

  // ── Navigation ────────────────────────────────────────────────────────────

  function startCreate() {
    setMode("create");
    setEditingId(null);
    setFormState(emptyFormState());
    setNotice(null);
  }

  function startEdit(ws: Workspace) {
    setMode("edit");
    setEditingId(ws.id);
    setFormState(workspaceToFormState(ws));
    setNotice(null);
  }

  function cancelForm() {
    setMode("list");
    setEditingId(null);
    setFormState(emptyFormState());
  }

  function openAiChat(ws: Workspace) {
    // Open independent AI workspace window via IPC
    void window.workspace.aiWorkspace.open(ws.id, ws.name);
  }

  function openAiWorkspaceNoWs() {
    // Open AI workspace window with no workspace context (sidebar mode)
    void window.workspace.aiWorkspace.open(-1, "无");
  }

  function openSettings() {
    setMode("settings");
    setNotice(null);
  }

  function openAiProviders() {
    setMode("aiProviders");
    setNotice(null);
  }

  function goHome() {
    setMode("list");
    setNotice(null);
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────

  async function saveWorkspace() {
    const input = formStateToInput(formState);
    if (!input.name) {
      showNotice("error", "工作空间名称不能为空");
      return;
    }

    setSaving(true);
    try {
      if (mode === "edit" && editingId !== null) {
        await window.workspace.update(editingId, input);
        showNotice("success", "工作空间已更新");
      } else {
        await window.workspace.create(input);
        showNotice("success", "工作空间已创建");
      }
      setMode("list");
      setEditingId(null);
      setFormState(emptyFormState());
      await loadWorkspaces();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteWorkspace() {
    const ws = workspaceToDelete;
    if (!ws) return;
    setDeletingWorkspaceId(ws.id);
    try {
      await window.workspace.delete(ws.id);
      showNotice("success", `「${ws.name}」已删除`);
      if (editingId === ws.id) cancelForm();
      setWorkspaceToDelete(null);
      await loadWorkspaces();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeletingWorkspaceId(null);
    }
  }

  async function launchWorkspace(ws: Workspace) {
    setLaunchingId(ws.id);
    try {
      const result: LaunchResult = await window.workspace.launch(ws.id);
      showNotice(
        result.success ? "success" : "error",
        result.success ? `「${ws.name}」已启动` : result.errors.join("\n")
      );
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "启动失败");
    } finally {
      setLaunchingId(null);
    }
  }

  async function duplicateWorkspace(ws: Workspace) {
    try {
      await window.workspace.create({
        name: `${ws.name} (副本)`,
        description: ws.description,
        projectFolder: ws.projectFolder,
        openProjectFolderOnLaunch: ws.openProjectFolderOnLaunch,
        commands: ws.commands,
        urls: ws.urls,
        files: ws.files,
        aiContext: ws.aiContext,
        tools: ws.tools
      });
      showNotice("success", `「${ws.name}」已复制`);
      await loadWorkspaces();
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "复制失败");
    }
  }

  async function exportWorkspace(ws: Workspace) {
    try {
      const result = await window.workspace.exportWorkspace(ws.id);
      if (!result.canceled) showNotice("success", `已导出到：${result.filePath ?? ""}`);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "导出失败");
    }
  }

  async function importWorkspace() {
    setImportingJson(true);
    try {
      const ws = await window.workspace.importWorkspace();
      if (ws) {
        showNotice("success", `「${ws.name}」导入成功`);
        await loadWorkspaces();
      }
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "导入失败");
    } finally {
      setImportingJson(false);
    }
  }

  async function runTool(ws: Workspace, toolId: string) {
    const key = `${ws.id}:${toolId}`;
    setRunningTool(key);
    const tool = ws.tools.find((t) => t.id === toolId);
    const displayName = tool?.name ?? toolId;
    try {
      const result = await window.workspace.runTool(ws.id, toolId);
      showNotice(
        result.success ? "success" : "error",
        result.success
          ? `工具「${displayName}」已执行：${result.output.slice(0, 100)}`
          : `工具「${displayName}」失败：${result.output.slice(0, 100)}`
      );
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : "工具执行失败");
    } finally {
      setRunningTool(null);
    }
  }

  // ── Derived ───────────────────────────────────────────────────────────────

  const selectedWorkspace =
    editingId !== null ? workspaces.find((w) => w.id === editingId) ?? null : null;

  const isWorkspaceView = mode === "list" || mode === "create" || mode === "edit";

  // ── Render ────────────────────────────────────────────────────────────────

  // Show loading state while checking first-run status
  if (showOnboarding === null) {
    return (
      <main className="flex h-screen items-center justify-center bg-[var(--content-bg)]">
        <RefreshCw size={22} className="animate-spin text-[var(--sidebar-text-secondary)]" />
      </main>
    );
  }

  return (
    <main className="flex h-screen overflow-hidden bg-[var(--content-bg)] text-[var(--text-primary)]">

      {/* ── Onboarding overlay ── */}
      {showOnboarding && (
        <FirstRunOnboarding onComplete={handleOnboardingComplete} />
      )}

      {/* ── Sidebar — Claude.ai inspired white style ── */}
      <aside
        className="flex w-64 shrink-0 flex-col bg-[var(--sidebar-bg)]"
        style={{ borderRightColor: "var(--sidebar-border)", borderRightWidth: 1 }}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 px-4 py-4" style={{ borderBottomColor: "var(--sidebar-border)", borderBottomWidth: 1 }}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1a1a1a] text-white">
            <FolderKanban size={16} />
          </div>
          <div>
            <p className="text-base font-bold leading-tight" style={{ color: "var(--text-primary)" }}>Woden</p>
            <p className="text-xs" style={{ color: "var(--sidebar-text-secondary)" }}>本地项目启动器</p>
          </div>
        </div>

        {/* Top actions */}
        <div className="grid gap-1.5 px-3 py-3">
          <SidebarActionBtn onClick={startCreate}>
            <Plus size={13} />
            新建工作空间
          </SidebarActionBtn>
          <SidebarActionBtn
            onClick={() => void importWorkspace()}
            disabled={importingJson}
          >
            {importingJson
              ? <RefreshCw size={13} className="animate-spin" />
              : <FileUp size={13} />}
            导入 JSON
          </SidebarActionBtn>

          {/* Search */}
          <div className="relative mt-1">
            <Search
              size={13}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--sidebar-text-secondary)" }}
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索工作空间…"
              className="h-8 pl-8 pr-3 text-xs"
              style={{ backgroundColor: "var(--input-bg)", borderColor: "var(--input-border)", color: "var(--sidebar-text)" }}
            />
          </div>
        </div>

        {/* Workspace list */}
        <div className="min-h-0 flex-1 overflow-auto px-3 pb-2">
          {loading ? (
            <p className="px-1 py-2 text-xs" style={{ color: "var(--text-secondary)" }}>加载中…</p>
          ) : filteredWorkspaces.length === 0 ? null : (
            <div className="grid gap-0.5">
              {filteredWorkspaces.map((ws) => (
                <WorkspaceNavItem
                  key={ws.id}
                  workspace={ws}
                  active={ws.id === editingId && (mode === "edit" || mode === "create")}
                  onClick={() => startEdit(ws)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Bottom nav */}
        <div className="grid gap-0.5 px-3 py-3" style={{ borderTopColor: "var(--sidebar-border)", borderTopWidth: 1 }}>
          <SidebarNavItem
            icon={FolderKanban}
            label="工作空间"
            active={isWorkspaceView}
            onClick={goHome}
          />
          <SidebarNavItem
            icon={BookOpen}
            label="知识库"
            active={mode === "vault"}
            onClick={() => setMode("vault")}
          />
          <SidebarNavItem
            icon={Brain}
            label="技能中心"
            active={mode === "skills"}
            onClick={() => setMode("skills")}
          />
          <SidebarNavItem
            icon={Bot}
            label="AI 工作台"
            active={false}
            onClick={() => openAiWorkspaceNoWs()}
          />
          <SidebarNavItem
            icon={Cpu}
            label="AI 配置"
            active={mode === "aiProviders"}
            onClick={openAiProviders}
          />
          <SidebarNavItem
            icon={Settings}
            label="设置"
            active={mode === "settings"}
            onClick={openSettings}
          />
        </div>
      </aside>

      {/* ── Main panel ── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">

      {/* Update notification banner */}
      {updateNotification.info && !updateNotification.dismissed && (
        <div className="flex shrink-0 items-center justify-between border-b border-sky-200 bg-sky-50 px-6 py-2.5 text-sm text-sky-800">
          <span>
            发现新版本 {updateNotification.info.latestVersion}{" "}
            <button
              type="button"
              className="ml-1 font-semibold underline underline-offset-2 hover:text-sky-600"
              onClick={() => {
                void window.workspace.updates.openDownloadPage(
                  updateNotification.info!.releaseUrl,
                );
              }}
            >
              立即下载
            </button>
          </span>
          <button
            type="button"
            className="ml-4 h-7 w-7 shrink-0 opacity-50 hover:opacity-100"
            onClick={() =>
              setUpdateNotification((prev) => ({ ...prev, dismissed: true }))
            }
          >
            ×
          </button>
        </div>
      )}

      {/* Notice banner */}
      {notice && mode !== "settings" && (
          <div
            className={`flex shrink-0 items-center justify-between border-b px-6 py-2.5 text-sm ${
              notice.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            <span className="whitespace-pre-line">{notice.message}</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setNotice(null)}
              className="ml-4 h-7 w-7 shrink-0 opacity-50 hover:opacity-100"
            >
              ×
            </Button>
          </div>
        )}

        {/* Routed content */}
        {mode === "settings" ? (
          <SettingsPage onBack={goHome} onOpenAiProviders={openAiProviders} />
        ) : mode === "aiProviders" ? (
          <AIProviderPage onBack={goHome} />
        ) : mode === "vault" ? (
          <KnowledgeVaultPage onBack={goHome} />
        ) : mode === "skills" ? (
          <SkillsPage />
        ) : mode === "create" || mode === "edit" ? (
          <WorkspaceFormPage
            key={`${mode}-${editingId ?? "new"}`}
            mode={mode}
            value={formState}
            saving={saving}
            onCancel={cancelForm}
            onChange={setFormState}
            onSubmit={() => void saveWorkspace()}
          />
        ) : (
          /* ── List view ── */
          <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Page header */}
            <div className="flex shrink-0 items-center justify-between border-b px-8 py-4" style={{ backgroundColor: "var(--content-bg)", borderColor: "var(--content-border)" }}>
              <div>
                <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>工作空间</h2>
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  {workspaces.length > 0
                    ? `共 ${workspaces.length} 个${query ? ` · 筛选后 ${filteredWorkspaces.length} 个` : ""}`
                    : "点击「新建工作空间」开始"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void loadWorkspaces()}
                className="text-[var(--text-secondary)]"
              >
                <RefreshCw size={13} />
                刷新
              </Button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto px-8 py-6" style={{ backgroundColor: "var(--content-bg)" }}>
              {filteredWorkspaces.length === 0 ? (
                /* Empty state */
                <div className="flex h-full min-h-[280px] items-center justify-center">
                  <div className="max-w-xs text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--sidebar-active)]">
                      <FolderKanban size={24} className="text-[var(--text-secondary)]" />
                    </div>
                    <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      {query ? "无匹配结果" : "还没有工作空间"}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      {query
                        ? "换个关键词试试，或清空搜索框查看全部"
                        : "为每个项目创建一个工作空间，一键启动文件夹、链接、命令和 AI 助手。"}
                    </p>
                    {!query && (
                      <Button
                        onClick={startCreate}
                        variant="primary"
                        size="sm"
                        className="mt-4"
                      >
                        <Plus size={13} />
                        新建工作空间
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                  className="grid gap-3"
                  style={{
                    gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))"
                  }}
                >
                  {filteredWorkspaces.map((ws) => (
                    <WorkspaceCard
                      key={ws.id}
                      workspace={ws}
                      launching={launchingId === ws.id}
                      runningTool={runningTool}
                      onLaunch={() => void launchWorkspace(ws)}
                      onAiChat={() => openAiChat(ws)}
                      onEdit={() => startEdit(ws)}
                      onExport={() => void exportWorkspace(ws)}
                      onDuplicate={() => void duplicateWorkspace(ws)}
                      onDelete={() => setWorkspaceToDelete(ws)}
                      onRunTool={(id) => void runTool(ws, id)}
                    />
                  ))}
                </motion.div>
              )}
            </div>
          </section>
        )}

        {/* Edit timestamps footer */}
        {mode === "edit" && selectedWorkspace && (
          <div className="shrink-0 border-t px-8 py-2.5 text-xs" style={{ backgroundColor: "var(--content-bg)", borderColor: "var(--content-border)", color: "var(--text-secondary)" }}>
            创建于 {new Date(selectedWorkspace.createdAt).toLocaleString("zh-CN")} · 最后更新{" "}
            {new Date(selectedWorkspace.updatedAt).toLocaleString("zh-CN")}
          </div>
        )}
      </div>

      {/* ── Delete confirmation dialog ── */}
      <Dialog.Root
        open={workspaceToDelete !== null}
        onOpenChange={(open) => { if (!open) setWorkspaceToDelete(null); }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-zinc-950/35 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-white p-5 shadow-lg outline-none" style={{ borderColor: "var(--content-border)" }}>
            <Dialog.Title className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              删除工作空间
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-6" style={{ color: "var(--text-secondary)" }}>
              删除此工作空间将同时删除：
            </Dialog.Description>
            <ul className="mt-3 grid gap-2 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: "var(--content-border)", backgroundColor: "var(--input-bg)", color: "var(--sidebar-text)" }}>
              <li>工作空间配置</li>
              <li>AI 聊天记录</li>
              <li>本地工具配置</li>
            </ul>
            <p className="mt-3 text-sm" style={{ color: "var(--text-secondary)" }}>
              是否继续删除「{workspaceToDelete?.name ?? ""}」？此操作不可恢复。
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button>取消</Button>
              </Dialog.Close>
              <Button
                onClick={() => void confirmDeleteWorkspace()}
                disabled={deletingWorkspaceId !== null}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {deletingWorkspaceId !== null && (
                  <RefreshCw size={14} className="animate-spin" />
                )}
                删除
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}
