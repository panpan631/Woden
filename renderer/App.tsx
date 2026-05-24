import { useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { LaunchResult, Workspace } from "../shared/types";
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
import { GlobalTextContextMenu } from "./components/common/GlobalTextContextMenu";
import { FirstRunOnboarding } from "./components/onboarding/FirstRunOnboarding";
import { DeleteWorkspaceDialog } from "./components/app/DeleteWorkspaceDialog";
import { WorkspaceFormDialog } from "./components/app/WorkspaceFormDialog";
import { AppEditFooter } from "./components/app/AppEditFooter";
import { WorkspaceListView } from "./components/app/WorkspaceListView";
import { AppSidebar } from "./components/app/AppSidebar";
import { AppUpdateBanner, type UpdateNotificationState } from "./components/app/AppUpdateBanner";
import { ToastContainer, type ToastMessage, type ToastTone } from "./components/app/ToastContainer";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ViewMode = "list" | "settings" | "vault" | "skills";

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
      pushToast("error", "无法完成新手引导设置");
    }
    setShowOnboarding(false);
  }

  // ── Route detection ──────────────────────────────────────────────────
  const hash = window.location.hash;
  if (hash.startsWith("#/ai-workspace")) {
    return (
      <>
        <AIWorkspaceWindow />
        <GlobalTextContextMenu />
      </>
    );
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
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [formDialogMode, setFormDialogMode] = useState<"create" | "edit">("create");
  const [formState, setFormState] = useState<WorkspaceFormState>(emptyFormState());
  const formStateRef = useRef<WorkspaceFormState>(emptyFormState());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [launchingId, setLaunchingId] = useState<number | null>(null);
  const launchingRef = useRef(new Set<number>());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [importingJson, setImportingJson] = useState(false);
  const [runningTool, setRunningTool] = useState<string | null>(null);
  const [workspaceToDelete, setWorkspaceToDelete] = useState<Workspace | null>(null);
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState<number | null>(null);
  const [updateNotification, setUpdateNotification] = useState<UpdateNotificationState>({
    info: null,
    dismissed: false,
  });
  const [settingsSubPage, setSettingsSubPage] = useState<"main" | "aiProviders">("main");

  function setFormDraft(next: WorkspaceFormState) {
    formStateRef.current = next;
    setFormState(next);
  }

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

  const sidebarWorkspaces = useMemo(() => {
    const pinned = filteredWorkspaces.filter((workspace) => workspace.pinned);
    const unpinned = filteredWorkspaces.filter((workspace) => !workspace.pinned);
    return [...pinned, ...unpinned];
  }, [filteredWorkspaces]);

  // ── Data loading ──────────────────────────────────────────────────────────

  async function loadWorkspaces() {
    // Defensive guard: check that workspace API exists
    if (!window.workspace || typeof window.workspace.list !== "function") {
      pushToast("error", "工作空间 API 未就绪");
      setLoading(false);
      setWorkspaces([]);
      return;
    }
    setLoading(true);
    try {
      setWorkspaces(await window.workspace.list());
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "加载工作空间失败");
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

  // ── Toast helpers ────────────────────────────────────────────────────────

  const toastIdRef = useRef(0);

  function pushToast(tone: ToastTone, title: string, subtitle?: string) {
    const id = ++toastIdRef.current;
    setToasts((prev) => {
      const dupIndex = prev.findIndex((t) => t.tone === tone && t.title === title);
      if (dupIndex !== -1) {
        // Replace existing duplicate toast — restarts timer, avoids stacking
        const updated = [...prev];
        updated[dupIndex] = { id, tone, title, subtitle };
        return updated;
      }
      return [...prev, { id, tone, title, subtitle }];
    });
    const dismissDelay = tone === "error" ? 6000 : 3000;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, dismissDelay);
  }

  function dismissToast(id: number) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

  // ── Navigation ────────────────────────────────────────────────────────────

  function startCreate() {
    setFormDialogMode("create");
    setEditingId(null);
    const next = emptyFormState();
    setFormDraft(next);
    setFormDialogOpen(true);
  }

  function startEdit(ws: Workspace) {
    setFormDialogMode("edit");
    setEditingId(ws.id);
    setFormDraft(workspaceToFormState(ws));
    setFormDialogOpen(true);
  }

  function cancelForm() {
    setFormDialogOpen(false);
    setEditingId(null);
    setFormDraft(emptyFormState());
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
    setSettingsSubPage("main");
  }

  function goHome() {
    setMode("list");
  }

  function handleSelectWorkspace(ws: Workspace) {
    setMode("list");
    setSelectedWorkspaceId(ws.id);
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────

  async function saveWorkspace() {
    const input = formStateToInput(formStateRef.current);
    if (!input.name) {
      pushToast("error", "工作空间名称不能为空");
      return;
    }

    // Defensive guard: check that workspace create/update API exists
    if (!window.workspace || typeof window.workspace.create !== "function") {
      pushToast("error", "保存工作空间失败，请检查输入后重试。");
      return;
    }

    setSaving(true);
    try {
      if (formDialogMode === "edit" && editingId !== null) {
        const existing = workspaces.find((workspace) => workspace.id === editingId);
        await window.workspace.update(editingId, existing ? { ...existing, ...input } : input);
        pushToast("success", "工作空间已更新");
      } else {
        await window.workspace.create(input);
        pushToast("success", "工作空间已创建");
      }
      setFormDialogOpen(false);
      setEditingId(null);
      setFormDraft(emptyFormState());
      await loadWorkspaces();
    } catch (err) {
        pushToast("error", "保存工作空间失败，请检查输入后重试。");
    } finally {
      setSaving(false);
    }
  }

  async function renameWorkspace(id: number, newName: string) {
    try {
      const workspace = workspaces.find((ws) => ws.id === id);
      if (!workspace) {
        throw new Error(`Workspace ${id} not found`);
      }
      const trimmedName = newName.trim();
      await window.workspace.update(id, { ...workspace, name: trimmedName });
      pushToast("success", `已重命名为「${trimmedName}」`);
      await loadWorkspaces();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "重命名失败");
    }
  }

  async function toggleWorkspacePinned(workspace: Workspace) {
    try {
      const nextPinned = !workspace.pinned;
      await window.workspace.update(workspace.id, {
        ...workspace,
        pinned: nextPinned,
      });
      pushToast("success", nextPinned ? "宸茶涓虹疆椤?" : "宸插彇娑堢疆椤?");
      await loadWorkspaces();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "鏇存柊缃《鐘舵€佸け璐?");
    }
  }

  async function confirmDeleteWorkspace() {
    const ws = workspaceToDelete;
    if (!ws) return;
    setDeletingWorkspaceId(ws.id);
    try {
      await window.workspace.delete(ws.id);
      pushToast("success", `「${ws.name}」已删除`);
      if (editingId === ws.id) cancelForm();
      setWorkspaceToDelete(null);
      await loadWorkspaces();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeletingWorkspaceId(null);
    }
  }

  async function launchWorkspace(ws: Workspace) {
    // Synchronous deduplicate guard: prevent re-entrant launch before React re-renders
    if (launchingRef.current.has(ws.id)) {
      return;
    }
    launchingRef.current.add(ws.id);
    setLaunchingId(ws.id);

    const autoStartTools = (ws.tools || []).filter((t) => t.autoStart === true);

    // Check if no autoStart tools — show friendly feedback early
    if (autoStartTools.length === 0 && ws.urls.length === 0 && ws.files.length === 0 && ws.commands.length === 0) {
      pushToast("info", "没有设置自动运行的工具");
      launchingRef.current.delete(ws.id);
      setLaunchingId(null);
      return;
    }

    try {
      const result: LaunchResult = await window.workspace.launch(ws.id);

      const launchedCount = autoStartTools.length;

      if (result.success) {
        pushToast("success", `${ws.name} 已启动`, launchedCount > 0 ? `已执行 ${launchedCount} 个工具` : undefined);
      } else if (result.errors.length > 0) {
        console.error(`[launchWorkspace] ${ws.name} (id=${ws.id}):`, result.errors);
        pushToast("error", "部分工具启动失败", result.errors.join("；"));
      } else {
        pushToast("success", `${ws.name} 已启动`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[launchWorkspace] ${ws.name} (id=${ws.id}):`, msg);
      pushToast("error", "启动失败，请检查工具配置");
    } finally {
      launchingRef.current.delete(ws.id);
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
      pushToast("success", `「${ws.name}」已复制`);
      await loadWorkspaces();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "复制失败");
    }
  }

  async function exportWorkspace(ws: Workspace) {
    try {
      const result = await window.workspace.exportWorkspace(ws.id);
      if (!result.canceled) pushToast("success", `已导出到：${result.filePath ?? ""}`);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "导出失败");
    }
  }

  async function importWorkspace() {
    setImportingJson(true);
    try {
      const ws = await window.workspace.importWorkspace();
      if (ws) {
        pushToast("success", `「${ws.name}」导入成功`);
        await loadWorkspaces();
      }
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "导入失败");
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
      pushToast(
        result.success ? "success" : "error",
        result.success
          ? `已启动：${displayName}`
          : `工具「${displayName}」失败：${result.output.slice(0, 100)}`
      );
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "工具执行失败");
    } finally {
      setRunningTool(null);
    }
  }

  // ── Derived ───────────────────────────────────────────────────────────────

  const selectedWorkspace =
    editingId !== null ? workspaces.find((w) => w.id === editingId) ?? null : null;

  const isWorkspaceView = mode === "list";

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

      {/* ── Sidebar ── */}
      <AppSidebar
        loading={loading}
        filteredWorkspaces={sidebarWorkspaces}
        editingId={editingId}
        selectedWorkspaceId={selectedWorkspaceId}
        mode={mode}
        isWorkspaceView={isWorkspaceView}
        launchingId={launchingId}
        onStartCreate={startCreate}
        onLaunchWorkspace={(ws) => void launchWorkspace(ws)}
        onEditWorkspace={startEdit}
        onRenameWorkspace={(id, newName) => renameWorkspace(id, newName)}
        onTogglePinned={(workspace) => void toggleWorkspacePinned(workspace)}
        onDeleteWorkspace={setWorkspaceToDelete}
        onSelectWorkspace={handleSelectWorkspace}
        onGoHome={goHome}
        onOpenVault={() => setMode("vault")}
        onOpenSkills={() => setMode("skills")}
        onOpenAiWorkspace={openAiWorkspaceNoWs}
        onOpenSettings={openSettings}
      />

      {/* ── Main panel ── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-auto">

      {/* Update notification banner */}
      {updateNotification.info && !updateNotification.dismissed && (
        <AppUpdateBanner
          updateNotification={updateNotification}
          onOpenDownload={() => {
            void window.workspace.updates.openDownloadPage(
              updateNotification.info!.releaseUrl,
            );
          }}
          onDismiss={() =>
            setUpdateNotification((prev) => ({ ...prev, dismissed: true }))
          }
        />
      )}

        {/* Routed content */}
        {mode === "settings" ? (
          settingsSubPage === "aiProviders"
            ? <AIProviderPage onBack={() => setSettingsSubPage("main")} />
            : <SettingsPage onBack={goHome} onOpenAiProviders={() => setSettingsSubPage("aiProviders")} />
        ) : mode === "vault" ? (
          <KnowledgeVaultPage onBack={goHome} />
        ) : mode === "skills" ? (
          <SkillsPage />
        ) : (
          <WorkspaceListView
            workspaces={workspaces}
            filteredWorkspaces={filteredWorkspaces}
            query={query}
            selectedWorkspaceId={selectedWorkspaceId}
            launchingId={launchingId}
            runningTool={runningTool}
            onRefresh={() => void loadWorkspaces()}
            onStartCreate={startCreate}
            onLaunch={(ws) => void launchWorkspace(ws)}
            onEdit={startEdit}
            onAiChat={(ws) => openAiChat(ws)}
            onExport={(ws) => void exportWorkspace(ws)}
            onDuplicate={(ws) => void duplicateWorkspace(ws)}
            onRunTool={(ws, toolId) => void runTool(ws, toolId)}
          />
        )}

        {/* Edit timestamps footer */}
        {editingId !== null && (
          <AppEditFooter
            mode="edit"
            workspace={selectedWorkspace}
          />
        )}
      </div>

      {/* ── Workspace form dialog (create / edit) ── */}
      <WorkspaceFormDialog
        open={formDialogOpen}
        mode={formDialogMode}
        value={formState}
        saving={saving}
        onOpenChange={(open) => {
          if (!open) cancelForm();
        }}
        onChange={setFormDraft}
        onSubmit={() => void saveWorkspace()}
      />

      {/* ── Delete confirmation dialog ── */}
      <DeleteWorkspaceDialog
        workspace={workspaceToDelete}
        deletingWorkspaceId={deletingWorkspaceId}
        onOpenChange={(open) => { if (!open) setWorkspaceToDelete(null); }}
        onConfirmDelete={() => void confirmDeleteWorkspace()}
      />

      {/* ── Toast notifications ── */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* ── Global right-click edit menu for text inputs ── */}
      <GlobalTextContextMenu />
    </main>
  );
}