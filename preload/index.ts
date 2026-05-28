import { contextBridge, ipcRenderer, webUtils } from "electron";
import type {
  AiSettings,
  ChatMessage,
  WorkspaceApi,
  WorkspaceInput,
  WorkspaceToolType,
  AIConversation,
  AIConversationMessage,
  CrashLogEntry
} from "../shared/types";

const workspaceApi: WorkspaceApi = {
  // ── Skill Hub (Phase Skill-0 → Skill-2) ────────────────────────────────
  skills: {
    list: () => ipcRenderer.invoke("skill:list"),
    get: (id: string) => ipcRenderer.invoke("skill:get", id),
    export: (skillId: string) => ipcRenderer.invoke("skill:export", skillId),
    rename: (id: string, name: string) => ipcRenderer.invoke("skill:rename", id, name),
    delete: (id: string) => ipcRenderer.invoke("skill:delete", id),
    execute: (skillId: string, formValues: Record<string, string>, vaultNoteIds?: string[]) =>
      ipcRenderer.invoke("skill:execute", { skillId, formValues, vaultNoteIds }),
    getHubDefinition: (skillId: string) =>
      ipcRenderer.invoke("skill:getHubDefinition", skillId),
    listHubSkills: () => ipcRenderer.invoke("skill:listHubSkills"),
    setCategory: (id: string, category: string) =>
      ipcRenderer.invoke("skill:setCategory", id, category),
    hide: (id: string) =>
      ipcRenderer.invoke("skill:hide", id),
    listHiddenIds: () =>
      ipcRenderer.invoke("skill:listHiddenIds"),
    /** Phase Skill-Package-Import-v0: Validate and import a Skill package. */
    importPackage: (pkgJson: unknown) =>
      ipcRenderer.invoke("skill:importPackage", pkgJson),
    /** Phase Skill-Package-Import-v0-fix: Read a skill package file by absolute path (drag-and-drop). Returns utf-8 text. */
    readPackageFile: (filePath: string) =>
      ipcRenderer.invoke("skill:readPackageFile", filePath),
    /** Phase Skill-Package-Import-v0: Open native file picker and read .json/.woden file contents. */
    pickPackageFile: () =>
      ipcRenderer.invoke("skill:pickPackageFile"),
    /**
     * Legacy disabled API.
     * Kept temporarily for renderer compatibility.
     * Main process always rejects this call.
     */
    executeScript: (code: string, language: "python" | "powershell" | "bat") =>
      ipcRenderer.invoke("skill:executeScript", { code, language }),
    /** Phase Skill-Script-Preflight-v0: Check if the required runtime exists. */
    checkRuntime: (language: "python" | "powershell" | "bat") =>
      ipcRenderer.invoke("skill:checkRuntime", language),
    /** Phase Python-Dep-Check-v0: Check Python dependencies before execution. */
    checkPythonDeps: (code: string) =>
      ipcRenderer.invoke("skill:checkPythonDeps", code),
    /**
     * Legacy disabled API.
     * Kept temporarily for renderer compatibility.
     * Main process always rejects this call.
     */
    installPythonDependencies: (packages: string[]) =>
      ipcRenderer.invoke("skill:installPythonDependencies", packages),
    /** Phase Script-Dry-Run-v0: Dry-run validation (syntax check) for Python scripts. */
    checkScriptDryRun: (code: string) =>
      ipcRenderer.invoke("skill:checkScriptDryRun", code),
          /**
           * @deprecated Legacy controlled runtime path.
           * Disabled during Runtime Mainline Cleanup.
           * Use window.workspace.executeControlledRuntime instead.
           */
          requestControlledRuntimeExecution: async () => ({
            requestId: "__deprecated__",
            state: "blocked" as const,
            summary: [
              {
                action: "legacy_controlled_runtime",
                status: "failed" as const,
                message:
                  "Legacy controlled runtime execution is disabled. Use executeControlledRuntime instead.",
              },
            ],
          }),
    /** Markdown to Word v0: Convert a .md file to .docx using Node.js (read_only + new_output). */
    executeMarkdownToWord: (request: import("../shared/markdownToWordTypes").MarkdownToWordRequest) =>
      ipcRenderer.invoke("skill:executeMarkdownToWord", request),
    /** Environment Check v0: Check installed development tools (python, node, git, ffmpeg) via main process only */
    environmentCheck: () =>
      ipcRenderer.invoke("skill:environmentCheck"),
    /** Tool download: Open a download page in the user's default browser. */
    openDownloadPage: (url: string) =>
      ipcRenderer.invoke("tool:openDownloadPage", url),
    /** Tool download: Download installer to Downloads/Woden. Returns { success, filePath, error }. */
    downloadTool: (toolName: string, downloadUrl: string) =>
      ipcRenderer.invoke("tool:downloadTool", { toolName, downloadUrl }),
    /** Listen for download events (progress, complete, error) from main process. */
    onDownloadEvent: (callback: (event: { toolName: string; type: string; progress?: { percent: number; bytes: number; total: number }; filePath?: string; fileName?: string; error?: string }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, data: any) => callback(data);
      ipcRenderer.on("tool:download-event", handler);
      return () => {
        ipcRenderer.removeListener("tool:download-event", handler);
      };
    },
    /** Get the Woden download directory path. */
    getDownloadDir: () =>
      ipcRenderer.invoke("tool:getDownloadDir"),
    /** Phase Required-Tools Detection: Check whether specific required tools are available. Read-only. */
    checkRequiredTools: (requiredTools: string[]) =>
      ipcRenderer.invoke("skill:checkRequiredTools", requiredTools),
    /** Phase Required-Tools Detection: Detect all known environment tools. Read-only. */
    detectEnvironment: () =>
      ipcRenderer.invoke("skill:detectEnvironment"),
  },
  skillCategories: {
    list: () => ipcRenderer.invoke("skillCategory:list"),
    create: (name: string) => ipcRenderer.invoke("skillCategory:create", name),
    rename: (id: string, name: string) => ipcRenderer.invoke("skillCategory:rename", id, name),
    delete: (id: string) => ipcRenderer.invoke("skillCategory:delete", id),
  },

  // ── Skill Projects (Phase Skill-2: Multi-tab persistence) ──────────────
  skillProjects: {
    list: (skillId?: string) => ipcRenderer.invoke("skillProject:list", skillId),
    export: (projectId: string, format: string) => ipcRenderer.invoke("skillProject:export", projectId, format),
    exportPrompt: (defaultName: string, content: string) =>
      ipcRenderer.invoke("skillProject:exportPrompt", defaultName, content),
    get: (id: string) => ipcRenderer.invoke("skillProject:get", id),
    create: (params: { skillId: string; tabLabel: string; modeId: string; formData?: string }) =>
      ipcRenderer.invoke("skillProject:create", params),
    update: (id: string, data: { tabLabel?: string; modeId?: string; formData?: string }) =>
      ipcRenderer.invoke("skillProject:update", id, data),
    delete: (id: string) => ipcRenderer.invoke("skillProject:delete", id),
    updateFormData: (id: string, formData: string) =>
      ipcRenderer.invoke("skillProject:updateFormData", id, formData),
    rename: (id: string, tabLabel: string) =>
      ipcRenderer.invoke("skillProject:rename", id, tabLabel),
    saveAiAnalysis: (id: string, analysis: string) =>
      ipcRenderer.invoke("skillProject:saveAiAnalysis", id, analysis),
    updateLastUsed: (id: string) =>
      ipcRenderer.invoke("skillProject:updateLastUsed", id),
    markCompleted: (id: string) =>
      ipcRenderer.invoke("skillProject:markCompleted", id),
  },

  // Workspace CRUD
  list: () => ipcRenderer.invoke("workspace:list"),
  get: (id: number) => ipcRenderer.invoke("workspace:get", id),
  create: (data: Partial<WorkspaceInput>) => ipcRenderer.invoke("workspace:create", data),
  update: (id: number, data: Partial<WorkspaceInput>) =>
    ipcRenderer.invoke("workspace:update", id, data),
  delete: (id: number) => ipcRenderer.invoke("workspace:delete", id),

  // Launch & tools
  launch: (id: number) => ipcRenderer.invoke("workspace:launch", id),
  runTool: (workspaceId: number, toolId: string) =>
    ipcRenderer.invoke("workspace:runTool", workspaceId, toolId),

  // Import / export / archive
  exportWorkspace: (id: number) => ipcRenderer.invoke("workspace:export", id),
  importWorkspace: () => ipcRenderer.invoke("workspace:import"),
  getWorkspaceArchive: (id: number) => ipcRenderer.invoke("workspace:getArchive", id),

  // File / folder pickers
  pickFolder: () => ipcRenderer.invoke("workspace:pickFolder"),
  pickFiles: () => ipcRenderer.invoke("workspace:pickFiles"),
  pickMarkdownFile: () => ipcRenderer.invoke("workspace:pickMarkdownFile"),
  pickProgram: () => ipcRenderer.invoke("tool:pickProgram"),
  pickScript:  () => ipcRenderer.invoke("tool:pickScript"),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  readFileForAi: (filePath: string) => ipcRenderer.invoke("workspace:readFileForAi", filePath),

  // Tool target operations
  validateToolTarget: (type: WorkspaceToolType, target: string) =>
    ipcRenderer.invoke("tool:validateTarget", type, target),
  testToolOpen: (type: WorkspaceToolType, target: string) =>
    ipcRenderer.invoke("tool:testOpen", type, target),
  resolveShortcut: (lnkPath: string) =>
    ipcRenderer.invoke("tool:resolveShortcut", lnkPath),

  // Installed apps search
  searchInstalledApps: (keyword: string) =>
    ipcRenderer.invoke("tool:searchInstalledApps", keyword),
  refreshInstalledAppsCache: () =>
    ipcRenderer.invoke("tool:refreshInstalledAppsCache"),

  // AI settings
  getAiSettings: () => ipcRenderer.invoke("ai:getSettings"),
  saveAiSettings: (settings: AiSettings) => ipcRenderer.invoke("ai:saveSettings", settings),
  sendAiMessage: (messages: ChatMessage[], settings: AiSettings) =>
    ipcRenderer.invoke("ai:sendMessage", messages, settings),
  aiProviders: {
    list: () => ipcRenderer.invoke("aiProvider:list"),
    getActive: () => ipcRenderer.invoke("aiProvider:getActive"),
    setActive: (id: string) => ipcRenderer.invoke("aiProvider:setActive", id),
    create: (input) => ipcRenderer.invoke("aiProvider:create", input),
    update: (id, input) => ipcRenderer.invoke("aiProvider:update", id, input),
    delete: (id: string) => ipcRenderer.invoke("aiProvider:delete", id),
  },

  // Chat export
  exportChatMarkdown: (workspaceName: string, messages: ChatMessage[]) =>
    ipcRenderer.invoke("chat:exportMarkdown", workspaceName, messages),
  exportChatWord: (workspaceName: string, messages: ChatMessage[]) =>
    ipcRenderer.invoke("chat:exportWord", workspaceName, messages),
  exportChatPdf: (workspaceName: string, messages: ChatMessage[]) =>
    ipcRenderer.invoke("chat:exportPdf", workspaceName, messages),

  // Context Builder
  buildWorkspaceContext: (workspaceId: number | null, options?: { vaultItemIds?: string[]; maxTokens?: number }) =>
    ipcRenderer.invoke("context:buildWorkspaceContext", workspaceId, options),

  // Knowledge Vault
  vaultList: () => ipcRenderer.invoke("vault:list"),
  vaultCreate: (item) => ipcRenderer.invoke("vault:create", item),
  vaultUpdate: (id, data) => ipcRenderer.invoke("vault:update", id, data),
  vaultDelete: (id) => ipcRenderer.invoke("vault:delete", id),
  vaultSearch: (options) => ipcRenderer.invoke("vault:search", options),
  vaultAddFile: (filePath) => ipcRenderer.invoke("vault:addFile", filePath),
  vaultAddFolder: (folderPath) => ipcRenderer.invoke("vault:addFolder", folderPath),
  vaultAddUrl: (url, title) => ipcRenderer.invoke("vault:addUrl", url, title),
  vaultReparseFile: (id) => ipcRenderer.invoke("vault:reparseFile", id),
  vaultAddNote: (title, content) => ipcRenderer.invoke("vault:addNote", title, content),
  vaultUpdateNote: (id, title, content) => ipcRenderer.invoke("vault:updateNote", id, title, content),
  vaultListTags: () => ipcRenderer.invoke("vault:listTags"),
  vaultAskAi: (id) => ipcRenderer.invoke("vault:askAi", id),
  vaultAskAiStream: (id: string) => ipcRenderer.invoke("vault:askAiStream", id),
  vaultGetBatch: (ids: string[]) => ipcRenderer.invoke("vault:getBatch", ids),

  // ── AI Window (Session API + Stream) ─────────────────────────────────
  ai: {
    sendMessage: (messages: import("../shared/ai/types").AIMessage[]) => ipcRenderer.invoke("ai:sendChatMessage", messages),
    startStream: (messages: import("../shared/ai/types").AIMessage[]) =>
      ipcRenderer.invoke("ai:startStream", messages),
    stopStream: (streamId: string) =>
      ipcRenderer.invoke("ai:stopStream", streamId),
    onStreamChunk: (callback: (chunk: { streamId: string; content?: string; done: boolean; fullContent?: string; error?: string }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, chunk: any) => callback(chunk);
      ipcRenderer.on("ai:stream-chunk", handler);
      return () => {
        ipcRenderer.removeListener("ai:stream-chunk", handler);
      };
    },
    ask: (userMessage: string, systemPrompt?: string) => ipcRenderer.invoke("ai:ask", userMessage, systemPrompt),
    createSession: (targetType: string, targetId: string, label?: string) => ipcRenderer.invoke("ai:createSession", targetType, targetId, label),
    deleteSession: (sessionId: string) => ipcRenderer.invoke("ai:deleteSession", sessionId),
    listSessions: (targetType?: string) => ipcRenderer.invoke("ai:listSessions", targetType),
    getSession: (sessionId: string) => ipcRenderer.invoke("ai:getSession", sessionId),
    getOrCreateSession: (targetType: string, targetId: string, label?: string) => ipcRenderer.invoke("ai:getOrCreateSession", targetType, targetId, label),
    clearSession: (sessionId: string) => ipcRenderer.invoke("ai:clearSession", sessionId),
    addMessage: (sessionId: string, message: import("../shared/ai/types").AIMessage) => ipcRenderer.invoke("ai:addMessage", sessionId, message),
    getMessages: (sessionId: string, limit?: number) => ipcRenderer.invoke("ai:getMessages", sessionId, limit),
    setMessages: (sessionId: string, messages: import("../shared/ai/types").AIMessage[]) => ipcRenderer.invoke("ai:setMessages", sessionId, messages),
    getProvider: () => ipcRenderer.invoke("ai:getProvider"),
    updateSettings: (apiKey: string, baseUrl?: string, model?: string) => ipcRenderer.invoke("ai:updateSettings", apiKey, baseUrl, model),
    getSettings: () => ipcRenderer.invoke("ai:getSettings"),
  },

  // ── AI Workspace Window ───────────────────────────────────────────────
  aiWorkspace: {
    open: (workspaceId: number, label: string) =>
      ipcRenderer.invoke("ai-workspace:open", workspaceId, label),
    close: (workspaceId: number) =>
      ipcRenderer.invoke("ai-workspace:close", workspaceId),
    isOpen: (workspaceId: number) =>
      ipcRenderer.invoke("ai-workspace:isOpen", workspaceId),
    startStream: (messages: import("../shared/ai/types").AIMessage[], workspaceContext?: string, model?: string) =>
      ipcRenderer.invoke("ai-workspace:startStream", messages, workspaceContext, model),
    stopStream: (streamId: string) =>
      ipcRenderer.invoke("ai-workspace:stopStream", streamId),
    pickFiles: () =>
      ipcRenderer.invoke("ai-workspace:pickFiles"),
    parseAttachment: (filePath: string) =>
      ipcRenderer.invoke("ai-workspace:parseAttachment", filePath),
    buildContext: (workspaceId: number) =>
      ipcRenderer.invoke("ai-workspace:buildContext", workspaceId),
    onStreamChunk: (callback: (chunk: import("../shared/ai/windowTypes").AIWorkspaceStreamChunk) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, chunk: import("../shared/ai/windowTypes").AIWorkspaceStreamChunk) =>
        callback(chunk);
      ipcRenderer.on("ai-workspace:stream-chunk", handler);
      return () => {
        ipcRenderer.removeListener("ai-workspace:stream-chunk", handler);
      };
    },
  },

  // ── AI Conversation API (Phase 2-D-1) ──────────────────────────────────
  aiConversation: {
    list: (workspaceId: number | null) =>
      ipcRenderer.invoke("conversation:list", workspaceId),
    get: (id: string) =>
      ipcRenderer.invoke("conversation:get", id),
    create: (workspaceId: number | null, title?: string, model?: string) =>
      ipcRenderer.invoke("conversation:create", workspaceId, title, model),
    updateTitle: (id: string, title: string) =>
      ipcRenderer.invoke("conversation:updateTitle", id, title),
    updateModel: (id: string, model: string) =>
      ipcRenderer.invoke("conversation:updateModel", id, model),
    pin: (id: string) =>
      ipcRenderer.invoke("conversation:pin", id),
    unpin: (id: string) =>
      ipcRenderer.invoke("conversation:unpin", id),
    delete: (id: string) =>
      ipcRenderer.invoke("conversation:delete", id),
    listMessages: (conversationId: string) =>
      ipcRenderer.invoke("conversation:listMessages", conversationId),
    addMessage: (conversationId: string, role: "user" | "assistant" | "system", content: string, usage?: { promptTokens?: number | null; completionTokens?: number | null; totalTokens?: number | null; estimatedCostUsd?: number | null }) =>
      ipcRenderer.invoke("conversation:addMessage", conversationId, role, content, usage),
    deleteMessage: (messageId: string) =>
      ipcRenderer.invoke("conversation:deleteMessage", messageId),
    deleteMessages: (conversationId: string) =>
      ipcRenderer.invoke("conversation:deleteMessages", conversationId),
    getLastActive: (workspaceId: number | null) =>
      ipcRenderer.invoke("conversation:getLastActive", workspaceId),
    touch: (id: string) =>
      ipcRenderer.invoke("conversation:touch", id),
    getUsageSummary: (conversationId: string) =>
      ipcRenderer.invoke("conversation:getUsageSummary", conversationId),
    /** Phase 2-D-4: Export conversation to a local file. */
    export: (conversationId: string, format: "md" | "txt" | "json") =>
      ipcRenderer.invoke("conversation:export", conversationId, format),
    /** Phase AI-Chat-Enhanced Sprint 2: Search conversations */
    search: (workspaceId: number | null, query: string) =>
      ipcRenderer.invoke("conversation:search", workspaceId, query),
    /** Phase AI-Chat-Enhanced Sprint 3: Message bookmark / pin */
    bookmarkMessage: (messageId: string) =>
      ipcRenderer.invoke("conversation:bookmarkMessage", messageId),
    unbookmarkMessage: (messageId: string) =>
      ipcRenderer.invoke("conversation:unbookmarkMessage", messageId),
    pinMessage: (messageId: string) =>
      ipcRenderer.invoke("conversation:pinMessage", messageId),
    unpinMessage: (messageId: string) =>
      ipcRenderer.invoke("conversation:unpinMessage", messageId),
    getBookmarkedMessages: (conversationId: string) =>
      ipcRenderer.invoke("conversation:getBookmarkedMessages", conversationId),
    getPinnedMessages: (conversationId: string) =>
      ipcRenderer.invoke("conversation:getPinnedMessages", conversationId),
  },
  // ── Onboarding (Phase 2-D-5) ─────────────────────────────────────────
  onboarding: {
    isFirstRun: () => ipcRenderer.invoke("onboarding:isFirstRun"),
    complete: () => ipcRenderer.invoke("onboarding:complete"),
  },

  // ── Backup & Restore (Phase 2-D-6) ───────────────────────────────────
  backup: {
    export: (options?: import("../shared/backupTypes").SelectiveExportOptions) =>
      ipcRenderer.invoke("backup:export", options),
    previewImport: () => ipcRenderer.invoke("backup:previewImport"),
    import: (modeOrOptions?: import("../shared/backupTypes").ImportMode | import("../shared/backupTypes").ImportOptions) =>
      ipcRenderer.invoke("backup:import", modeOrOptions),
  },

  // ── Update Notification (Phase 3-B) ──────────────────────────────────
  updates: {
    checkForUpdates: () => ipcRenderer.invoke("update:check"),
    openDownloadPage: (url: string) => ipcRenderer.invoke("update:openDownloadPage", url),
  },

  // ── Crash Logs (Phase 3-C) ───────────────────────────────────────────
  crashLogs: {
    getLogs: () => ipcRenderer.invoke("crashLog:getLogs"),
    clearLogs: () => ipcRenderer.invoke("crashLog:clearLogs"),
    getLogCount: () => ipcRenderer.invoke("crashLog:getLogCount"),
    getFilePath: () => ipcRenderer.invoke("crashLog:getFilePath"),
  },

  // ── Settings (Phase Skill-1.7) ────────────────────────────────────────────
  settings: {
    getAll: () => ipcRenderer.invoke("settings:getAll"),
    setLoginItem: (enabled: boolean) => ipcRenderer.invoke("settings:setLoginItem", enabled),
    setMinimizeToTray: (enabled: boolean) => ipcRenderer.invoke("settings:setMinimizeToTray", enabled),
    setFontSize: (size: "small" | "medium" | "large") => ipcRenderer.invoke("settings:setFontSize", size),
    setLanguage: (language: string) => ipcRenderer.invoke("settings:setLanguage", language),
  },

  // ── Phase Runtime-Environment-Precheck-v0: Read-only environment precheck ──
  requestRuntimeEnvironmentPrecheck: (request: import("../shared/runtimeEnvironmentPrecheck").RuntimeEnvironmentPrecheckRequest) =>
    ipcRenderer.invoke("skill:precheckEnvironment", request),

  // ── Phase Skill-Script-Output-v0: File operations ──────────────────────
  openPath: (filePath: string) => ipcRenderer.invoke("shell:openPath", filePath),
  showItemInFolder: (filePath: string) => ipcRenderer.invoke("shell:showItemInFolder", filePath),

  // ── Runtime IPC v0 — Controlled Runtime API ────────────────────────────
  /**
   * Controlled Runtime API.
   * This is the only supported execution path for Runtime v0.
   * It accepts runtimePattern declarations only and never executable scripts.
   */
  executeControlledRuntime: (input: {
    runtimePattern?: string;
    permissions?: string[];
    input?: unknown;
  }) =>
    ipcRenderer.invoke("runtime:executeControlledRuntime", input),
};

contextBridge.exposeInMainWorld("workspace", workspaceApi);