import type {
  WorkspaceToolType,
  WorkspaceTool,
  WorkspaceInput,
  Workspace,
  VaultItemType,
  VaultItem,
  AiProviderKind,
  AiProviderRecord,
  AIConversation,
  AIConversationMessage,
} from './coreTypes';
import type { FileReadResult } from './fileTypes';
import type { ScriptErrorClassification } from './scriptErrorClassifier';

// Re-export for backward compatibility (all existing importers from shared/types)
export type {
  WorkspaceToolType,
  WorkspaceTool,
  WorkspaceInput,
  Workspace,
  VaultItemType,
  VaultItem,
  AiProviderKind,
  AiProviderRecord,
  AIConversation,
  AIConversationMessage,
  FileReadResult,
};

export type { ScriptErrorClassification };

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

// 鈹€鈹€ Result types 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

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

/**
 * Runtime script execution result.
 *
 * Extended with optional errorClassification for structured error diagnosis.
 * errorClassification is only present when success === false.
 */
export interface ScriptResult {
  success: boolean;
  output: string;
  error?: string;
  /**
   * Structured error classification.
   * Only present on failed executions. Derived from stderr / error.message / stdout.
   * Added by skillExecutionHandlers.ts via classifyScriptError().
   */
  errorClassification?: ScriptErrorClassification;
}

// 鈹€鈹€ AI / chat types 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface AiSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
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

// 鈹€鈹€ Context builder types 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface BuildContextOptions {
  /** Maximum estimated token count. Default 4000. Use 0 for no limit. */
  maxTokens?: number;
  /** IDs of Knowledge Vault items to inject. Main process fetches items by these IDs. */
  vaultItemIds?: string[];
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

// 鈹€鈹€ Tool target validation 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface ToolTargetValidationResult {
  /** Whether the tool can be added (false = hard error, blocks add button). */
  canAdd: boolean;
  /** Hard error message in Chinese 鈥?shown in red. */
  errorMessage?: string;
  /** Soft warning in Chinese 鈥?canAdd is still true, shown in yellow. */
  warningMessage?: string;
  /** For .lnk shortcuts: the resolved executable path. */
  resolvedPath?: string;
  /** Suggested display name to auto-fill into the name field. */
  suggestedName?: string;
  /** Human-readable detection line, e.g. "蹇嵎鏂瑰紡鏈夋晥锛岀洰鏍囦负 chrome.exe". */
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

// 鈹€鈹€ Installed App types 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface InstalledApp {
  /** Display name 鈥?extracted from shortcut name or file stem. */
  name: string;
  /** Full absolute path to the executable (resolved for .lnk). */
  path: string;
  /** Original source path (the .lnk or .exe location). */
  sourcePath: string;
  /** Whether this entry came from a .lnk shortcut. */
  isShortcut: boolean;
}

// 鈹€鈹€ Token Usage Types (Phase 2-D-2) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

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

// 鈹€鈹€ Conversation Search Types (Phase AI-Chat-Enhanced Sprint 2) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface ConversationSearchResult {
  conversationId: string;
  title: string;
  workspaceId: number | null;
  isPinned: boolean;
  lastOpenedAt: string;
  snippet: string;
  matchCount: number;
}

// 鈹€鈹€ Conversation Persistence Types (Phase 2-D-1, extended Phase 2-D-2) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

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

// 鈹€鈹€ Update types (Phase 3-B) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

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

// 鈹€鈹€ Crash Log types (Phase 3-C) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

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

// 鈹€鈹€ Script Preflight Check types (Phase Skill-Script-Preflight-v0) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export type ScriptLanguage = "python" | "powershell" | "bat";

export interface ScriptPreflightResult {
  /** Whether the required runtime is available. */
  available: boolean;
  /** The command that would be used (e.g. "python" or "py"). */
  command?: string;
  /** Version string if detected. */
  version?: string;
  /** Error message if check failed. */
  error?: string;
}

// 鈹€鈹€ Python Dependency Check types (Phase Python-Dep-Check-v0) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface PythonDepCheckResult {
  /** Whether all detected third-party packages are installed. */
  allInstalled: boolean;
  /** List of missing third-party packages (empty if all installed). */
  missing: string[];
  /** Full list of detected third-party packages. */
  detected: string[];
  /** Error message if the check itself failed. */
  error?: string;
}

// 鈹€鈹€ Python Dependency Install types (Phase Python-Dep-Install-v0) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface PythonDepInstallResult {
  success: boolean;
  output: string;
  error?: string;
}

// 鈹€鈹€ Script Dry-Run Validation v1 (Phase Script-Dry-Run-v1) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

/**
 * Result of a dry-run validation for a Python script.
 *
 * - success: true if no missing paths and no hard errors.
 * - missingPaths: list of extracted absolute Windows paths that do not exist on disk.
 * - writeRisks: list of detected write/modify/delete operations found in the script code.
 * - error: a general error message if validation itself failed.
 *
 * Validation may pass (success = true) even with writeRisks present.
 * Execution should be allowed when success = true, but the warning should remain visible.
 */
export interface ScriptDryRunResult {
  /** Whether the dry-run validation passed (no missing paths, no fatal errors). */
  success: boolean;
  /** List of extracted absolute Windows paths that do not exist on disk. */
  missingPaths: string[];
  /** Detected write/modify/delete operations found in the script code. */
  writeRisks: string[];
  /** Error message if validation itself failed. */
  error?: string;
}

// 鈹€鈹€ Skill Hub API (Phase Skill-0 鈫?Skill-2) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

export interface SkillApi {
  list(): Promise<import("./skills/types").SkillDefinition[]>;
  get(id: string): Promise<import("./skills/types").SkillDefinition | null>;
  export(skillId: string): Promise<string | null>;
  rename(id: string, name: string): Promise<import("./skills/types").SkillDefinition | null>;
  delete(id: string): Promise<boolean>;
  /** Phase Skill-Hub-v1: Execute a built-in skill by id with form values. Phase Vault-Skill: accepts optional vaultNoteIds. */
  execute(skillId: string, formValues: Record<string, string>, vaultNoteIds?: string[]): Promise<import("./skills/types").SkillExecuteResult>;
  /**
   * @deprecated Runtime Authority Lockdown v0.
   * Legacy script execution is disabled in main process.
   * Do not use for new Runtime work.
   */
  executeScript(code: string, language: ScriptLanguage): Promise<ScriptResult>;
  /** Phase Skill-Script-Preflight-v0: Check whether the required runtime exists before executing a script. */
  checkRuntime(language: ScriptLanguage): Promise<ScriptPreflightResult>;
  /** Phase Python-Dep-Check-v0: Check Python third-party dependencies before execution. */
  checkPythonDeps(code: string): Promise<PythonDepCheckResult>;
  /**
   * @deprecated Runtime Authority Lockdown v0.
   * Dependency installation is disabled until controlled permission flow exists.
   */
  installPythonDependencies(packages: string[]): Promise<PythonDepInstallResult>;
  /** Phase Script-Dry-Run-v1: Dry-run validation (path check + write-risk warning) for Python scripts. */
  checkScriptDryRun(code: string): Promise<ScriptDryRunResult>;
  /** Phase Controlled-Runtime-Execution-v0: Submit a controlled Runtime execution request. Main validates and returns a controlled result. No real file operations in v0. */
  requestControlledRuntimeExecution(request: import("./controlledRuntimeExecution").ControlledRuntimeExecutionRequest): Promise<import("./controlledRuntimeExecution").ControlledRuntimeExecutionResult>;
  /** Markdown to Word v0: Convert a .md file to .docx using Node.js docx package (read_only + new_output, no shell, no overwrite). */
  executeMarkdownToWord(request: import("./markdownToWordTypes").MarkdownToWordRequest): Promise<import("./markdownToWordTypes").MarkdownToWordResult>;
  /** Phase Skill-Hub-v1: Get a single Hub Skill definition by id. */
  getHubDefinition(skillId: string): Promise<import("./skills/types").HubSkillDefinition | null>;
  /** Phase Skill-Hub-v1: List all Hub Skill definitions. */
  listHubSkills(): Promise<import("./skills/types").HubSkillDefinition[]>;
  /** Set the category of a custom skill. Built-in skills are rejected. */
  setCategory(id: string, category: string): Promise<import("./skills/types").SkillDefinition | null>;
  /** Hide a built-in/official skill from the visible list. Returns false if the skill is not built-in. */
  hide(id: string): Promise<boolean>;
  /** List IDs of hidden official skills for frontend filtering. */
  listHiddenIds(): Promise<string[]>;
  /** Phase Skill-Package-Import-v0: Open native file picker for .json/.woden files and read contents. Returns raw text. */
  pickPackageFile(): Promise<{ canceled: true } | { canceled: false; filePath: string; content: string; fileName: string }>;
  /** Phase Skill-Package-Import-v0-fix: Read a package file by absolute path (drag and drop). Returns utf-8 text content via main process fs. */
  readPackageFile(filePath: string): Promise<string>;
  /** Phase Skill-Package-Import-v0-fix: Read a package file by absolute path (drag-and-drop). Returns utf-8 text content via main process fs. */
  /** Phase Skill-Package-Import-v0: Validate a Skill package JSON without saving (for preview). Returns validation result + dbStatus for duplicate check. */
  /** Phase Skill-Package-Import-v0: Validate and import a Skill package (JSON). No execution, no auto-install. */
  importPackage(pkgJson: unknown): Promise<import("./skillPackageValidator").SkillPackageValidationResult & { dbResult?: "saved" | "duplicate" | "error"; dbError?: string }>;
  /** Environment Check v0: Check installed development tools (python, node, git, ffmpeg) via main process. */
  environmentCheck(): Promise<import("./skills/types").EnvironmentCheckResult>;
  /** Tool download: Open a download page in the user's default browser. */
  openDownloadPage(url: string): Promise<void>;
  /** Tool download: Download installer to Downloads/Woden. Returns { success, filePath, error }. */
  downloadTool(toolName: string, downloadUrl: string): Promise<{ success: boolean; filePath?: string; fileName?: string; error?: string }>;
  /** Listen for download events (progress, complete, error) from main process. Returns cleanup function. */
  onDownloadEvent(callback: (event: { toolName: string; type: string; progress?: { percent: number; bytes: number; total: number }; filePath?: string; fileName?: string; error?: string }) => void): () => void;
  /** Get the Woden download directory path. */
  getDownloadDir(): Promise<string>;
  /** Phase Required-Tools Detection: Check whether specific required tools are available on this machine. Read-only. */
  checkRequiredTools(requiredTools: string[]): Promise<import("./skills/types").RequiredToolsCheckResult>;
  /** Phase Required-Tools Detection: Detect all known environment tools. Read-only. */
  detectEnvironment(): Promise<import("../main/services/environmentDetector").EnvironmentDetectionResult>;
}

export interface SkillCategoryApi {
  list(): Promise<import("./skills/types").SkillCategory[]>;
  create(name: string): Promise<import("./skills/types").SkillCategory>;
  rename(id: string, name: string): Promise<import("./skills/types").SkillCategory | null>;
  delete(id: string): Promise<boolean>;
}

// 鈹€鈹€ Skill Project API (Phase Skill-2: Multi-tab persistence) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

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

// 鈹€鈹€ IPC API surface 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

// 鈹€鈹€ AI Conversation API (Phase 2-D-1) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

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
  /** Phase AI-Chat-Enhanced Sprint 2: Search conversations by title and message content. */
  search(workspaceId: number | null, query: string): Promise<ConversationSearchResult[]>;
  /** Phase AI-Chat-Enhanced Sprint 2: Bookmark a message. */
  bookmarkMessage(messageId: string): Promise<void>;
  /** Phase AI-Chat-Enhanced Sprint 2: Remove bookmark from a message. */
  unbookmarkMessage(messageId: string): Promise<void>;
  /** Phase AI-Chat-Enhanced Sprint 2: Pin a message. */
  pinMessage(messageId: string): Promise<void>;
  /** Phase AI-Chat-Enhanced Sprint 2: Unpin a message. */
  unpinMessage(messageId: string): Promise<void>;
  /** Phase AI-Chat-Enhanced Sprint 2: Get all bookmarked messages in a conversation. */
  getBookmarkedMessages(conversationId: string): Promise<AIConversationMessage[]>;
  /** Phase AI-Chat-Enhanced Sprint 2: Get all pinned messages in a conversation. */
  getPinnedMessages(conversationId: string): Promise<AIConversationMessage[]>;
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
  backup: import("./backupTypes").BackupApi;
  skills: SkillApi;
  skillCategories: SkillCategoryApi;
  skillProjects: SkillProjectApi;
  aiProviders: AiProviderApi;
  ai: import("./ai/windowApiTypes").AIWindowApi;
  aiWorkspace: import("./ai/windowTypes").AiWorkspaceApi;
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
  /** Open dialog filtered for Markdown files (.md), with All Files fallback. */
  pickMarkdownFile(): Promise<string | null>;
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
  /** Force鈥憆ebuild the installed apps cache by re鈥憇canning all locations. */
  refreshInstalledAppsCache(): Promise<InstalledApp[]>;

  // AI settings
  getAiSettings(): Promise<AiSettings>;
  saveAiSettings(settings: AiSettings): Promise<void>;
  sendAiMessage(messages: ChatMessage[], settings: AiSettings): Promise<string>;

  // Chat export
  exportChatMarkdown(workspaceName: string, messages: ChatMessage[]): Promise<ExportResult>;
  exportChatWord(workspaceName: string, messages: ChatMessage[]): Promise<ExportResult>;
  exportChatPdf(workspaceName: string, messages: ChatMessage[]): Promise<ExportResult>;
  /** New unified export: markdown | txt | json */
  exportConversation?(workspaceName: string, messages: ChatMessage[], format: "markdown" | "txt" | "json"): Promise<ExportResult>;

  // Context Builder
  buildWorkspaceContext(workspaceId: number | null, options?: BuildContextOptions): Promise<BuiltContext>;

  // Knowledge Vault
  vaultList(): Promise<VaultItem[]>;
  vaultCreate(item: Omit<VaultItem, "id" | "createdAt" | "updatedAt">): Promise<VaultItem>;
  vaultUpdate(id: string, data: Partial<Omit<VaultItem, "id" | "createdAt" | "updatedAt">>): Promise<VaultItem>;
  vaultDelete(id: string): Promise<void>;
  vaultSearch(options: VaultSearchOptions): Promise<VaultSearchResult[]>;
  vaultAddFile(filePath: string): Promise<VaultItem | null>;
  vaultAddFolder(folderPath: string): Promise<{ items: VaultItem[]; skippedCount: number; skippedNames: string[] }>;
  vaultAddUrl(url: string, title?: string): Promise<VaultItem>;
  vaultReparseFile(id: string): Promise<VaultItem>;
  vaultAddNote(title: string, content: string): Promise<VaultItem>;
  vaultUpdateNote(id: string, title: string, content: string): Promise<VaultItem>;
  vaultListTags(): Promise<string[]>;
  vaultAskAi(itemId: string): Promise<string>;
  vaultAskAiStream(itemId: string): Promise<{ streamId: string }>;
  /** Phase Vault-Skill: Batch-fetch vault items by IDs */
  vaultGetBatch(ids: string[]): Promise<VaultItem[]>;

  // 鈹€鈹€ Phase Runtime-Environment-Precheck-v0: Read-only environment precheck 鈹€鈹€
  /** Request a read-only environment precheck. Main performs safe version checks only.
   *  No install, no filesystem mutation, no script execution. */
  requestRuntimeEnvironmentPrecheck(
    request: import("./runtimeEnvironmentPrecheck").RuntimeEnvironmentPrecheckRequest,
  ): Promise<import("./runtimeEnvironmentPrecheck").RuntimeEnvironmentPrecheckResult>;

  // 鈹€鈹€ Phase Skill-Script-Output-v0: File operations for detected output files 鈹€鈹€
  /** Open a file path using the OS default application. Safe: only absolute local paths. */
  openPath(path: string): Promise<string>;
  /** Reveal a file in the OS file manager. Safe: only absolute local paths. */
  showItemInFolder(path: string): Promise<void>;

  // ── Runtime IPC v0 — Controlled Runtime API ────────────────────────────
  /**
   * Controlled Runtime API.
   * Executes only official runtimePattern executors through main/runtime.
   */
  executeControlledRuntime(input: {
    runtimePattern?: string;
    permissions?: string[];
    input?: unknown;
  }): Promise<{
    success: boolean;
    output?: unknown;
    error?: string;
    logs?: string[];
  }>;
}