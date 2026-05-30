/**
 * IPC Orchestrator
 *
 * Thin registration layer that delegates to per-domain handler modules.
 * Phase Pre-Skill-2 Stabilization — extracted inline file parsing and chat export.
 */

import { app, dialog, ipcMain } from "electron";
import { readFile, writeFile } from "node:fs/promises";
import type {
  ChatMessage,
  VaultItem,
  WorkspaceInput,
  WorkspaceToolType,
} from "../shared/types";
import { normalizeTools } from "../shared/validation";
import { WorkspaceRepository } from "../database/workspaceRepository";
import { VaultRepository } from "../database/vaultRepository";
import { launchWorkspace } from "./launchWorkspace";
import { createElectronToolRunnerDeps, runTool } from "./services/toolRunner";
import { resolveWindowsShortcut } from "./services/toolTargetResolver";
import {
  searchInstalledApps,
  refreshInstalledAppsCache
} from "./services/installedAppsCache";
import { createDefaultValidatorDeps, validateToolTarget } from "./services/toolValidator";
import { getAiSettings, saveAiSettings } from "./aiSettings";
import { deleteChatHistory, getChatHistory, saveChatHistory } from "./chatHistory";
import { buildWorkspaceContext, buildMinimalWorkspaceContext } from "../shared/ai/contextBuilder";
import { registerAiHandlers } from "./ipc/aiHandlers";
import { registerVaultHandlers } from "./ipc/vaultHandlers";
import { registerFileParseHandlers } from "./ipc/fileParseHandlers";
import { registerChatExportHandlers } from "./ipc/chatExportHandlers";
import { validatePrecheckRequest, performRuntimeEnvironmentPrecheck } from "./ipc/runtimeEnvironmentPrecheckHandler";
import type { RuntimeEnvironmentPrecheckRequest } from "../shared/runtimeEnvironmentPrecheck";
// Legacy controlled runtime IPC is intentionally not registered.
// New runtime execution must go through runtime:executeControlledRuntime.
// import { registerControlledRuntimeExecutionHandler } from "./ipc/runtimeControlledExecutionHandler";
import { registerMarkdownToWordHandler } from "./ipc/markdownToWordHandler";
import { registerToolDownloadHandlers } from "./ipc/toolDownloadHandlers";
import { registerShellHandlers } from "./ipc/shellHandlers";
import { handleEnvironmentCheck } from "./ipc/environmentCheckHandler";
import { registerRuntimeHandlers } from "./ipc/runtimeHandlers";

export function registerWorkspaceIpc(repository: WorkspaceRepository, vaultRepo: VaultRepository): void {

  // ── Workspace CRUD ────────────────────────────────────────────────────────
  ipcMain.handle("workspace:list", () => repository.list());

  ipcMain.handle("workspace:get", (_event, id: number) => repository.get(id));

  ipcMain.handle("workspace:create", (_event, data: Partial<WorkspaceInput>) =>
    repository.create(data)
  );

  ipcMain.handle(
    "workspace:update",
    (_event, id: number, data: Partial<WorkspaceInput>) => repository.update(id, data)
  );

  ipcMain.handle("workspace:delete", async (_event, id: number) => {
    await repository.delete(id);
    await deleteChatHistory(app.getPath("userData"), id);
  });

  // ── Launch ────────────────────────────────────────────────────────────────
  ipcMain.handle("workspace:launch", async (_event, id: number) => {
    const workspace = await repository.get(id);
    if (!workspace) throw new Error(`Workspace ${id} not found`);
    return launchWorkspace(workspace);
  });

  // ── Run workspace tool ────────────────────────────────────────────────────
  ipcMain.handle(
    "workspace:runTool",
    async (_event, workspaceId: number, toolId: string) => {
      const workspace = await repository.get(workspaceId);
      if (!workspace) throw new Error(`Workspace ${workspaceId} not found`);

      const tool = workspace.tools.find((t) => t.id === toolId);
      if (!tool) throw new Error(`Tool ID "${toolId}" not found`);

      const cwd = workspace.projectFolder || undefined;
      return runTool(tool, cwd, createElectronToolRunnerDeps());
    }
  );

  // ── File / folder pickers ─────────────────────────────────────────────────
  ipcMain.handle("workspace:pickFolder", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "Select project folder",
      properties: ["openDirectory"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  ipcMain.handle("workspace:pickFiles", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "Select files",
      filters: [
        { name: "Spreadsheet", extensions: ["xlsx", "xls", "xlsm", "csv", "et", "ett"] },
        { name: "WPS Documents", extensions: ["wps", "wpt", "et", "ett"] },
        { name: "Office Documents", extensions: ["docx", "doc", "pptx", "ppt", "pdf"] },
        { name: "Text/Code", extensions: ["txt", "md", "json", "ts", "js", "py", "go", "rs"] },
        { name: "All files", extensions: ["*"] }
      ],
      properties: ["openFile", "multiSelections"]
    });
    return canceled ? [] : filePaths;
  });

  /** Markdown-first file picker: defaults to .md, falls back to All Files. */
  ipcMain.handle("workspace:pickMarkdownFile", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "选择 Markdown 文件",
      filters: [
        { name: "Markdown Files (*.md)", extensions: ["md"] },
        { name: "All Files (*.*)", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  // ── Tool target pickers ───────────────────────────────────────────────────
  ipcMain.handle("tool:pickProgram", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "Select program",
      filters: [
        { name: "All Supported Launch Targets", extensions: ["exe", "bat", "cmd", "lnk", "url"] },
        { name: "Applications (.exe)", extensions: ["exe"] },
        { name: "Desktop Shortcuts (.lnk)", extensions: ["lnk"] },
        { name: "Internet Shortcuts (.url)", extensions: ["url"] },
        { name: "Batch Scripts (.bat .cmd)", extensions: ["bat", "cmd"] },
        { name: "All Files (*.*)", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  ipcMain.handle("tool:pickScript", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "Select script file",
      filters: [
        { name: "All Supported Scripts", extensions: ["bat", "cmd", "ps1", "py", "js", "ts", "sh", "vbs"] },
        { name: "Batch scripts (.bat .cmd)", extensions: ["bat", "cmd"] },
        { name: "PowerShell scripts (.ps1)", extensions: ["ps1"] },
        { name: "Python scripts (.py)", extensions: ["py"] },
        { name: "Node.js scripts (.js .ts)", extensions: ["js", "ts"] },
        { name: "Shell scripts (.sh)", extensions: ["sh"] },
        { name: "All Files (*.*)", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  /** Pick any file — for the "file" tool type. */
  ipcMain.handle("tool:pickFile", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "Select file",
      filters: [
        { name: "All Files (*.*)", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    return canceled || filePaths.length === 0 ? null : filePaths[0];
  });

  // ── Tool target validation ────────────────────────────────────────────────
  ipcMain.handle(
    "tool:validateTarget",
    (_event, type: WorkspaceToolType, target: string) =>
      validateToolTarget(type, target, createDefaultValidatorDeps())
  );

  // ── Shortcut resolution ───────────────────────────────────────────────────
  ipcMain.handle(
    "tool:resolveShortcut",
    (_event, lnkPath: string) => resolveWindowsShortcut(lnkPath)
  );

  // ── Installed apps search ────────────────────────────────────────────────
  ipcMain.handle(
    "tool:searchInstalledApps",
    (_event, keyword: string) => searchInstalledApps(keyword)
  );

  ipcMain.handle(
    "tool:refreshInstalledAppsCache",
    () => refreshInstalledAppsCache()
  );

  // ── Tool test-open ────────────────────────────────────────────────────────
  ipcMain.handle(
    "tool:testOpen",
    async (_event, type: WorkspaceToolType, target: string) => {
      const tool = {
        id: "__test__",
        name: "test",
        type,
        target,
        createdAt: new Date().toISOString()
      };
      try {
        const result = await runTool(tool, undefined, createElectronToolRunnerDeps());
        if (result.success) {
          const msg =
            type === "script" || type === "command"
              ? `Test success: ${result.output.slice(0, 300)}`
              : "Test success, can open.";
          return { success: true, message: msg };
        }
        return { success: false, message: `Test failed: ${result.output.slice(0, 300)}` };
      } catch (err) {
        return {
          success: false,
          message: `Test failed: ${err instanceof Error ? err.message : String(err)}`
        };
      }
    }
  );

  // ── Export workspace to JSON ──────────────────────────────────────────────
  ipcMain.handle("workspace:export", async (_event, id: number) => {
    const workspace = await repository.get(id);
    if (!workspace) throw new Error(`Workspace ${id} not found`);

    const { filePath, canceled } = await dialog.showSaveDialog({
      title: "Export workspace",
      defaultPath: `${workspace.name}.json`,
      filters: [{ name: "JSON files", extensions: ["json"] }]
    });

    if (canceled || !filePath) return { canceled: true };

    const exportData: WorkspaceInput = {
      name: workspace.name,
      description: workspace.description,
      projectFolder: workspace.projectFolder,
      openProjectFolderOnLaunch: workspace.openProjectFolderOnLaunch,
      commands: workspace.commands,
      urls: workspace.urls,
      files: workspace.files,
      aiContext: workspace.aiContext,
      tools: workspace.tools
    };

    await writeFile(filePath, JSON.stringify(exportData, null, 2), "utf-8");
    return { canceled: false, filePath };
  });

  // ── Import workspace from JSON ────────────────────────────────────────────
  ipcMain.handle("workspace:import", async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: "Import workspace",
      filters: [{ name: "JSON files", extensions: ["json"] }],
      properties: ["openFile"]
    });

    if (canceled || filePaths.length === 0) return null;

    const content = await readFile(filePaths[0], "utf-8");

    let raw: Record<string, unknown>;
    try {
      const parsed = JSON.parse(content) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("File content is not a valid workspace object");
      }
      raw = parsed as Record<string, unknown>;
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : "Invalid JSON file");
    }

    // normalizeTools handles both legacy {name,command} and new {id,type,target,...}
    const tools = normalizeTools(Array.isArray(raw["tools"]) ? raw["tools"] : []);

    return repository.create({
      name: typeof raw["name"] === "string" ? raw["name"] : "",
      description: typeof raw["description"] === "string" ? raw["description"] : "",
      projectFolder: typeof raw["projectFolder"] === "string" ? raw["projectFolder"] : "",
      openProjectFolderOnLaunch:
        typeof raw["openProjectFolderOnLaunch"] === "boolean"
          ? raw["openProjectFolderOnLaunch"]
          : false,
      commands: Array.isArray(raw["commands"])
        ? (raw["commands"] as unknown[]).filter((x): x is string => typeof x === "string")
        : [],
      urls: Array.isArray(raw["urls"])
        ? (raw["urls"] as unknown[]).filter((x): x is string => typeof x === "string")
        : [],
      files: Array.isArray(raw["files"])
        ? (raw["files"] as unknown[]).filter((x): x is string => typeof x === "string")
        : [],
      aiContext: typeof raw["aiContext"] === "string" ? raw["aiContext"] : "",
      tools
    });
  });

  // ── Workspace archive (for delete confirmation) ───────────────────────────
  ipcMain.handle("workspace:getArchive", async (_event, id: number) => {
    const workspace = await repository.get(id);
    if (!workspace) throw new Error(`Workspace ${id} not found`);
    const chatMessages = await getChatHistory(app.getPath("userData"), id);
    return { workspace, chatHistory: chatMessages, exportedAt: new Date().toISOString() };
  });

  // ── Chat History ──────────────────────────────────────────────────────────
  ipcMain.handle("chat:getHistory", (_event, workspaceId: number) =>
    getChatHistory(app.getPath("userData"), workspaceId)
  );

  ipcMain.handle(
    "chat:saveHistory",
    (_event, workspaceId: number, messages: ChatMessage[]) =>
      saveChatHistory(app.getPath("userData"), workspaceId, messages)
  );

  // ── Context Builder ────────────────────────────────────────────────────────
  ipcMain.handle(
    "context:buildWorkspaceContext",
    async (_event, workspaceId: number | null, options?: { vaultItemIds?: string[]; maxTokens?: number }) => {
      let vaultItems: VaultItem[] | undefined;

      if (options?.vaultItemIds && options.vaultItemIds.length > 0) {
        // Fetch only explicitly selected vault items, capped at 5
        const ids = options.vaultItemIds.slice(0, 5);
        vaultItems = await vaultRepo.getBatch(ids);
      }

      // ── Global / invalid workspaceId → minimal context ──────────────────
      if (workspaceId === null || workspaceId <= 0) {
        return buildMinimalWorkspaceContext({ vaultItems, maxTokens: options?.maxTokens });
      }

      // ── Valid workspaceId → full workspace context ──────────────────────
      const workspace = await repository.get(workspaceId);
      if (!workspace) throw new Error(`Workspace ${workspaceId} not found`);

      return buildWorkspaceContext(workspace, { ...options, vaultItems });
    }
  );

  // ── Phase Runtime-Environment-Precheck-v0: Read-only precheck ──────────
  // Renderer invokes this to request a read-only environment precheck.
  // Main validates the request, performs safe checks, and returns results.
  // No filesystem mutation, no dependency install, no script execution.
  ipcMain.handle(
    "skill:precheckEnvironment",
    async (
      _event: Electron.IpcMainInvokeEvent,
      request: RuntimeEnvironmentPrecheckRequest,
    ): Promise<import("../shared/runtimeEnvironmentPrecheck").RuntimeEnvironmentPrecheckResult> => {
      // 1. Validate request
      const validationError = validatePrecheckRequest(request);
      if (validationError) {
        return {
          requestId: request.id || "unknown",
          status: "unknown",
          items: [],
          summary: `请求验证失败: ${validationError}`,
          checkedAt: new Date().toISOString(),
          readOnly: true,
        };
      }

      // 2. Perform read-only precheck
      return performRuntimeEnvironmentPrecheck(request);
    },
  );

  // ── Environment Check (Phase Woden v0 — Runtime Tools) ──────────────────
  // Runs in main process only — constrained execFile, no shell, no install.
  // Renderer has zero execution authority; invokes only via safe IPC.
  ipcMain.handle("skill:environmentCheck", async () => {
    return handleEnvironmentCheck();
  });

  // ── Register extracted module handlers ─────────────────────────────────
  registerVaultHandlers(vaultRepo);
  registerFileParseHandlers();
  registerChatExportHandlers();
  registerAiHandlers(vaultRepo);
  // Legacy controlled runtime IPC is intentionally not registered.
  // New runtime execution must go through runtime:executeControlledRuntime.
  // registerControlledRuntimeExecutionHandler();
  registerMarkdownToWordHandler();
  registerToolDownloadHandlers();
  registerShellHandlers();

  // ── Runtime IPC v0 ────────────────────────────────────────────────────
  registerRuntimeHandlers();
}