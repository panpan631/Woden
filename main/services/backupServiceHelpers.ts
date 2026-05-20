import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import type { BackupData, ConversationBackup, WodenBackupData } from "../../shared/backupTypes";
import type { AiProviderRecord, Workspace, VaultItem } from "../../shared/types";
import type { SkillProjectRecord } from "../../shared/skills/types";
import type { WorkspaceRepository } from "../../database/workspaceRepository";
import type { VaultRepository } from "../../database/vaultRepository";
import type { AIConversationRepository } from "../../database/aiConversationRepository";

export const BACKUP_VERSION = "9";

export interface SkillProjectBackupRepository {
  listProjects(): SkillProjectRecord[];
  getProject?(id: string): SkillProjectRecord | null;
  createProject?(id: string, skillId: string, tabLabel: string, modeId: string, formData?: string): SkillProjectRecord;
  updateProject?(id: string, fields: Partial<Pick<SkillProjectRecord, "tabLabel" | "modeId" | "formData">>): SkillProjectRecord | null;
  clearAll?(): void;
}

export interface AiProviderBackupRepository {
  listProviders(): AiProviderRecord[];
  createProvider?(input: { name: string; provider: AiProviderRecord["provider"]; baseUrl: string; apiKey: string; model: string }): AiProviderRecord;
  clearCustom?(): void;
}

export async function readBackupFile(filePath: string): Promise<WodenBackupData> {
  if (!existsSync(filePath)) throw new Error("备份文件不存在");
  let parsed: BackupData | WodenBackupData;
  try {
    parsed = JSON.parse(await readFile(filePath, "utf-8")) as BackupData | WodenBackupData;
  } catch {
    throw new Error("备份文件格式无效，不是有效的 JSON");
  }
  if (isWodenBackupData(parsed)) return normalizeWodenBackup(parsed);
  if (!parsed.version || !parsed.version.startsWith("1.")) {
    throw new Error(`不支持的备份版本: ${parsed.version ?? "未知"}`);
  }
  return legacyToWodenBackup(parsed);
}

export function gatherSkillProjects(repo?: SkillProjectBackupRepository): SkillProjectRecord[] {
  try {
    return repo?.listProjects() ?? [];
  } catch (error) {
    console.error("[Backup] Failed to gather skill projects:", error);
    return [];
  }
}

/**
 * Gather AI providers for backup export.
 * Strips both apiKey and encryptedApiKey to ensure no credentials leave the system.
 */
export function gatherAiProviders(repo?: AiProviderBackupRepository): WodenBackupData["data"]["aiProviders"] {
  try {
    return (repo?.listProviders() ?? []).map(({ apiKey: _apiKey, encryptedApiKey: _encKey, ...provider }) => ({ ...provider, apiKey: "" }));
  } catch (error) {
    console.error("[Backup] Failed to gather AI providers:", error);
    return [];
  }
}

export async function upsertWorkspace(repo: WorkspaceRepository, ws: Workspace): Promise<void> {
  const existing = await repo.get(ws.id);
  if (existing) await repo.update(ws.id, ws);
  else await repo.upsertFromBackup(ws);
}

export async function upsertVaultItem(repo: VaultRepository, item: VaultItem): Promise<void> {
  const existing = await repo.get(item.id);
  if (existing) {
    await repo.update(item.id, {
      title: item.title,
      type: item.type,
      pathOrUrl: item.pathOrUrl,
      tags: item.tags,
      extractedText: item.extractedText,
      sourcePath: item.sourcePath,
    });
    return;
  }
  await repo.upsertFromBackup(item);
}

export async function upsertConversation(repo: AIConversationRepository, conv: ConversationBackup): Promise<void> {
  const existing = await repo.getConversation(conv.conversation.id);
  if (existing) {
    await repo.updateConversationTitle(conv.conversation.id, conv.conversation.title);
    if (conv.conversation.model) await repo.updateConversationModel(conv.conversation.id, conv.conversation.model);
    await repo.deleteMessages(conv.conversation.id);
    for (const msg of conv.messages) {
      await repo.addMessage(conv.conversation.id, msg.role, msg.content, {
        promptTokens: msg.promptTokens ?? null,
        completionTokens: msg.completionTokens ?? null,
        totalTokens: msg.totalTokens ?? null,
        estimatedCostUsd: msg.estimatedCostUsd ?? null,
      });
    }
    return;
  }
  await repo.upsertFromBackup({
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
    messages: conv.messages.map((msg) => ({
      id: msg.id,
      conversationId: msg.conversationId,
      role: msg.role,
      content: msg.content,
      createdAt: msg.createdAt,
      promptTokens: msg.promptTokens ?? null,
      completionTokens: msg.completionTokens ?? null,
      totalTokens: msg.totalTokens ?? null,
      estimatedCostUsd: msg.estimatedCostUsd ?? null,
    })),
  });
}

export function upsertSkillProject(repo: SkillProjectBackupRepository | undefined, project: SkillProjectRecord): boolean {
  if (!repo) return false;
  try {
    const existing = repo.getProject?.(project.id);
    if (existing && repo.updateProject) {
      repo.updateProject(project.id, { tabLabel: project.tabLabel, modeId: project.modeId, formData: project.formData });
    } else {
      repo.createProject?.(project.id, project.skillId, project.tabLabel, project.modeId, project.formData);
    }
    return true;
  } catch (error) {
    console.error(`[Backup] Failed to import skill project "${project.tabLabel}":`, error);
    return false;
  }
}

export function importAiProvider(repo: AiProviderBackupRepository | undefined, provider: WodenBackupData["data"]["aiProviders"][number]): boolean {
  if (!repo?.createProvider || provider.isBuiltIn) return false;
  try {
    repo.createProvider({ name: provider.name, provider: provider.provider, baseUrl: provider.baseUrl, apiKey: "", model: provider.model });
    return true;
  } catch (error) {
    console.error(`[Backup] Failed to import AI Provider "${provider.name}":`, error);
    return false;
  }
}

export function clearOptionalRepositories(skillRepo?: SkillProjectBackupRepository, providerRepo?: AiProviderBackupRepository): void {
  skillRepo?.clearAll?.();
  providerRepo?.clearCustom?.();
}

export async function clearCoreRepositories(
  workspaceRepo: WorkspaceRepository,
  vaultRepo: VaultRepository,
  conversationRepo: AIConversationRepository,
): Promise<void> {
  const [workspaces, vaultEntries, conversations] = await Promise.all([
    workspaceRepo.list(),
    vaultRepo.list(),
    conversationRepo.listConversations(null),
  ]);
  for (const conversation of conversations) await conversationRepo.deleteConversation(conversation.id);
  for (const item of vaultEntries) await vaultRepo.delete(item.id);
  for (const workspace of workspaces) await workspaceRepo.delete(workspace.id);
}

function isWodenBackupData(data: BackupData | WodenBackupData): data is WodenBackupData {
  return data.version === BACKUP_VERSION && "data" in data;
}

function normalizeWodenBackup(data: WodenBackupData): WodenBackupData {
  return {
    ...data,
    data: {
      workspaces: Array.isArray(data.data?.workspaces) ? data.data.workspaces : [],
      vaultEntries: Array.isArray(data.data?.vaultEntries) ? data.data.vaultEntries : [],
      conversations: Array.isArray(data.data?.conversations) ? data.data.conversations : [],
      skillProjects: Array.isArray(data.data?.skillProjects) ? data.data.skillProjects : [],
      aiProviders: Array.isArray(data.data?.aiProviders) ? data.data.aiProviders : [],
    },
  };
}

function legacyToWodenBackup(data: BackupData): WodenBackupData {
  const workspaces = Array.isArray(data.workspaces) ? data.workspaces : [];
  const vaultEntries = Array.isArray(data.vaultItems) ? data.vaultItems : [];
  const conversations = Array.isArray(data.conversations) ? data.conversations : [];
  return {
    version: BACKUP_VERSION,
    exportedAt: data.exportedAt,
    exportType: "full",
    data: { workspaces, vaultEntries, conversations, skillProjects: [], aiProviders: [] },
    counts: { workspaces: workspaces.length, vaultEntries: vaultEntries.length, conversations: conversations.length, skillProjects: 0 },
  };
}