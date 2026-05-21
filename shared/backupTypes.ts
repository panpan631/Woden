/**
 * Phase 2-D-6: Full Backup and Restore
 *
 * Defines the data structures for exporting and importing
 * all application data (workspaces, knowledge vault, conversations).
 */

import type { Workspace, VaultItem, AIConversation, AIConversationMessage, AiProviderRecord } from "./coreTypes";
import type { SkillProjectRecord } from "./skills/types";

/**
 * Legacy backup structure (used by existing BackupService).
 */
export interface BackupData {
  version: string;
  exportedAt: string;
  appVersion: string;
  workspaces: Workspace[];
  vaultItems: VaultItem[];
  conversations: ConversationBackup[];
}

/**
 * A conversation with its full message list, ready for serialization.
 */
export interface ConversationBackup {
  conversation: AIConversation;
  messages: AIConversationMessage[];
}

/**
 * Result returned from a backup or restore operation.
 */
export interface BackupResult {
  success: boolean;
  filePath?: string;
  error?: string;
  /** true when overwrite was blocked because the safety backup failed */
  safetyBackupFailed?: boolean;
  stats?: {
    workspaces: number;
    vaultItems: number;
    vaultEntries?: number;
    conversations: number;
    messages: number;
    skillProjects?: number;
    aiProviders?: number;
  };
}

export interface ImportOptions {
  mode: ImportMode;
  /** Set to true to skip the automatic safety backup before overwrite */
  skipSafetyBackup?: boolean;
}

// ── New types for Fix 5: Enhanced export/import ────────────────────────────

export interface SelectiveExportOptions {
  workspaces: boolean;
  vaultEntries: boolean;
  conversations: boolean;
  skillProjects: boolean;
  aiProviders: boolean;
}

export interface ImportPreview {
  version: string;
  exportedAt: string;
  counts: {
    workspaces: number;
    vaultEntries: number;
    conversations: number;
    skillProjects: number;
  };
}

export type SanitizedAiProvider = Omit<AiProviderRecord, "apiKey" | "encryptedApiKey"> & { apiKey?: "" };

export interface WodenBackupData {
  version: "9";
  exportedAt: string;
  exportType: "full" | "selective";
  data: {
    workspaces: Workspace[];
    vaultEntries: VaultItem[];
    conversations: ConversationBackup[];
    skillProjects: SkillProjectRecord[];
    aiProviders: SanitizedAiProvider[];
  };
  counts: {
    workspaces: number;
    vaultEntries: number;
    conversations: number;
    skillProjects: number;
  };
}

export type ImportMode = "merge" | "overwrite";

export interface ImportResult {
  success: boolean;
  imported: number;
  skipped: number;
  failed: number;
  error?: string;
  details?: {
    workspaces: number;
    vaultEntries: number;
    conversations: number;
    skillProjects: number;
  };
}

// ── IPC API interface (shared/types.ts → backupTypes.ts to break cycle) ─────

export interface BackupApi {
  export(options?: SelectiveExportOptions): Promise<BackupResult>;
  previewImport(): Promise<ImportPreview | null>;
  import(modeOrOptions?: ImportMode | ImportOptions): Promise<BackupResult>;
}