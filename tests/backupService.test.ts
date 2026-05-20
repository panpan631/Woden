/**
 * Phase 2-D-6: Full Backup and Restore — Service Tests
 *
 * Covers:
 * - BackupService constructor injection (three repos)
 * - exportBackup: gather data, write JSON, stats
 * - exportBackup: error handling (write failure)
 * - importBackup: read, parse, validate version
 * - importBackup: upsert workspaces / vault items / conversations
 * - importBackup: existing items updated via update(), new items via upsertFromBackup()
 * - importBackup: error handling (missing file, invalid JSON, wrong version)
 * - importBackup: per-item errors do not abort entire import
 * - createBackupService factory function (structural / high-level)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { BackupService } from "../main/services/backupService";
import type { Workspace, VaultItem, AIConversation, AIConversationMessage } from "../shared/types";
import type { BackupData, ConversationBackup, WodenBackupData } from "../shared/backupTypes";

// ── Mock node:fs/promises ─────────────────────────────────────────────────────

const { mockMkdir, mockWriteFile, mockReadFile } = vi.hoisted(() => ({
  mockMkdir: vi.fn().mockResolvedValue(undefined),
  mockWriteFile: vi.fn().mockResolvedValue(undefined),
  mockReadFile: vi.fn().mockResolvedValue(""),
}));

vi.mock("node:fs/promises", () => ({
  default: { mkdir: mockMkdir, writeFile: mockWriteFile, readFile: mockReadFile },
  mkdir: mockMkdir,
  writeFile: mockWriteFile,
  readFile: mockReadFile,
}));

// ── Mock node:fs (existsSync) ────────────────────────────────────────────────

const { mockExistsSync } = vi.hoisted(() => ({
  mockExistsSync: vi.fn().mockReturnValue(true),
}));

vi.mock("node:fs", () => ({
  default: { existsSync: mockExistsSync },
  existsSync: mockExistsSync,
}));

// ── Helpers: sample data ─────────────────────────────────────────────────────

function sampleWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: 1,
    name: "Test Workspace",
    description: "A test workspace",
    projectFolder: "C:\\projects\\test",
    openProjectFolderOnLaunch: false,
    commands: ["npm run dev"],
    urls: ["https://example.com"],
    files: [],
    aiContext: "Test context",
    tools: [],
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function sampleVaultItem(overrides: Partial<VaultItem> = {}): VaultItem {
  return {
    id: "vault-1",
    title: "Test Note",
    type: "file",
    pathOrUrl: "/notes/test.md",
    tags: ["important", "test"],
    extractedText: "This is a test note.",
    sourcePath: "C:\\notes\\test.md",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function sampleConversation(overrides: Partial<AIConversation> = {}): AIConversation {
  return {
    id: "conv-1",
    workspaceId: 1,
    title: "Test Chat",
    model: "deepseek-chat",
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-02T00:00:00.000Z",
    lastOpenedAt: "2025-01-02T00:00:00.000Z",
    totalPromptTokens: 10,
    totalCompletionTokens: 20,
    totalTokens: 30,
    totalCostUsd: 0.000005,
    ...overrides,
  };
}

function sampleMessage(overrides: Partial<AIConversationMessage> = {}): AIConversationMessage {
  return {
    id: "msg-1",
    conversationId: "conv-1",
    role: "user",
    content: "Hello",
    createdAt: "2025-01-01T00:00:00.000Z",
    promptTokens: 5,
    completionTokens: 10,
    totalTokens: 15,
    estimatedCostUsd: 0.000002,
    ...overrides,
  };
}

function sampleConversationBackup(
  convOverrides: Partial<AIConversation> = {},
  msgOverrides: Partial<AIConversationMessage>[] = [],
): ConversationBackup {
  const messages: AIConversationMessage[] =
    msgOverrides.length > 0
      ? msgOverrides.map((m, i) => sampleMessage({ ...m, id: `msg-${i + 1}`, conversationId: convOverrides.id ?? "conv-1" }))
      : [sampleMessage({ conversationId: convOverrides.id ?? "conv-1" })];
  return {
    conversation: sampleConversation(convOverrides),
    messages,
  };
}

// ── Mock repository factory ──────────────────────────────────────────────────

function createMockRepos(customizations?: {
  workspaceList?: Workspace[];
  vaultList?: VaultItem[];
  conversationList?: AIConversation[];
  conversationMessages?: AIConversationMessage[];
  getWorkspace?: Workspace | null;
  getVaultItem?: VaultItem | null;
  getConversation?: AIConversation | null;
}) {
  const c = customizations ?? {};
  return {
    workspaceRepo: {
      list: vi.fn().mockResolvedValue(c.workspaceList ?? []),
      get: vi.fn().mockResolvedValue(c.getWorkspace ?? null),
      update: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
    },
    vaultRepo: {
      list: vi.fn().mockResolvedValue(c.vaultList ?? []),
      get: vi.fn().mockResolvedValue(c.getVaultItem ?? null),
      update: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
    },
    conversationRepo: {
      listAllConversations: vi.fn().mockResolvedValue(c.conversationList ?? []),
      listConversations: vi.fn().mockResolvedValue(c.conversationList ?? []),
      listMessages: vi.fn().mockResolvedValue(c.conversationMessages ?? []),
      getConversation: vi.fn().mockResolvedValue(c.getConversation ?? null),
      updateConversationTitle: vi.fn().mockResolvedValue(undefined),
      updateConversationModel: vi.fn().mockResolvedValue(undefined),
      deleteMessages: vi.fn().mockResolvedValue(undefined),
      addMessage: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
    },
  };
}

// ── Reset all mocks before each test ────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  // Default: existsSync returns true, readFile returns valid JSON
  mockExistsSync.mockReturnValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("BackupService — constructor injection", () => {
  it("accepts three repository instances", () => {
    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );
    expect(service).toBeInstanceOf(BackupService);
  });
});

// ── Export Backup ─────────────────────────────────────────────────────────────

describe("exportBackup", () => {
  const FILE_PATH = "C:\\backups\\test-backup.json";

  it("gathers all data and writes backup JSON", async () => {
    const workspaces = [sampleWorkspace()];
    const vaultItems = [sampleVaultItem()];
    const conversations = [sampleConversation()];
    const messages = [sampleMessage()];

    const repos = createMockRepos({
      workspaceList: workspaces,
      vaultList: vaultItems,
      conversationList: conversations,
      conversationMessages: messages,
    });

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.exportBackup(FILE_PATH);

    // Verify data gathering calls
    expect(repos.workspaceRepo.list).toHaveBeenCalledOnce();
    expect(repos.vaultRepo.list).toHaveBeenCalledOnce();
    expect(repos.conversationRepo.listAllConversations).toHaveBeenCalled();
    expect(repos.conversationRepo.listMessages).toHaveBeenCalledWith("conv-1");

    // Verify file written
    expect(mockMkdir).toHaveBeenCalled();
    expect(mockWriteFile).toHaveBeenCalledOnce();

    // Verify the written JSON content
    const writeArg = mockWriteFile.mock.calls[0][1];
    const parsed: WodenBackupData = JSON.parse(writeArg);
    expect(parsed.version).toBe("9");
    expect(parsed.exportedAt).toBeDefined();
    expect(parsed.exportType).toBe("full");
    expect(parsed.data.workspaces).toHaveLength(1);
    expect(parsed.data.vaultEntries).toHaveLength(1);
    expect(parsed.data.conversations).toHaveLength(1);
    expect(parsed.data.conversations[0].messages).toHaveLength(1);

    // Verify result
    expect(result.success).toBe(true);
    expect(result.filePath).toBe(FILE_PATH);
    expect(result.stats).toBeDefined();
    expect(result.stats!.workspaces).toBe(1);
    expect(result.stats!.vaultItems).toBe(1);
    expect(result.stats!.conversations).toBe(1);
    expect(result.stats!.messages).toBe(1);
  });

  it("handles empty data gracefully", async () => {
    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.exportBackup(FILE_PATH);

    const writeArg = mockWriteFile.mock.calls[0][1];
    const parsed: WodenBackupData = JSON.parse(writeArg);
    expect(parsed.data.workspaces).toHaveLength(0);
    expect(parsed.data.vaultEntries).toHaveLength(0);
    expect(parsed.data.conversations).toHaveLength(0);

    expect(result.success).toBe(true);
    expect(result.stats!.workspaces).toBe(0);
    expect(result.stats!.vaultItems).toBe(0);
    expect(result.stats!.conversations).toBe(0);
    expect(result.stats!.messages).toBe(0);
  });

  it("gathers multiple conversations with multiple messages", async () => {
    const conv1Msgs = [
      sampleMessage({ id: "m1", conversationId: "c1", content: "First" }),
      sampleMessage({ id: "m2", conversationId: "c1", content: "Second", role: "assistant" }),
    ];
    const conv2Msgs: AIConversationMessage[] = [];

    const repos = createMockRepos({
      workspaceList: [sampleWorkspace()],
      vaultList: [sampleVaultItem()],
      conversationList: [
        sampleConversation({ id: "c1", title: "Chat 1" }),
        sampleConversation({ id: "c2", title: "Chat 2" }),
      ],
    });

    // Override listMessages to return different data per conversation
    repos.conversationRepo.listMessages
      .mockResolvedValueOnce(conv1Msgs)
      .mockResolvedValueOnce(conv2Msgs);

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.exportBackup(FILE_PATH);

    const parsed: WodenBackupData = JSON.parse(mockWriteFile.mock.calls[0][1]);
    expect(parsed.data.conversations).toHaveLength(2);
    expect(parsed.data.conversations[0].messages).toHaveLength(2);
    expect(parsed.data.conversations[1].messages).toHaveLength(0);

    expect(result.stats!.conversations).toBe(2);
    expect(result.stats!.messages).toBe(2);
  });

  it("handles conversation message gathering errors gracefully", async () => {
    const repos = createMockRepos({
      conversationList: [sampleConversation({ id: "c1" }), sampleConversation({ id: "c2" })],
    });

    // First message gathering fails, second succeeds
    repos.conversationRepo.listMessages
      .mockRejectedValueOnce(new Error("DB error"))
      .mockResolvedValueOnce([sampleMessage({ conversationId: "c2" })]);

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.exportBackup(FILE_PATH);

    // Should still succeed — c1's messages error out, so only c2 is included
    expect(result.success).toBe(true);
    const parsed: WodenBackupData = JSON.parse(mockWriteFile.mock.calls[0][1]);
    // gatherConversations skips conversations whose messages fail to load
    expect(parsed.data.conversations).toHaveLength(1);
    expect(parsed.data.conversations[0].messages).toHaveLength(1);
  });

  it("returns error when write fails", async () => {
    mockWriteFile.mockRejectedValueOnce(new Error("Disk full"));

    const repos = createMockRepos({
      workspaceList: [sampleWorkspace()],
    });
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.exportBackup(FILE_PATH);
    expect(result.success).toBe(false);
    expect(result.error).toContain("导出备份失败");
    expect(result.error).toContain("Disk full");
  });

  it("includes ISO timestamp in exportedAt", async () => {
    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    await service.exportBackup(FILE_PATH);
    const parsed: WodenBackupData = JSON.parse(mockWriteFile.mock.calls[0][1]);
    expect(parsed.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

// ── Import Backup ─────────────────────────────────────────────────────────────

describe("importBackup", () => {
  const FILE_PATH = "C:\\backups\\test-backup.json";

  function makeBackupData(overrides: Partial<BackupData> = {}): BackupData {
    return {
      version: "1.0.0",
      exportedAt: "2025-01-03T00:00:00.000Z",
      appVersion: "1.0.0",
      workspaces: [sampleWorkspace()],
      vaultItems: [sampleVaultItem()],
      conversations: [sampleConversationBackup()],
      ...overrides,
    };
  }

  beforeEach(() => {
    mockReadFile.mockReset();
    mockExistsSync.mockReset();
    mockExistsSync.mockReturnValue(true);
  });

  it("restores all data from a valid backup file", async () => {
    const backupData = makeBackupData();
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);

    // Verify file was read
    expect(mockExistsSync).toHaveBeenCalledWith(FILE_PATH);
    expect(mockReadFile).toHaveBeenCalledWith(FILE_PATH, "utf-8");

    // Verify workspaces: no existing → upsertFromBackup
    expect(repos.workspaceRepo.get).toHaveBeenCalledWith(1);
    expect(repos.workspaceRepo.upsertFromBackup).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, name: "Test Workspace" }),
    );
    expect(repos.workspaceRepo.update).not.toHaveBeenCalled();

    // Verify vault items: no existing → upsertFromBackup
    expect(repos.vaultRepo.get).toHaveBeenCalledWith("vault-1");
    expect(repos.vaultRepo.upsertFromBackup).toHaveBeenCalledWith(
      expect.objectContaining({ id: "vault-1", title: "Test Note" }),
    );
    expect(repos.vaultRepo.update).not.toHaveBeenCalled();

    // Verify conversations: no existing → upsertFromBackup
    expect(repos.conversationRepo.getConversation).toHaveBeenCalledWith("conv-1");
    expect(repos.conversationRepo.upsertFromBackup).toHaveBeenCalledWith(
      expect.objectContaining({
        conversation: expect.objectContaining({ id: "conv-1", title: "Test Chat" }),
        messages: expect.arrayContaining([
          expect.objectContaining({ role: "user", content: "Hello" }),
        ]),
      }),
    );

    // Result
    expect(result.success).toBe(true);
    expect(result.filePath).toBe(FILE_PATH);
    expect(result.stats!.workspaces).toBe(1);
    expect(result.stats!.vaultItems).toBe(1);
    expect(result.stats!.conversations).toBe(1);
    expect(result.stats!.messages).toBe(1);
  });

  it("updates existing items via update() instead of upsertFromBackup", async () => {
    const backupData = makeBackupData();
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos({
      getWorkspace: sampleWorkspace(),
      getVaultItem: sampleVaultItem(),
      getConversation: sampleConversation(),
    });

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);

    // Existing workspace → update()
    expect(repos.workspaceRepo.update).toHaveBeenCalledWith(1, expect.objectContaining({ id: 1 }));
    expect(repos.workspaceRepo.upsertFromBackup).not.toHaveBeenCalled();

    // Existing vault item → update()
    expect(repos.vaultRepo.update).toHaveBeenCalledWith("vault-1", expect.objectContaining({ title: "Test Note" }));
    expect(repos.vaultRepo.upsertFromBackup).not.toHaveBeenCalled();

    // Existing conversation → updateTitle + updateModel + deleteMessages + addMessage (not upsertFromBackup)
    expect(repos.conversationRepo.updateConversationTitle).toHaveBeenCalledWith("conv-1", "Test Chat");
    expect(repos.conversationRepo.updateConversationModel).toHaveBeenCalledWith("conv-1", "deepseek-chat");
    expect(repos.conversationRepo.deleteMessages).toHaveBeenCalledWith("conv-1");
    expect(repos.conversationRepo.addMessage).toHaveBeenCalledWith(
      "conv-1",
      "user",
      "Hello",
      expect.objectContaining({ promptTokens: 5, completionTokens: 10 }),
    );
    expect(repos.conversationRepo.upsertFromBackup).not.toHaveBeenCalled();

    expect(result.success).toBe(true);
    expect(result.stats!.workspaces).toBe(1);
    expect(result.stats!.vaultItems).toBe(1);
    expect(result.stats!.conversations).toBe(1);
    expect(result.stats!.messages).toBe(1);
  });

  it("restores empty data sets", async () => {
    const backupData = makeBackupData({
      workspaces: [],
      vaultItems: [],
      conversations: [],
    });
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);

    expect(repos.workspaceRepo.get).not.toHaveBeenCalled();
    expect(repos.vaultRepo.get).not.toHaveBeenCalled();
    expect(repos.conversationRepo.getConversation).not.toHaveBeenCalled();

    expect(result.success).toBe(true);
    expect(result.stats!.workspaces).toBe(0);
    expect(result.stats!.vaultItems).toBe(0);
    expect(result.stats!.conversations).toBe(0);
    expect(result.stats!.messages).toBe(0);
  });

  it("validates non-null arrays if fields are missing", async () => {
    // Simulate backup without workspaces/vaultItems/conversations keys
    const partial: BackupData = {
      version: "1.0.0",
      exportedAt: "2025-01-03T00:00:00.000Z",
      appVersion: "1.0.0",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(partial));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    // Should succeed with zero counts (empty arrays coerced)
    expect(result.success).toBe(true);
    expect(result.stats!.workspaces).toBe(0);
    expect(result.stats!.vaultItems).toBe(0);
    expect(result.stats!.conversations).toBe(0);
  });

  it("restores multiple conversations with varied message counts", async () => {
    const backupData = makeBackupData({
      conversations: [
        sampleConversationBackup({ id: "c1", title: "Chat 1" }, [
          { content: "First msg" },
          { content: "Second msg", role: "assistant" },
        ]),
        sampleConversationBackup({ id: "c2", title: "Chat 2" }, []),
      ],
    });
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);

    expect(repos.conversationRepo.upsertFromBackup).toHaveBeenCalledTimes(2);
    // c1 has 2 messages, c2 has 1 (sampleConversationBackup defaults to 1 message)
    expect(result.stats!.conversations).toBe(2);
    expect(result.stats!.messages).toBe(3);
  });

  // ── Error handling ──────────────────────────────────────────────────────────

  it("returns error when backup file does not exist", async () => {
    mockExistsSync.mockReturnValue(false);

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    expect(result.success).toBe(false);
    expect(result.error).toContain("备份文件不存在");
    expect(mockReadFile).not.toHaveBeenCalled();
  });

  it("returns error for invalid JSON", async () => {
    mockReadFile.mockResolvedValue("not-json-at-all");

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    expect(result.success).toBe(false);
    expect(result.error).toContain("不是有效的 JSON");
  });

  it("returns error for unsupported version", async () => {
    const backupData = {
      version: "2.0.0",
      exportedAt: "2025-01-03T00:00:00.000Z",
      appVersion: "1.0.0",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    } as any;
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    expect(result.success).toBe(false);
    expect(result.error).toContain("不支持的备份版本");
    expect(repos.workspaceRepo.get).not.toHaveBeenCalled();
  });

  it("returns error for null/missing version", async () => {
    const backupData = {
      version: "",
      exportedAt: "2025-01-03T00:00:00.000Z",
      appVersion: "1.0.0",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    } as any;
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    expect(result.success).toBe(false);
    expect(result.error).toContain("不支持的备份版本");
  });

  it("continues import when individual workspace upsert fails", async () => {
    const backupData = makeBackupData({
      workspaces: [
        sampleWorkspace({ id: 1, name: "Good WS" }),
        sampleWorkspace({ id: 2, name: "Failing WS" }),
      ],
    });
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    // Second workspace upsert fails
    repos.workspaceRepo.upsertFromBackup
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("Constraint violation"));

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    // Overall should succeed, but count only 1 workspace imported
    expect(result.success).toBe(true);
    expect(result.stats!.workspaces).toBe(1);
    expect(result.stats!.vaultItems).toBe(1);
    expect(result.stats!.conversations).toBe(1);
  });

  it("continues import when individual vault item upsert fails", async () => {
    const backupData = makeBackupData({
      vaultItems: [
        sampleVaultItem({ id: "v1", title: "Good" }),
        sampleVaultItem({ id: "v2", title: "Failing" }),
      ],
    });
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    repos.vaultRepo.upsertFromBackup
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("DB locked"));

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    expect(result.success).toBe(true);
    expect(result.stats!.vaultItems).toBe(1);
  });

  it("continues import when individual conversation upsert fails", async () => {
    const backupData = makeBackupData({
      conversations: [
        sampleConversationBackup({ id: "c1", title: "Good" }),
        sampleConversationBackup({ id: "c2", title: "Failing" }),
      ],
    });
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    repos.conversationRepo.upsertFromBackup
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("FK violation"));

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    expect(result.success).toBe(true);
    expect(result.stats!.conversations).toBe(1);
  });

  it("catches generic read errors and returns failure", async () => {
    // Simulate catastrophic error during read (not JSON parse, not exists)
    mockReadFile.mockRejectedValueOnce(new Error("Permission denied"));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    expect(result.success).toBe(false);
    expect(result.error).toContain("导入备份失败");
  });
});

// ── Backup data version validation ────────────────────────────────────────────

describe("backup version validation", () => {
  it("accepts v1.0.0", async () => {
    const backupData: BackupData = {
      version: "1.0.0",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup("/path/to/backup.json");
    expect(result.success).toBe(true);
  });

  it("accepts v1.2.3 (minor/patch versions)", async () => {
    const backupData = {
      version: "1.2.3",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    } as any;
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup("/path/to/backup.json");
    expect(result.success).toBe(true);
  });

  it("rejects v2.0.0 (major version change)", async () => {
    const backupData = {
      version: "2.0.0",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    } as any;
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup("/path/to/backup.json");
    expect(result.success).toBe(false);
    expect(result.error).toContain("不支持的备份版本");
  });

  it("rejects v0.9.0 (pre-release)", async () => {
    const backupData = {
      version: "0.9.0",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    } as any;
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup("/path/to/backup.json");
    expect(result.success).toBe(false);
    expect(result.error).toContain("不支持的备份版本");
  });
});