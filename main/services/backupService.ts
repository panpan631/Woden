/**
 * Phase 2-D-6: Full Backup and Restore
 *
 * Service for exporting all application data to a single JSON file
 * and importing/restoring data from a backup file.
 *
 * Backs up:
 * - Workspaces (with tools, commands, files, urls, etc.)
 * - Knowledge Vault items
 * - AI Conversations with all messages
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type {
  BackupData,
  BackupResult,
  ConversationBackup,
} from "../../shared/backupTypes";
import type { Workspace, VaultItem, AIConversation, AIConversationMessage } from "../../shared/types";
import { WorkspaceRepository } from "../../database/workspaceRepository";
import { VaultRepository } from "../../database/vaultRepository";
import { AIConversationRepository } from "../../database/aiConversationRepository";

// ── App version injected at build time ────────────────────────────────────────

const APP_VERSION = "1.0.0"; // TODO: read from package.json at runtime

// ── Service ───────────────────────────────────────────────────────────────────

export class BackupService {
  constructor(
    private readonly workspaceRepo: WorkspaceRepository,
    private readonly vaultRepo: VaultRepository,
    private readonly conversationRepo: AIConversationRepository,
  ) {}

  // ── Export Backup ───────────────────────────────────────────────────────────

  /**
   * Export all data to a single JSON backup file.
   * Returns the file path on success.
   */
  async exportBackup(filePath: string): Promise<BackupResult> {
    try {
      const workspaces = await this.workspaceRepo.list();
      const vaultItems = await this.vaultRepo.list();

      // Gather all conversations with their messages
      const conversations = await this.gatherConversations();

      // Build backup payload
      const backupData: BackupData = {
        version: "1.0.0",
        exportedAt: new Date().toISOString(),
        appVersion: APP_VERSION,
        workspaces,
        vaultItems,
        conversations,
      };

      // Count messages for stats
      const messageCount = conversations.reduce(
        (sum, c) => sum + c.messages.length,
        0,
      );

      // Write to disk
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, JSON.stringify(backupData, null, 2), "utf-8");

      return {
        success: true,
        filePath,
        stats: {
          workspaces: workspaces.length,
          vaultItems: vaultItems.length,
          conversations: conversations.length,
          messages: messageCount,
        },
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "未知错误";
      return { success: false, error: `导出备份失败: ${message}` };
    }
  }

  // ── Import Backup ───────────────────────────────────────────────────────────

  /**
   * Import and restore all data from a backup JSON file.
   * This is a full restore: existing data is NOT cleared first
   * (new items are merged with existing ones; IDs that conflict
   * with existing rows will fail on UNIQUE constraint — the user
   * should restore into a clean state or get ImportResult conflict info).
   *
   * For simplicity, we use a REPLACE strategy: existing rows with
   * the same primary key will be overwritten.
   */
  async importBackup(filePath: string): Promise<BackupResult> {
    try {
      // Read and parse backup file
      if (!existsSync(filePath)) {
        return { success: false, error: "备份文件不存在" };
      }

      const raw = await readFile(filePath, "utf-8");
      let backupData: BackupData;
      try {
        backupData = JSON.parse(raw) as BackupData;
      } catch {
        return { success: false, error: "备份文件格式无效，不是有效的 JSON" };
      }

      // Validate version
      if (!backupData.version || !backupData.version.startsWith("1.")) {
        return {
          success: false,
          error: `不支持的备份版本: ${backupData.version ?? "未知"}`,
        };
      }

      // Validate data presence
      if (!Array.isArray(backupData.workspaces)) {
        backupData.workspaces = [];
      }
      if (!Array.isArray(backupData.vaultItems)) {
        backupData.vaultItems = [];
      }
      if (!Array.isArray(backupData.conversations)) {
        backupData.conversations = [];
      }

      // Track stats
      let workspacesImported = 0;
      let vaultItemsImported = 0;
      let conversationsImported = 0;
      let messagesImported = 0;

      // ── Import workspaces ─────────────────────────────────────────────────
      for (const ws of backupData.workspaces) {
        try {
          // Use upsert: check if exists, update or create
          await this.upsertWorkspace(ws);
          workspacesImported++;
        } catch (err) {
          console.error(`[Backup] Failed to import workspace "${ws.name}":`, err);
        }
      }

      // ── Import vault items ────────────────────────────────────────────────
      for (const item of backupData.vaultItems) {
        try {
          await this.upsertVaultItem(item);
          vaultItemsImported++;
        } catch (err) {
          console.error(`[Backup] Failed to import vault item "${item.title}":`, err);
        }
      }

      // ── Import conversations ──────────────────────────────────────────────
      for (const conv of backupData.conversations) {
        try {
          await this.upsertConversation(conv);
          conversationsImported++;
          messagesImported += conv.messages.length;
        } catch (err) {
          console.error(
            `[Backup] Failed to import conversation "${conv.conversation.title}":`,
            err,
          );
        }
      }

      return {
        success: true,
        filePath,
        stats: {
          workspaces: workspacesImported,
          vaultItems: vaultItemsImported,
          conversations: conversationsImported,
          messages: messagesImported,
        },
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "未知错误";
      return { success: false, error: `导入备份失败: ${message}` };
    }
  }

  // ── Gather Methods ──────────────────────────────────────────────────────────

  private async gatherConversations(): Promise<ConversationBackup[]> {
    const result: ConversationBackup[] = [];

    // List all conversations (pass null to get all workspaces)
    const conversations = await this.conversationRepo.listConversations(null);

    for (const conversation of conversations) {
      try {
        const messages = await this.conversationRepo.listMessages(conversation.id);
        result.push({ conversation, messages });
      } catch (err) {
        console.error(
          `[Backup] Failed to gather messages for conversation "${conversation.title}":`,
          err,
        );
      }
    }

    return result;
  }

  // ── Upsert Helpers ──────────────────────────────────────────────────────────

  private async upsertWorkspace(ws: Workspace): Promise<void> {
    // Check if workspace with this ID exists
    const existing = await this.workspaceRepo.get(ws.id);

    if (existing) {
      // Update existing workspace with backup data
      // Preserve the original ID by using update
      await this.workspaceRepo.update(ws.id, ws);
    } else {
      // Create new — but we need to handle the ID carefully.
      // WorkspaceRepo.create() auto-generates an ID via AUTOINCREMENT.
      // We use raw SQL to insert with the specific ID.
      await this.workspaceRepo.upsertFromBackup(ws);
    }
  }

  private async upsertVaultItem(item: VaultItem): Promise<void> {
    const existing = await this.vaultRepo.get(item.id);
    if (existing) {
      await this.vaultRepo.update(item.id, {
        title: item.title,
        type: item.type,
        pathOrUrl: item.pathOrUrl,
        tags: item.tags,
        extractedText: item.extractedText,
        sourcePath: item.sourcePath,
      });
    } else {
      await this.vaultRepo.upsertFromBackup(item);
    }
  }

  private async upsertConversation(conv: ConversationBackup): Promise<void> {
    const existing = await this.conversationRepo.getConversation(
      conv.conversation.id,
    );

    if (existing) {
      // Update conversation metadata
      await this.conversationRepo.updateConversationTitle(
        conv.conversation.id,
        conv.conversation.title,
      );
      if (conv.conversation.model) {
        await this.conversationRepo.updateConversationModel(
          conv.conversation.id,
          conv.conversation.model,
        );
      }
      // Delete existing messages and re-insert
      await this.conversationRepo.deleteMessages(conv.conversation.id);
      for (const msg of conv.messages) {
        await this.conversationRepo.addMessage(
          conv.conversation.id,
          msg.role,
          msg.content,
          {
            promptTokens: msg.promptTokens ?? null,
            completionTokens: msg.completionTokens ?? null,
            totalTokens: msg.totalTokens ?? null,
            estimatedCostUsd: msg.estimatedCostUsd ?? null,
          },
        );
      }
    } else {
      // Map messages to the shape expected by upsertFromBackup (no undefined)
      const backupMessages = conv.messages.map((msg) => ({
        id: msg.id,
        conversationId: msg.conversationId,
        role: msg.role,
        content: msg.content,
        createdAt: msg.createdAt,
        promptTokens: msg.promptTokens ?? null,
        completionTokens: msg.completionTokens ?? null,
        totalTokens: msg.totalTokens ?? null,
        estimatedCostUsd: msg.estimatedCostUsd ?? null,
      }));
      await this.conversationRepo.upsertFromBackup({
        conversation: {
          id: conv.conversation.id,
          workspaceId: conv.conversation.workspaceId,
          title: conv.conversation.title,
          model: conv.conversation.model,
          createdAt: conv.conversation.createdAt,
          updatedAt: conv.conversation.updatedAt,
          lastOpenedAt: conv.conversation.lastOpenedAt,
          totalPromptTokens: conv.conversation.totalPromptTokens ?? null,
          totalCompletionTokens: conv.conversation.totalCompletionTokens ?? null,
          totalTokens: conv.conversation.totalTokens ?? null,
          totalCostUsd: conv.conversation.totalCostUsd ?? null,
        },
        messages: backupMessages,
      });
    }
  }
}

/**
 * Opens all three repositories and creates a BackupService instance.
 * Uses the same DB paths as main/index.ts.
 */
export async function createBackupService(): Promise<BackupService> {
  const wasmPath = (() => {
    if (!app?.isPackaged) return undefined;
    return path.join(process.resourcesPath, "sql-wasm.wasm");
  })();

  const userDataPath = app?.getPath?.("userData") ?? path.join(process.cwd(), ".data");

  const workspaceRepo = await WorkspaceRepository.open({
    dbPath: path.join(userDataPath, "workspace-drawer.sqlite"),
    wasmPath,
  });

  const vaultRepo = await VaultRepository.open({
    dbPath: path.join(userDataPath, "workspace-drawer-vault.sqlite"),
    wasmPath,
  });

  const conversationRepo = await AIConversationRepository.open(
    path.join(userDataPath, "ai-conversations.db"),
  );

  return new BackupService(workspaceRepo, vaultRepo, conversationRepo);
}
