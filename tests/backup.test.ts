import { describe, it, expect, vi, beforeEach } from "vitest";
import { BackupService } from "../main/services/backupService";
import type { WodenBackupData } from "../shared/backupTypes";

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

const { mockExistsSync } = vi.hoisted(() => ({
  mockExistsSync: vi.fn().mockReturnValue(true),
}));

vi.mock("node:fs", () => ({
  default: { existsSync: mockExistsSync },
  existsSync: mockExistsSync,
}));

function makeRepos() {
  const workspace = {
    id: 1,
    name: "WD开发",
    description: "",
    projectFolder: "C:\\WD",
    openProjectFolderOnLaunch: false,
    commands: [],
    urls: [],
    files: [],
    aiContext: "",
    tools: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const vaultEntry = {
    id: "vault-1",
    title: "提示词",
    type: "note",
    pathOrUrl: "内容",
    tags: [],
    extractedText: "内容",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const conversation = {
    id: "conv-1",
    workspaceId: 1,
    title: "分析",
    model: "deepseek-chat",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    lastOpenedAt: "2026-01-01T00:00:00.000Z",
    totalPromptTokens: 0,
    totalCompletionTokens: 0,
    totalTokens: 0,
    totalCostUsd: 0,
  };
  const skillProject = {
    id: "skill-project-1",
    skillId: "pm_thinking",
    tabLabel: "产品分析",
    modeId: "build",
    formData: "{}",
    aiAnalysis: null,
    lastUsedAt: null,
    completedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const provider = {
    id: "provider-1",
    name: "DeepSeek Pro",
    provider: "deepseek",
    baseUrl: "https://api.deepseek.com",
    apiKey: "secret",
    model: "deepseek-reasoner",
    isActive: true,
    isBuiltIn: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    encryptedApiKey: "enc:encrypted-secret",
  };

  return {
    workspaceRepo: {
      list: vi.fn().mockResolvedValue([workspace]),
      get: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
    },
    vaultRepo: {
      list: vi.fn().mockResolvedValue([vaultEntry]),
      get: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
    },
    conversationRepo: {
      listAllConversations: vi.fn().mockResolvedValue([conversation]),
      listConversations: vi.fn().mockResolvedValue([conversation]),
      listMessages: vi.fn().mockResolvedValue([]),
      getConversation: vi.fn().mockResolvedValue(null),
      deleteConversation: vi.fn().mockResolvedValue(undefined),
      clearAll: vi.fn().mockResolvedValue(undefined),
      updateConversationTitle: vi.fn().mockResolvedValue(undefined),
      updateConversationModel: vi.fn().mockResolvedValue(undefined),
      deleteMessages: vi.fn().mockResolvedValue(undefined),
      addMessage: vi.fn().mockResolvedValue(undefined),
      upsertFromBackup: vi.fn().mockResolvedValue(undefined),
    },
    skillProjectRepo: {
      listProjects: vi.fn().mockReturnValue([skillProject]),
      getProject: vi.fn().mockReturnValue(null),
      createProject: vi.fn().mockReturnValue(skillProject),
      updateProject: vi.fn().mockReturnValue(skillProject),
      clearAll: vi.fn(),
    },
    aiProviderRepo: {
      listProviders: vi.fn().mockReturnValue([provider]),
      createProvider: vi.fn().mockReturnValue(provider),
      clearCustom: vi.fn(),
    },
  };
}

function makeBackup(overrides: Partial<WodenBackupData> = {}): WodenBackupData {
  return {
    version: "9",
    exportedAt: "2026-05-20T00:00:00.000Z",
    exportType: "full",
    data: {
      workspaces: [{
        id: 1,
        name: "WD开发",
        description: "",
        projectFolder: "C:\\WD",
        openProjectFolderOnLaunch: false,
        commands: [],
        urls: [],
        files: [],
        aiContext: "",
        tools: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      }],
      vaultEntries: [{
        id: "vault-1",
        title: "提示词",
        type: "note",
        pathOrUrl: "内容",
        tags: [],
        extractedText: "内容",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      }],
      conversations: [{
        conversation: {
          id: "conv-1",
          workspaceId: 1,
          title: "分析",
          model: "deepseek-chat",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          lastOpenedAt: "2026-01-01T00:00:00.000Z",
          totalPromptTokens: 0,
          totalCompletionTokens: 0,
          totalTokens: 0,
          totalCostUsd: 0,
        },
        messages: [],
      }],
      skillProjects: [{
        id: "skill-project-1",
        skillId: "pm_thinking",
        tabLabel: "产品分析",
        modeId: "build",
        formData: "{}",
        aiAnalysis: null,
        lastUsedAt: null,
        completedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      }],
      aiProviders: [{
        id: "provider-1",
        name: "DeepSeek Pro",
        provider: "deepseek",
        baseUrl: "https://api.deepseek.com",
        apiKey: "",
        model: "deepseek-reasoner",
        isActive: true,
        isBuiltIn: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      }],
    },
    counts: { workspaces: 1, vaultEntries: 1, conversations: 1, skillProjects: 1 },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockExistsSync.mockReturnValue(true);
});

describe("Phase Skill-1.7 backup rules", () => {
  it("全量导出包含所有数据类型", async () => {
    const repos = makeRepos();
    const service = new BackupService(repos.workspaceRepo as any, repos.vaultRepo as any, repos.conversationRepo as any, repos.skillProjectRepo, repos.aiProviderRepo as any);
    await service.exportBackup("C:\\backup\\full.json");
    const payload: WodenBackupData = JSON.parse(mockWriteFile.mock.calls[0][1]);
    expect(payload.data.workspaces).toHaveLength(1);
    expect(payload.data.vaultEntries).toHaveLength(1);
    expect(payload.data.conversations).toHaveLength(1);
    expect(payload.data.skillProjects).toHaveLength(1);
    expect(payload.data.aiProviders).toHaveLength(1);
    expect(payload.data.aiProviders[0].apiKey).toBe("");
  });

  it("导出文件包含版本号和时间戳", async () => {
    const repos = makeRepos();
    const service = new BackupService(repos.workspaceRepo as any, repos.vaultRepo as any, repos.conversationRepo as any, repos.skillProjectRepo, repos.aiProviderRepo as any);
    await service.exportBackup("C:\\backup\\full.json");
    const payload: WodenBackupData = JSON.parse(mockWriteFile.mock.calls[0][1]);
    expect(payload.version).toBe("9");
    expect(payload.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("选择性导出只包含勾选数据", async () => {
    const repos = makeRepos();
    const service = new BackupService(repos.workspaceRepo as any, repos.vaultRepo as any, repos.conversationRepo as any, repos.skillProjectRepo, repos.aiProviderRepo as any);
    await service.exportBackup("C:\\backup\\partial.json", {
      workspaces: true,
      vaultEntries: false,
      conversations: false,
      skillProjects: false,
      aiProviders: false,
    });
    const payload: WodenBackupData = JSON.parse(mockWriteFile.mock.calls[0][1]);
    expect(payload.exportType).toBe("selective");
    expect(payload.data.workspaces).toHaveLength(1);
    expect(payload.data.vaultEntries).toHaveLength(0);
    expect(payload.data.conversations).toHaveLength(0);
    expect(payload.data.skillProjects).toHaveLength(0);
    expect(payload.data.aiProviders).toHaveLength(0);
  });

  it("导入预览显示正确数量", async () => {
    mockReadFile.mockResolvedValue(JSON.stringify(makeBackup()));
    const repos = makeRepos();
    const service = new BackupService(repos.workspaceRepo as any, repos.vaultRepo as any, repos.conversationRepo as any, repos.skillProjectRepo, repos.aiProviderRepo as any);
    const preview = await service.previewImport("C:\\backup\\full.json");
    expect(preview.counts).toEqual({ workspaces: 1, vaultEntries: 1, conversations: 1, skillProjects: 1 });
  });

  it("合并导入不删除现有数据", async () => {
    mockReadFile.mockResolvedValue(JSON.stringify(makeBackup()));
    const repos = makeRepos();
    const service = new BackupService(repos.workspaceRepo as any, repos.vaultRepo as any, repos.conversationRepo as any, repos.skillProjectRepo, repos.aiProviderRepo as any);
    const result = await service.importBackup("C:\\backup\\full.json", "merge");
    expect(result.success).toBe(true);
    expect(repos.skillProjectRepo.clearAll).not.toHaveBeenCalled();
    expect(repos.aiProviderRepo.clearCustom).not.toHaveBeenCalled();
  });

  it("覆盖导入替换现有数据", async () => {
    mockReadFile.mockResolvedValue(JSON.stringify(makeBackup()));
    const repos = makeRepos();
    const service = new BackupService(repos.workspaceRepo as any, repos.vaultRepo as any, repos.conversationRepo as any, repos.skillProjectRepo, repos.aiProviderRepo as any);
    const result = await service.importBackup("C:\\backup\\full.json", "overwrite");
    expect(result.success).toBe(true);
    expect(repos.workspaceRepo.delete).toHaveBeenCalledWith(1);
    expect(repos.vaultRepo.delete).toHaveBeenCalledWith("vault-1");
    expect(repos.conversationRepo.deleteConversation).toHaveBeenCalledWith("conv-1");
    expect(repos.skillProjectRepo.clearAll).toHaveBeenCalledOnce();
    expect(repos.aiProviderRepo.clearCustom).toHaveBeenCalledOnce();
  });
});