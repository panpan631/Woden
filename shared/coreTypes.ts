/**
 * Core entity types extracted from shared/types.ts to break the type-only
 * circular dependency with shared/backupTypes.ts.
 *
 * Rules:
 * - Pure types only; no Node.js, Electron, or React imports
 * - Re-exported by shared/types.ts for backward compatibility
 */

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
  /** When true, this tool runs automatically when the workspace is launched. */
  autoStart?: boolean;
  /** Deterministic display/execution order. Lower = earlier. */
  order?: number;
  /** Delay in seconds before this tool launches during workspace auto-start.
   *  Only applies when autoStart is true. Defaults to 0 if not set. */
  launchDelaySeconds?: number;
  createdAt: string;
}

// ── Workspace data model ──────────────────────────────────────────────────────

export interface WorkspaceInput {
  name: string;
  pinned?: boolean;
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

// ── AI Provider types ─────────────────────────────────────────────────────────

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
  // Phase AI-Chat-Enhanced Sprint 3: Message bookmark / pin
  isBookmarked?: boolean;
  isPinned?: boolean;
}