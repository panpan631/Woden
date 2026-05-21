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
 *
 * Sprint 2 additions:
 * - overwrite clears workspace-scoped conversations
 * - overwrite clears global conversations
 * - overwrite aborts if auto-backup fails
 * - preview reliability: version, exportedAt, counts
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { BackupService } from "../main/services/backupService";
import type { Workspace, VaultItem, AIConversation, AIConversationMessage } from "../shared/types";
import type { ConversationBackup, WodenBackupData } from "../shared/backupTypes";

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

// ── Mock electron (app.getPath) ──────────────────────────────────────────────

vi.mock("electron", () => ({
  app: {
    getPath: vi.fn().mockReturnValue("C:\\temp"),
    isPackaged: false,
  },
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

/**
 * Build a WodenBackupData payload matching the real version "9" format.
 * This is what the service writes and what readBackupFile returns after normalization.
 */
function makeWodenBackup(overrides: Partial<WodenBackupData> = {}): WodenBackupData {
  return {
    version: "9",
    exportedAt: "2025-01-03T00:00:00.000Z",
    exportType: "full",
    data: {
      workspaces: [sampleWorkspace()],
      vaultEntries: [sampleVaultItem()],
      conversations: [sampleConversationBackup()],
      skillProjects: [],
      aiProviders: [],
    },
    counts: {
      workspaces: 1,
      vaultEntries: 1,
      conversations: 1,
      skillProjects: 0,
    },
    ...overrides,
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
      delete: vi.fn().mockResolvedValue(undefined),
    },
    vaultRepo: {
      list: vi.fn().mockResolvedValue(c.vaultList ?? []),
      get: vi.fn().mockResolvedValue(c.getVaultItem ?? null),
      update: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    },
    conversationRepo: {
      listAllConversations: vi.fn().mockResolvedValue(c.conversationList ?? []),
      listConversations: vi.fn().mockResolvedValue(c.conversationList ?? []),
      listMessages: vi.fn().mockResolvedValue(c.conversationMessages ?? []),
      getConversation: vi.fn().mockResolvedValue(c.getConversation ?? null),
      updateConversationTitle: vi.fn().mockResolvedValue(undefined),
      updateConversationModel: vi.fn().mockResolvedValue(undefined),
      deleteMessages: vi.fn().mockResolvedValue(undefined),
      deleteConversation: vi.fn().mockResolvedValue(undefined),
      addMessage: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
    },
  };
}

// ── Reset all mocks before each test ────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  // Default: existsSync returns true, readFile returns valid WodenBackupData JSON
  mockExistsSync.mockReturnValue(true);
  mockReadFile.mockResolvedValue(JSON.stringify(makeWodenBackup()));
  mockMkdir.mockResolvedValue(undefined);
  mockWriteFile.mockResolvedValue(undefined);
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

    // Verify the written JSON content (real system writes version "9")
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

  beforeEach(() => {
    mockReadFile.mockReset();
    mockExistsSync.mockReset();
    mockExistsSync.mockReturnValue(true);
  });

  it("restores all data from a valid backup file", async () => {
    const wodenData = makeWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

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
    const wodenData = makeWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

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

    // Existing conversation → updateTitle + updateModel + deleteMessages + addMessage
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
    const wodenData = makeWodenBackup({
      data: {
        workspaces: [],
        vaultEntries: [],
        conversations: [],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 0, vaultEntries: 0, conversations: 0, skillProjects: 0 },
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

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
    // Simulate a Woden backup with missing fields in data (normalizeWodenBackup fills them)
    const partial = {
      version: "9",
      exportedAt: "2025-01-03T00:00:00.000Z",
      exportType: "full",
      data: {},
      counts: { workspaces: 0, vaultEntries: 0, conversations: 0, skillProjects: 0 },
    };
    mockReadFile.mockResolvedValue(JSON.stringify(partial));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);
    // normalizeWodenBackup fills missing arrays, so zero counts
    expect(result.success).toBe(true);
    expect(result.stats!.workspaces).toBe(0);
    expect(result.stats!.vaultItems).toBe(0);
    expect(result.stats!.conversations).toBe(0);
  });

  it("restores multiple conversations with varied message counts", async () => {
    const wodenData = makeWodenBackup({
      data: {
        workspaces: [sampleWorkspace()],
        vaultEntries: [sampleVaultItem()],
        conversations: [
          sampleConversationBackup({ id: "c1", title: "Chat 1" }, [
            { content: "First msg" },
            { content: "Second msg", role: "assistant" },
          ]),
          sampleConversationBackup({ id: "c2", title: "Chat 2" }, []),
        ],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 1, vaultEntries: 1, conversations: 2, skillProjects: 0 },
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH);

    expect(repos.conversationRepo.upsertFromBackup).toHaveBeenCalledTimes(2);
    // c1 has 2 messages + c2 has 1 (sampleConversationBackup defaults to 1 message)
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
    const legacyData = {
      version: "2.0.0",
      exportedAt: "2025-01-03T00:00:00.000Z",
      appVersion: "1.0.0",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(legacyData));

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
    const badData = {
      version: "",
      exportedAt: "2025-01-03T00:00:00.000Z",
      appVersion: "1.0.0",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(badData));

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
    const wodenData = makeWodenBackup({
      data: {
        workspaces: [
          sampleWorkspace({ id: 1, name: "Good WS" }),
          sampleWorkspace({ id: 2, name: "Failing WS" }),
        ],
        vaultEntries: [sampleVaultItem()],
        conversations: [sampleConversationBackup()],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 2, vaultEntries: 1, conversations: 1, skillProjects: 0 },
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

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
    const wodenData = makeWodenBackup({
      data: {
        workspaces: [sampleWorkspace()],
        vaultEntries: [
          sampleVaultItem({ id: "v1", title: "Good" }),
          sampleVaultItem({ id: "v2", title: "Failing" }),
        ],
        conversations: [sampleConversationBackup()],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 1, vaultEntries: 2, conversations: 1, skillProjects: 0 },
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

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
    const wodenData = makeWodenBackup({
      data: {
        workspaces: [sampleWorkspace()],
        vaultEntries: [sampleVaultItem()],
        conversations: [
          sampleConversationBackup({ id: "c1", title: "Good" }),
          sampleConversationBackup({ id: "c2", title: "Failing" }),
        ],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 1, vaultEntries: 1, conversations: 2, skillProjects: 0 },
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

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
  it("accepts legacy v1.0.0 (normalized to version 9)", async () => {
    const legacyData = {
      version: "1.0.0",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(legacyData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup("/path/to/backup.json");
    expect(result.success).toBe(true);
  });

  it("accepts legacy v1.2.3 (minor/patch normalized to version 9)", async () => {
    const legacyData = {
      version: "1.2.3",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(legacyData));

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
    const badData = {
      version: "2.0.0",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(badData));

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
    const badData = {
      version: "0.9.0",
      exportedAt: "",
      appVersion: "",
      workspaces: [],
      vaultItems: [],
      conversations: [],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(badData));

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

// ── Sprint 2: Overwrite clearing ─────────────────────────────────────────────

describe("overwrite restore clears all conversations", () => {
  const FILE_PATH = "C:\\backups\\test-backup.json";

  function makeFullWodenBackup(): WodenBackupData {
    return {
      version: "9",
      exportedAt: "2025-01-03T00:00:00.000Z",
      exportType: "full",
      data: {
        workspaces: [
          sampleWorkspace({ id: 1, name: "WS 1" }),
          sampleWorkspace({ id: 2, name: "WS 2" }),
        ],
        vaultEntries: [sampleVaultItem()],
        conversations: [
          sampleConversationBackup({ id: "conv-global", workspaceId: null as any, title: "Global Chat" }),
          sampleConversationBackup({ id: "conv-ws1", workspaceId: 1, title: "WS1 Chat" }),
          sampleConversationBackup({ id: "conv-ws2", workspaceId: 2, title: "WS2 Chat" }),
        ],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 2, vaultEntries: 1, conversations: 3, skillProjects: 0 },
    };
  }

  beforeEach(() => {
    mockReadFile.mockReset();
    mockExistsSync.mockReset();
    mockExistsSync.mockReturnValue(true);
    mockWriteFile.mockReset();
    mockMkdir.mockReset();
  });

  it("clears all conversations including workspace-scoped ones on overwrite", async () => {
    const backupData = makeFullWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    // Simulate: 2 global + 2 workspace-scoped conversations exist before overwrite
    const existingConversations = [
      sampleConversation({ id: "conv-global", workspaceId: null as any, title: "Global Chat" }),
      sampleConversation({ id: "conv-ws1", workspaceId: 1, title: "WS1 Chat" }),
      sampleConversation({ id: "conv-ws2", workspaceId: 2, title: "WS2 Chat" }),
      sampleConversation({ id: "conv-legacy", workspaceId: 3, title: "Orphaned Chat" }),
    ];
    const existingWorkspaces = [
      sampleWorkspace({ id: 1, name: "WS 1" }),
      sampleWorkspace({ id: 2, name: "WS 2" }),
    ];
    const existingVaultItems = [sampleVaultItem()];

    const repos = createMockRepos({
      conversationList: existingConversations,
      workspaceList: existingWorkspaces,
      vaultList: existingVaultItems,
    });

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH, "overwrite");

    expect(result.success).toBe(true);

    // Verify every existing conversation was deleted via deleteConversation
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledTimes(4);
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("conv-global");
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("conv-ws1");
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("conv-ws2");
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("conv-legacy");

    // Workspaces and vault items were also cleared
    expect(repos.workspaceRepo.delete).toHaveBeenCalledTimes(2);
    expect(repos.vaultRepo.delete).toHaveBeenCalledTimes(1);
  });

  it("clears global conversations (workspaceId = null) on overwrite", async () => {
    const backupData = makeFullWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    const existingConversations = [
      sampleConversation({ id: "global-1", workspaceId: null as any, title: "Global One" }),
      sampleConversation({ id: "global-2", workspaceId: null as any, title: "Global Two" }),
    ];

    const repos = createMockRepos({
      conversationList: existingConversations,
    });

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH, "overwrite");
    expect(result.success).toBe(true);

    // Global conversations should be deleted via deleteConversation
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("global-1");
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("global-2");
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledTimes(2);
  });

  it("overwrite aborts if safety backup fails", async () => {
    const backupData = makeFullWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    // Make the safety backup's writeFile fail
    mockWriteFile.mockRejectedValueOnce(new Error("Disk full"));

    const repos = createMockRepos();

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH, "overwrite");

    expect(result.success).toBe(false);
    expect(result.safetyBackupFailed).toBe(true);
    expect(result.error).toContain("覆盖前安全备份失败");
    expect(result.error).toContain("Disk full");

    // The safety backup export calls listAllConversations during data gathering,
    // so it will have been called. But the clearCoreRepositories deleteConversation
    // loop should NOT have been reached.
    expect(repos.conversationRepo.deleteConversation).not.toHaveBeenCalled();
  });

  it("safety backup failure in export path also aborts overwrite", async () => {
    const backupData = makeFullWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    // Make mkdir fail (export path failure)
    mockMkdir.mockRejectedValueOnce(new Error("Permission denied"));

    const repos = createMockRepos();

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH, "overwrite");

    expect(result.success).toBe(false);
    expect(result.safetyBackupFailed).toBe(true);
    expect(result.error).toContain("覆盖前安全备份失败");

    // clearCoreRepositories was never reached
    expect(repos.conversationRepo.deleteConversation).not.toHaveBeenCalled();
  });

  it("skipSafetyBackup bypasses the guardrail and proceeds with overwrite", async () => {
    const backupData = makeFullWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(backupData));

    // Even if writeFile would fail, skipSafetyBackup means safety backup is skipped entirely
    const existingConversations = [
      sampleConversation({ id: "conv-1", workspaceId: 1, title: "WS Chat" }),
    ];

    const repos = createMockRepos({
      conversationList: existingConversations,
    });

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.importBackup(FILE_PATH, { mode: "overwrite", skipSafetyBackup: true });

    expect(result.success).toBe(true);

    // Clearing happened — conversation was deleted
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("conv-1");
  });
});

// ── Sprint 2: Preview reliability ────────────────────────────────────────────

describe("previewImport reliability", () => {
  const FILE_PATH = "C:\\backups\\test-backup.json";

  beforeEach(() => {
    mockReadFile.mockReset();
    mockExistsSync.mockReset();
    mockExistsSync.mockReturnValue(true);
  });

  it("returns counts for all data categories", async () => {
    const wodenData = makeWodenBackup({
      data: {
        workspaces: [sampleWorkspace()],
        vaultEntries: [sampleVaultItem(), sampleVaultItem()],
        conversations: [sampleConversationBackup({ id: "c1" })],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 1, vaultEntries: 2, conversations: 1, skillProjects: 0 },
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const preview = await service.previewImport(FILE_PATH);
    expect(preview.counts.workspaces).toBe(1);
    expect(preview.counts.vaultEntries).toBe(2);
    expect(preview.counts.conversations).toBe(1);
    // Version is always "9" (the real BACKUP_VERSION) after normalization
    expect(preview.version).toBe("9");
  });

  it("handles zero-count preview without confusion", async () => {
    const wodenData = makeWodenBackup({
      data: {
        workspaces: [],
        vaultEntries: [],
        conversations: [],
        skillProjects: [],
        aiProviders: [],
      },
      counts: { workspaces: 0, vaultEntries: 0, conversations: 0, skillProjects: 0 },
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const preview = await service.previewImport(FILE_PATH);
    expect(preview.counts.workspaces).toBe(0);
    expect(preview.counts.vaultEntries).toBe(0);
    expect(preview.counts.conversations).toBe(0);
    // Zero counts should not cause confusion — they are valid
    expect(preview.version).toBeDefined();
    expect(preview.exportedAt).toBeDefined();
  });

  it("includes exportedAt for valid date rendering", async () => {
    const wodenData = makeWodenBackup({
      exportedAt: "2025-06-15T08:30:00.000Z",
    });
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const preview = await service.previewImport(FILE_PATH);
    expect(preview.exportedAt).toBe("2025-06-15T08:30:00.000Z");
    // Valid ISO string should parse without Invalid Date
    expect(new Date(preview.exportedAt).getTime()).not.toBeNaN();
  });

  it("exposes version string for compatibility checks", async () => {
    // All valid backups get normalized to version "9"
    const wodenData = makeWodenBackup();
    mockReadFile.mockResolvedValue(JSON.stringify(wodenData));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const preview = await service.previewImport(FILE_PATH);
    expect(preview.version).toBe("9");
  });
});

// ── Sprint 2: Export UI — confirm exportBackup is callable (service layer) ──

describe("exportBackup wiring for UI", () => {
  it("returns stats suitable for success/failure notice", async () => {
    const repos = createMockRepos({
      workspaceList: [sampleWorkspace()],
      vaultList: [sampleVaultItem()],
      conversationList: [sampleConversation()],
      conversationMessages: [sampleMessage()],
    });

    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.exportBackup("C:\\backups\\export.json");
    expect(result.success).toBe(true);
    // UI can use these for toast: "Exported X workspaces, Y vault items, Z conversations"
    expect(typeof result.stats!.workspaces).toBe("number");
    expect(typeof result.stats!.vaultItems).toBe("number");
    expect(typeof result.stats!.conversations).toBe("number");
  });

  it("returns error for toast on failure", async () => {
    mockWriteFile.mockRejectedValueOnce(new Error("No space left"));

    const repos = createMockRepos();
    const service = new BackupService(
      repos.workspaceRepo as any,
      repos.vaultRepo as any,
      repos.conversationRepo as any,
    );

    const result = await service.exportBackup("C:\\backups\\fail.json");
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});