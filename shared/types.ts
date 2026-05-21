// ── Tool types ────────────────────────────────────────────────────────────────

export type WorkspaceToolType =
  | "app"      // open an application executable
  | "file"     // open a file with the default program
  | "folder"   // open a folder in the file manager
  | "url"      // open a URL in the default browser
  | "script"   // run a script file (.bat, .sh, etc.)
  | "command"; // run a raw shell command (advanced)

export interface WorkspaceTool {
  id: string;
  name: string;
  type: WorkspaceToolType;
  /** path (app/file/folder/script) | URL (url) | shell command string (command) */
  target: string;
  args?: string[];
  createdAt: string;
}

// ── Workspace data model ──────────────────────────────────────────────────────

export interface WorkspaceInput {
  name: string;
  description: string;
  /** Root folder of the project. Used for launching, tool cwd, and AI context. */
  projectFolder: string;
  openProjectFolderOnLaunch: boolean;
  commands: string[];
  urls: string[];
  files: string[];
  aiContext: string;
  tools: WorkspaceTool[];
}

export interface Workspace extends WorkspaceInput {
  id: number;
  createdAt: string;
  updatedAt: string;
}

// ── Knowledge Vault types ─────────────────────────────────────────────────────

export type VaultItemType = "file" | "url" | "note";

export interface VaultItem {
  id: string;
  title: string;
  type: VaultItemType;
  /** File path, URL, or note content depending on type */
  pathOrUrl: string;
  tags: string[];
  /** Extracted text content for full-text search */
  extractedText: string;
  /** For type="file": original file path; for type="url": bookmark URL; for type="note": the note body */
  sourcePath?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultSearchResult {
  item: VaultItem;
  /** A snippet of the matching content */
  snippet: string;
  /** Relevance score (higher = more relevant) */
  score: number;
}

export interface VaultSearchOptions {
  query: string;
  tags?: string[];
  type?: VaultItemType;
  limit?: number;
}

// ── Result types ──────────────────────────────────────────────────────────────

export interface LaunchResult {
  success: boolean;
  errors: string[];
}

export interface ExportResult {
  canceled: boolean;
  filePath?: string;
}

export interface ToolRunResult {
  success: boolean;
  output: string;
}

// ── AI / chat types ───────────────────────────────────────────────────────────

export interface AiSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export type AiProviderKind =
  | "deepseek"
  | "openai"
  | "anthropic"
  | "gemini"
  | "openrouter"
  | "ollama"
  | "azure"
  | "custom";

export interface AiProviderRecord {
  id: string;
  name: string;
  provider: AiProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  isActive: boolean;
  isBuiltIn: boolean;
  createdAt: string;
  /** @internal Encrypted API key stored in DB. Empty when exposed to renderer. */
  encryptedApiKey: string;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface WorkspaceArchive {
  workspace: Workspace;
  chatHistory: ChatMessage[];
  exportedAt: string;
}

export interface FileReadResult {
  name: string;
  path: string;
  type: "text" | "data" | "unsupported";
  content: string;
}

// ── Context builder types ─────────────────────────────────────────────────────

export interface BuildContextOptions {
  /** Maximum estimated token count. Default 4000. Use 0 for no limit. */
  maxTokens?: number;
  /** Include Knowledge Vault documents (requires vaultItems to be passed). */
  includeVaultDocuments?: boolean;
  /** Pre-fetched VaultItem[] to inject. When omitted, vault section is skipped. */
  vaultItems?: VaultItem[];
}

export interface BuiltContext {
  /** The assembled system prompt text */
  prompt: string;
  /** Estimated token count (rough: chars / 4) */
  estimatedTokens: number;
  /** Per-section breakdown for debugging */
  sections: { name: string; chars: number }[];
}

// ── Tool target validation ────────────────────────────────────────────────────

export interface ToolTargetValidationResult {
  /** Whether the tool can be added (false = hard error, blocks add button). */
  canAdd: boolean;
  /** Hard error message in Chinese — shown in red. */
  errorMessage?: string;
  /** Soft warning in Chinese — canAdd is still true, shown in yellow. */
  warningMessage?: string;
  /** For .lnk shortcuts: the resolved executable path. */
  resolvedPath?: string;
  /** Suggested display name to auto-fill into the name field. */
  suggestedName?: string;
  /** Human-readable detection line, e.g. "快捷方式有效，目标为 chrome.exe". */
  detectionInfo?: string;
}

export interface ShortcutResolveResult {
  success: boolean;
  targetPath?: string;
  appName?: string;
  errorMessage?: string;
}

export interface ToolTestResult {
  success: boolean;
  message: string;
}

// ── Installed App types ──────────────────────────────────────────────────────

export interface InstalledApp {
  /** Display name – extracted from shortcut name or file stem. */
  name: string;
  /** Full absolute path to the executable (resolved for .lnk). */
  path: string;
  /** Original source path (the .lnk or .exe location). */
  sourcePath: string;
  /** Whether this entry came from a .lnk shortcut. */
  isShortcut: boolean;
}

// ── Token Usage Types (Phase 2-D-2) ──────────────────────────────────────────

/**
 * Token usage for a single assistant message.
 * Null values indicate the data was unavailable.
 */
export interface TokenUsage {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  estimatedCostUsd: number | null;
}

/**
 * Aggregate usage summary for an entire conversation.
 * All values default to 0 (nulls treated as 0 during aggregation).
 */
export interface ConversationUsageSummary {
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalCostUsd: number;
}

// ── Conversation Persistence Types (Phase 2-D-1, extended Phase 2-D-2) ────────

export interface AIConversation {
  id: string;
  workspaceId: number | null;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
  isPinned?: boolean;
  // Phase 2-D-2: Aggregate usage
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalCostUsd: number;
}

export interface AIConversationMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  // Phase 2-D-2: Per-message usage (assistant messages only)
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
  estimatedCostUsd?: number | null;
}

export interface AIConversationRepository {
  open(): Promise<void>;
  close(): Promise<void>;

  // Conversation CRUD
  listConversations(workspaceId: number | null): Promise<AIConversation[]>;
  getConversation(id: string): Promise<AIConversation | null>;
  createConversation(workspaceId: number | null, title?: string, model?: string): Promise<AIConversation>;
  updateConversationTitle(id: string, title: string): Promise<AIConversation>;
  /** Phase 2-D-3: Update conversation model. */
  updateConversationModel(id: string, model: string): Promise<AIConversation>;
  pinConversation(id: string): Promise<AIConversation>;
  unpinConversation(id: string): Promise<AIConversation>;
  deleteConversation(id: string): Promise<void>;

  // Message CRUD
  listMessages(conversationId: string): Promise<AIConversationMessage[]>;
  addMessage(conversationId: string, role: "user" | "assistant" | "system", content: string, usage?: { promptTokens?: number | null; completionTokens?: number | null; totalTokens?: number | null; estimatedCostUsd?: number | null }): Promise<AIConversationMessage>;
  deleteMessage(messageId: string): Promise<void>;
  deleteMessages(conversationId: string): Promise<void>;

  // Usage (Phase 2-D-2)
  recalculateConversationUsage(conversationId: string): Promise<void>;
  getConversationUsage(conversationId: string): Promise<ConversationUsageSummary>;

  // Last active
  getLastActiveConversation(workspaceId: number | null): Promise<AIConversation | null>;
  touchConversation(id: string): Promise<void>;
}

// ── Update types (Phase 3-B) ─────────────────────────────────────────────────

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  releaseNotes: string;
}

export interface UpdateApi {
  checkForUpdates(): Promise<UpdateInfo | null>;
  openDownloadPage(url: string): Promise<void>;
}

// ── Crash Log types (Phase 3-C) ──────────────────────────────────────────────

export interface CrashLogEntry {
  id: string;
  level: "error" | "warn" | "info";
  message: string;
  stack?: string;
  context?: string;
  timestamp: string;
  appVersion?: string;
}

export interface CrashLogApi {
  getLogs(): Promise<CrashLogEntry[]>;
  clearLogs(): Promise<void>;
  getLogCount(): Promise<number>;
  getFilePath(): Promise<string>;
}

// ── Skill Hub API (Phase Skill-0 → Skill-2) ─────────────────────────────────

export interface SkillApi {
  list(): Promise<import("./skills/types").SkillDefinition[]>;
  get(id: string): Promise<import("./skills/types").SkillDefinition | null>;
  getEntryPath(id: string): Promise<string | null>;
  export(skillId: string): Promise<string | null>;
  rename(id: string, name: string): Promise<import("./skills/types").SkillDefinition | null>;
  /** Phase Skill-Hub-v1: Execute a built-in skill by id with form values. Phase Vault-Skill: accepts optional vaultNoteIds. */
  execute(skillId: string, formValues: Record<string, string>, vaultNoteIds?: string[]): Promise<import("./skills/types").SkillExecuteResult>;
  /** Phase Skill-Hub-v1: Get a single Hub Skill definition by id. */
  getHubDefinition(skillId: string): Promise<import("./skills/types").HubSkillDefinition | null>;
  /** Phase Skill-Hub-v1: List all Hub Skill definitions. */
  listHubSkills(): Promise<import("./skills/types").HubSkillDefinition[]>;
}

export interface SkillCategoryApi {
  list(): Promise<import("./skills/types").SkillCategory[]>;
  create(name: string): Promise<import("./skills/types").SkillCategory>;
  rename(id: string, name: string): Promise<import("./skills/types").SkillCategory | null>;
  delete(id: string): Promise<boolean>;
}

// ── Skill Project API (Phase Skill-2: Multi-tab persistence) ────────────────

export interface SkillProjectApi {
  list(skillId?: string): Promise<import("./skills/types").SkillProjectRecord[]>;
  /** Export skill project to a file. */
  export(projectId: string, format: string): Promise<{ success: boolean; filePath?: string } | null>;
  exportPrompt(defaultName: string, content: string): Promise<{ success: boolean; filePath?: string } | null>;
  get(id: string): Promise<import("./skills/types").SkillProjectRecord | null>;
  create(params: { skillId: string; tabLabel: string; modeId: string; formData?: string }): Promise<import("./skills/types").SkillProjectRecord>;
  update(id: string, data: { tabLabel?: string; modeId?: string; formData?: string }): Promise<import("./skills/types").SkillProjectRecord | null>;
  delete(id: string): Promise<boolean>;
  /** Update just the form data for a skill project (shortcut). */
  updateFormData(id: string, formData: string): Promise<import("./skills/types").SkillProjectRecord | null>;
  /** Rename a skill project tab label (shortcut). */
  rename(id: string, tabLabel: string): Promise<import("./skills/types").SkillProjectRecord | null>;
  /** Phase Skill-1.5: Save AI analysis result. */
  saveAiAnalysis(id: string, analysis: string): Promise<import("./skills/types").SkillProjectRecord | null>;
  /** Phase Skill-1.5: Update last used timestamp. */
  updateLastUsed(id: string): Promise<import("./skills/types").SkillProjectRecord | null>;
  /** Phase Skill-1.5: Mark project as completed. */
  markCompleted(id: string): Promise<import("./skills/types").SkillProjectRecord | null>;
}

// ── IPC API surface ───────────────────────────────────────────────────────────

export interface AIWindowApi {
  sendMessage(messages: import("./ai/types").AIMessage[]): Promise<string>;
  startStream(messages: import("./ai/types").AIMessage[]): Promise<{ streamId: string }>;
  stopStream(streamId: string): Promise<{ stopped: boolean; reason?: string }>;
  onStreamChunk(callback: (chunk: { streamId: string; content?: string; done: boolean; fullContent?: string; error?: string }) => void): () => void;
  ask(userMessage: string, systemPrompt?: string): Promise<string>;
  createSession(targetType: "workspace" | "vaultItem", targetId: string, label?: string): Promise<import("./ai/windowTypes").AISessionData>;
  deleteSession(sessionId: string): Promise<boolean>;
  listSessions(targetType?: "workspace" | "vaultItem"): Promise<import("./ai/windowTypes").AISessionData[]>;
  getSession(sessionId: string): Promise<import("./ai/windowTypes").AISessionData | null>;
  getOrCreateSession(targetType: "workspace" | "vaultItem", targetId: string, label?: string): Promise<import("./ai/windowTypes").AISessionData>;
  clearSession(sessionId: string): Promise<void>;
  addMessage(sessionId: string, message: import("./ai/types").AIMessage): Promise<import("./ai/windowTypes").AISessionData>;
  getMessages(sessionId: string, limit?: number): Promise<import("./ai/types").AIMessage[]>;
  setMessages(sessionId: string, messages: import("./ai/types").AIMessage[]): Promise<import("./ai/windowTypes").AISessionData>;
  getProvider(): Promise<string>;
  updateSettings(apiKey: string, baseUrl?: string, model?: string): Promise<void>;
  getSettings(): Promise<{ apiKey: string; baseUrl: string; model: string }>;
}

// ── AI Workspace Window API ──────────────────────────────────────────────────

export interface AiWorkspaceApi {
  open(workspaceId: number, label: string): Promise<void>;
  close(workspaceId: number): Promise<void>;
  isOpen(workspaceId: number): Promise<boolean>;
  startStream(messages: import("./ai/types").AIMessage[], workspaceContext?: string, model?: string): Promise<{ streamId: string }>;
  stopStream(streamId: string): Promise<{ stopped: boolean; reason?: string }>;
  pickFiles(): Promise<string[]>;
  parseAttachment(filePath: string): Promise<FileReadResult>;
  buildContext(workspaceId: number): Promise<{ workspaceId: number }>;
  onStreamChunk(callback: (chunk: import("./ai/windowTypes").AIWorkspaceStreamChunk) => void): () => void;
}

// ── AI Conversation API (Phase 2-D-1) ────────────────────────────────────────

export interface AiConversationApi {
  list(workspaceId: number | null): Promise<AIConversation[]>;
  get(id: string): Promise<AIConversation | null>;
  create(workspaceId: number | null, title?: string, model?: string): Promise<AIConversation>;
  updateTitle(id: string, title: string): Promise<AIConversation>;
  /** Phase 2-D-3: Update conversation model. */
  updateModel(id: string, model: string): Promise<AIConversation>;
  pin(id: string): Promise<AIConversation>;
  unpin(id: string): Promise<AIConversation>;
  delete(id: string): Promise<void>;
  listMessages(conversationId: string): Promise<AIConversationMessage[]>;
  addMessage(conversationId: string, role: "user" | "assistant" | "system", content: string, usage?: { promptTokens?: number | null; completionTokens?: number | null; totalTokens?: number | null; estimatedCostUsd?: number | null }): Promise<AIConversationMessage>;
  deleteMessage(messageId: string): Promise<void>;
  deleteMessages(conversationId: string): Promise<void>;
  getLastActive(workspaceId: number | null): Promise<AIConversation | null>;
  touch(id: string): Promise<void>;
  /** Phase 2-D-2: Get aggregate usage summary for a conversation. */
  getUsageSummary(conversationId: string): Promise<ConversationUsageSummary>;
  /** Phase 2-D-4: Export conversation to a local file. */
  export(conversationId: string, format: "md" | "txt" | "json"): Promise<{ success: boolean; filePath?: string; error?: string }>;
}

export interface AiProviderApi {
  list(): Promise<AiProviderRecord[]>;
  getActive(): Promise<AiProviderRecord | null>;
  setActive(id: string): Promise<AiProviderRecord | null>;
  create(input: Omit<AiProviderRecord, "id" | "isActive" | "isBuiltIn" | "createdAt" | "encryptedApiKey">): Promise<AiProviderRecord>;
  update(id: string, input: Partial<Omit<AiProviderRecord, "id" | "isActive" | "isBuiltIn" | "createdAt" | "encryptedApiKey">>): Promise<AiProviderRecord | null>;
  delete(id: string): Promise<boolean>;
}

export interface OnboardingApi {
  isFirstRun(): Promise<boolean>;
  complete(): Promise<void>;
}

export interface BackupApi {
  export(options?: import("./backupTypes").SelectiveExportOptions): Promise<import("./backupTypes").BackupResult>;
  previewImport(): Promise<import("./backupTypes").ImportPreview | null>;
  import(mode?: import("./backupTypes").ImportMode): Promise<import("./backupTypes").BackupResult>;
}

export interface SettingsApi {
  getAll(): Promise<{
    autoLaunch: boolean;
    minimizeToTray: boolean;
    language: string;
    theme: "system" | "light" | "dark";
    fontSize: "small" | "medium" | "large";
  }>;
  setLoginItem(enabled: boolean): Promise<{ success: boolean; error?: string }>;
  setMinimizeToTray(enabled: boolean): Promise<{ success: boolean }>;
  setFontSize(size: "small" | "medium" | "large"): Promise<{ success: boolean }>;
  setLanguage(language: string): Promise<{ success: boolean }>;
}

export interface WorkspaceApi {
  settings: SettingsApi;
  backup: BackupApi;
  skills: SkillApi;
  skillCategories: SkillCategoryApi;
  skillProjects: SkillProjectApi;
  aiProviders: AiProviderApi;
  ai: AIWindowApi;
  aiWorkspace: AiWorkspaceApi;
  aiConversation: AiConversationApi;
  onboarding: OnboardingApi;
  updates: UpdateApi;
  crashLogs: CrashLogApi;
  // Workspace CRUD
  list(): Promise<Workspace[]>;
  get(id: number): Promise<Workspace | null>;
  create(data: Partial<WorkspaceInput>): Promise<Workspace>;
  update(id: number, data: Partial<WorkspaceInput>): Promise<Workspace>;
  delete(id: number): Promise<void>;

  // Launch & tools
  launch(id: number): Promise<LaunchResult>;
  /** Execute a tool by its stable id (not display name). */
  runTool(workspaceId: number, toolId: string): Promise<ToolRunResult>;

  // Import / export / archive
  exportWorkspace(id: number): Promise<ExportResult>;
  importWorkspace(): Promise<Workspace | null>;
  getWorkspaceArchive(id: number): Promise<WorkspaceArchive>;

  // File / folder pickers
  pickFolder(): Promise<string | null>;
  pickFiles(): Promise<string[]>;
  /** Open dialog filtered for programs (.exe, .lnk, .bat, .cmd). */
  pickProgram(): Promise<string | null>;
  /** Open dialog filtered for script files (.bat, .cmd, .ps1, .py, .js, etc.). */
  pickScript(): Promise<string | null>;
  getPathForFile(file: File): string;
  readFileForAi(filePath: string): Promise<FileReadResult>;

  // Tool target operations
  /** Validate a tool target path or URL before adding. Returns Chinese error/warning messages. */
  validateToolTarget(type: WorkspaceToolType, target: string): Promise<ToolTargetValidationResult>;
  /** Try to open or run the target. For scripts, the caller must ask for confirmation first. */
  testToolOpen(type: WorkspaceToolType, target: string): Promise<ToolTestResult>;
  /** Resolve a Windows .lnk shortcut to its target executable. */
  resolveShortcut(lnkPath: string): Promise<ShortcutResolveResult>;

  // Installed apps search
  /** Search installed applications by keyword. Returns all if keyword is empty. */
  searchInstalledApps(keyword: string): Promise<InstalledApp[]>;
  /** Force‑rebuild the installed apps cache by re‑scanning all locations. */
  refreshInstalledAppsCache(): Promise<InstalledApp[]>;

  // AI settings
  getAiSettings(): Promise<AiSettings>;
  saveAiSettings(settings: AiSettings): Promise<void>;
  sendAiMessage(messages: ChatMessage[], settings: AiSettings): Promise<string>;

  // Chat history
  getChatHistory(workspaceId: number): Promise<ChatMessage[]>;
  saveChatHistory(workspaceId: number, messages: ChatMessage[]): Promise<void>;

  // Chat export
  exportChatMarkdown(workspaceName: string, messages: ChatMessage[]): Promise<ExportResult>;
  exportChatWord(workspaceName: string, messages: ChatMessage[]): Promise<ExportResult>;
  exportChatPdf(workspaceName: string, messages: ChatMessage[]): Promise<ExportResult>;
  /** New unified export: markdown | txt | json */
  exportConversation?(workspaceName: string, messages: ChatMessage[], format: "markdown" | "txt" | "json"): Promise<ExportResult>;

  // Context Builder
  buildWorkspaceContext(workspaceId: number, options?: BuildContextOptions): Promise<BuiltContext>;

  // Knowledge Vault
  vaultList(): Promise<VaultItem[]>;
  vaultCreate(item: Omit<VaultItem, "id" | "createdAt" | "updatedAt">): Promise<VaultItem>;
  vaultUpdate(id: string, data: Partial<Omit<VaultItem, "id" | "createdAt" | "updatedAt">>): Promise<VaultItem>;
  vaultDelete(id: string): Promise<void>;
  vaultSearch(options: VaultSearchOptions): Promise<VaultSearchResult[]>;
  vaultAddFile(filePath: string): Promise<VaultItem>;
  vaultAddFolder(folderPath: string): Promise<VaultItem[]>;
  vaultAddUrl(url: string, title?: string): Promise<VaultItem>;
  vaultReparseFile(id: string): Promise<VaultItem>;
  vaultAddNote(title: string, content: string): Promise<VaultItem>;
  vaultUpdateNote(id: string, title: string, content: string): Promise<VaultItem>;
  vaultListTags(): Promise<string[]>;
  vaultAskAi(itemId: string): Promise<string>;
  vaultAskAiStream(itemId: string): Promise<{ streamId: string }>;
  /** Phase Vault-Skill: Batch-fetch vault items by IDs */
  vaultGetBatch(ids: string[]): Promise<VaultItem[]>;
}