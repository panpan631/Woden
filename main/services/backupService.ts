import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { app } from "electron";
import type {
  BackupResult,
  ConversationBackup,
  ImportMode,
  ImportOptions,
  ImportPreview,
  SelectiveExportOptions,
  WodenBackupData,
} from "../../shared/backupTypes";
import { WorkspaceRepository } from "../../database/workspaceRepository";
import { VaultRepository } from "../../database/vaultRepository";
import { AIConversationRepository } from "../../database/aiConversationRepository";
import * as skillProjectRepository from "../../database/skillProjectRepository";
import * as aiProviderRepository from "../../database/aiProviderRepository";
import {
  BACKUP_VERSION,
  clearCoreRepositories,
  clearOptionalRepositories,
  gatherAiProviders,
  gatherSkillProjects,
  importAiProvider,
  readBackupFile,
  upsertConversation,
  upsertSkillProject,
  upsertVaultItem,
  upsertWorkspace,
  type AiProviderBackupRepository,
  type SkillProjectBackupRepository,
} from "./backupServiceHelpers";

// ── App version injected at build time ────────────────────────────────────────

const FULL_EXPORT_OPTIONS: SelectiveExportOptions = {
  workspaces: true,
  vaultEntries: true,
  conversations: true,
  skillProjects: true,
  aiProviders: true,
};

// ── Service ───────────────────────────────────────────────────────────────────

export class BackupService {
  constructor(
    private readonly workspaceRepo: WorkspaceRepository,
    private readonly vaultRepo: VaultRepository,
    private readonly conversationRepo: AIConversationRepository,
    private readonly skillProjectRepo?: SkillProjectBackupRepository,
    private readonly aiProviderRepo?: AiProviderBackupRepository,
  ) {}

  // ── Export Backup ───────────────────────────────────────────────────────────

  /**
   * Export all data to a single JSON backup file.
   * Returns the file path on success.
   */
  async exportBackup(filePath: string, options: SelectiveExportOptions = FULL_EXPORT_OPTIONS): Promise<BackupResult> {
    try {
      const workspaces = options.workspaces ? await this.workspaceRepo.list() : [];
      const vaultEntries = options.vaultEntries ? await this.vaultRepo.list() : [];

      // Gather all conversations with their messages
      const conversations = options.conversations ? await this.gatherConversations() : [];
      const skillProjects = options.skillProjects ? gatherSkillProjects(this.skillProjectRepo) : [];
      const aiProviders = options.aiProviders ? gatherAiProviders(this.aiProviderRepo) : [];

      // Build backup payload
      const backupData: WodenBackupData = {
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        exportType: this.isFullExport(options) ? "full" : "selective",
        data: {
          workspaces,
          vaultEntries,
          conversations,
          skillProjects,
          aiProviders,
        },
        counts: {
          workspaces: workspaces.length,
          vaultEntries: vaultEntries.length,
          conversations: conversations.length,
          skillProjects: skillProjects.length,
        },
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
          vaultItems: vaultEntries.length,
          vaultEntries: vaultEntries.length,
          conversations: conversations.length,
          messages: messageCount,
          skillProjects: skillProjects.length,
          aiProviders: aiProviders.length,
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
  async previewImport(filePath: string): Promise<ImportPreview> {
    const backupData = await readBackupFile(filePath);
    return {
      version: backupData.version,
      exportedAt: backupData.exportedAt,
      counts: {
        workspaces: backupData.data.workspaces.length,
        vaultEntries: backupData.data.vaultEntries.length,
        conversations: backupData.data.conversations.length,
        skillProjects: backupData.data.skillProjects.length,
      },
    };
  }

  async importBackup(filePath: string, modeOrOptions: ImportMode | ImportOptions = "merge"): Promise<BackupResult> {
    try {
      const opts: ImportOptions =
        typeof modeOrOptions === "string"
          ? { mode: modeOrOptions }
          : modeOrOptions;
      const mode = opts.mode;

      const backupData = await readBackupFile(filePath);

      // Track stats
      let workspacesImported = 0;
      let vaultEntriesImported = 0;
      let conversationsImported = 0;
      let messagesImported = 0;
      let skillProjectsImported = 0;
      let aiProvidersImported = 0;

      if (mode === "overwrite") {
        // ── Backup-before-restore safety guardrail ──────────────────────────
        if (!opts.skipSafetyBackup) {
          try {
            const tempDir = app?.getPath?.("temp") ?? path.join(process.cwd(), ".temp");
            const safetyPath = path.join(
              tempDir,
              `woden-safety-backup-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Date.now().toString(36)}.json`,
            );
            const safetyResult = await this.exportBackup(safetyPath);
            if (!safetyResult.success) {
              return {
                success: false,
                safetyBackupFailed: true,
                error: `覆盖前安全备份失败: ${safetyResult.error ?? "未知错误"}`,
              };
            }
          } catch (safetyErr) {
            const msg = safetyErr instanceof Error ? safetyErr.message : "未知错误";
            return {
              success: false,
              safetyBackupFailed: true,
              error: `覆盖前安全备份失败: ${msg}`,
            };
          }
        }

        await clearCoreRepositories(this.workspaceRepo, this.vaultRepo, this.conversationRepo);
        clearOptionalRepositories(this.skillProjectRepo, this.aiProviderRepo);
      }

      // ── Import workspaces ─────────────────────────────────────────────────
      for (const ws of backupData.data.workspaces) {
        try {
          // Use upsert: check if exists, update or create
          await upsertWorkspace(this.workspaceRepo, ws);
          workspacesImported++;
        } catch (err) {
          console.error(`[Backup] Failed to import workspace "${ws.name}":`, err);
        }
      }

      // ── Import vault items ────────────────────────────────────────────────
      for (const item of backupData.data.vaultEntries) {
        try {
          await upsertVaultItem(this.vaultRepo, item);
          vaultEntriesImported++;
        } catch (err) {
          console.error(`[Backup] Failed to import vault item "${item.title}":`, err);
        }
      }

      // ── Import conversations ──────────────────────────────────────────────
      for (const conv of backupData.data.conversations) {
        try {
          await upsertConversation(this.conversationRepo, conv);
          conversationsImported++;
          messagesImported += conv.messages.length;
        } catch (err) {
          console.error(
            `[Backup] Failed to import conversation "${conv.conversation.title}":`,
            err,
          );
        }
      }

      for (const project of backupData.data.skillProjects) {
        if (upsertSkillProject(this.skillProjectRepo, project)) {
          skillProjectsImported++;
        }
      }

      for (const provider of backupData.data.aiProviders) {
        if (importAiProvider(this.aiProviderRepo, provider)) {
          aiProvidersImported++;
        }
      }

      return {
        success: true,
        filePath,
        stats: {
          workspaces: workspacesImported,
          vaultItems: vaultEntriesImported,
          vaultEntries: vaultEntriesImported,
          conversations: conversationsImported,
          messages: messagesImported,
          skillProjects: skillProjectsImported,
          aiProviders: aiProvidersImported,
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

    // List ALL conversations across all workspaces (including workspace-scoped)
    const conversations = await this.conversationRepo.listAllConversations();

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

  private isFullExport(options: SelectiveExportOptions): boolean {
    return Object.entries(FULL_EXPORT_OPTIONS).every(
      ([key, expected]) => options[key as keyof SelectiveExportOptions] === expected,
    );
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

  return new BackupService(
    workspaceRepo,
    vaultRepo,
    conversationRepo,
    skillProjectRepository,
    aiProviderRepository,
  );
}