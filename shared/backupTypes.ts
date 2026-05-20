/**
 * Phase 2-D-6: Full Backup and Restore
 *
 * Defines the data structures for exporting and importing
 * all application data (workspaces, knowledge vault, conversations).
 */

import type { Workspace, VaultItem, AIConversation, AIConversationMessage } from "./types";

/**
 * The complete backup payload stored in a single JSON file.
 * SemVer versioning allows forward/backward compatibility.
 */
export interface BackupData {
  /** Schema version for migration support. */
  version: "1.0.0";
  /** ISO timestamp of when the backup was created. */
  exportedAt: string;
  /** Application version that created the backup. */
  appVersion: string;
  /** All workspaces with their full data (including tools). */
  workspaces: Workspace[];
  /** All knowledge vault items. */
  vaultItems: VaultItem[];
  /** All AI conversations with their messages. */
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
  stats?: {
    workspaces: number;
    vaultItems: number;
    conversations: number;
    messages: number;
  };
}
