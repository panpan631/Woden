import { useEffect, useMemo, useState } from "react";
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
import { FirstRunOnboarding } from "./components/onboarding/FirstRunOnboarding";
import { DeleteWorkspaceDialog } from "./components/app/DeleteWorkspaceDialog";
import { AppNoticeBanner } from "./components/app/AppNoticeBanner";
import { AppEditFooter } from "./components/app/AppEditFooter";
import { WorkspaceListView } from "./components/app/WorkspaceListView";
import { AppSidebar } from "./components/app/AppSidebar";
import { AppUpdateBanner, type UpdateNotificationState } from "./components/app/AppUpdateBanner";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ViewMode = "list" | "create" | "edit" | "settings" | "vault" | "skills" | "aiProviders";

interface Notice {
  tone: "success" | "error";
  message: string;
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

      {/* ── Sidebar ── */}
      <AppSidebar
        loading={loading}
        query={query}
        importingJson={importingJson}
        filteredWorkspaces={filteredWorkspaces}
        editingId={editingId}
        mode={mode}
        isWorkspaceView={isWorkspaceView}
        onQueryChange={setQuery}
        onStartCreate={startCreate}
        onImportWorkspace={() => void importWorkspace()}
        onSelectWorkspace={startEdit}
        onGoHome={goHome}
        onOpenVault={() => setMode("vault")}
        onOpenSkills={() => setMode("skills")}
        onOpenAiWorkspace={openAiWorkspaceNoWs}
        onOpenAiProviders={openAiProviders}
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

      {/* Notice banner */}
      {notice && mode !== "settings" && (
        <AppNoticeBanner
          notice={notice}
          onDismiss={() => setNotice(null)}
        />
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
          <WorkspaceListView
            workspaces={workspaces}
            filteredWorkspaces={filteredWorkspaces}
            query={query}
            launchingId={launchingId}
            runningTool={runningTool}
            onRefresh={() => void loadWorkspaces()}
            onStartCreate={startCreate}
            onLaunch={(ws) => void launchWorkspace(ws)}
            onAiChat={openAiChat}
            onEdit={startEdit}
            onExport={(ws) => void exportWorkspace(ws)}
            onDuplicate={(ws) => void duplicateWorkspace(ws)}
            onDelete={setWorkspaceToDelete}
            onRunTool={(ws, toolId) => void runTool(ws, toolId)}
          />
        )}

        {/* Edit timestamps footer */}
        <AppEditFooter
          mode={mode === "edit" ? "edit" : "create"}
          workspace={selectedWorkspace}
        />
      </div>

      {/* ── Delete confirmation dialog ── */}
      <DeleteWorkspaceDialog
        workspace={workspaceToDelete}
        deletingWorkspaceId={deletingWorkspaceId}
        onOpenChange={(open) => { if (!open) setWorkspaceToDelete(null); }}
        onConfirmDelete={() => void confirmDeleteWorkspace()}
      />
    </main>
  );
}