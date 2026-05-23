/**
 * Tests for shared/ai/contextBuilder.ts — buildWorkspaceContext()
 */

import { describe, it, expect, vi } from "vitest";
import { buildWorkspaceContext } from "../shared/ai/contextBuilder";
import type { Workspace, VaultItem } from "../shared/types";

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: 1,
    name: "客户门户",
    description: "React + Electron 项目",
    projectFolder: "C:\\Projects\\ClientPortal",
    openProjectFolderOnLaunch: true,
    commands: ["npm run dev", "npm run build"],
    urls: ["https://github.com/example/client-portal", "https://linear.app/example"],
    files: ["C:\\docs\\PRD.docx", "C:\\docs\\数据模板.xlsx"],
    aiContext: "使用 TypeScript strict mode，禁止 any。",
    tools: [
      { id: "t1", name: "VS Code", type: "app", target: "C:\\Program Files\\VS Code\\Code.exe", createdAt: "" },
      { id: "t2", name: "Chrome", type: "app", target: "C:\\Program Files\\Chrome\\chrome.exe", createdAt: "" },
      { id: "t3", name: "Git Bash", type: "app", target: "C:\\Program Files\\Git\\git-bash.exe", createdAt: "" }
    ],
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-06-01T00:00:00.000Z",
    ...overrides
  };
}

function makeVaultItems(overrides: Partial<VaultItem>[] = []): VaultItem[] {
  const defaults: VaultItem[] = [
    {
      id: "v1",
      title: "Electron 最佳实践",
      type: "file",
      pathOrUrl: "C:\\vault\\electron-best-practices.md",
      tags: ["electron", "best-practice"],
      extractedText: "Always use contextBridge for IPC. Never enable nodeIntegration in renderer.",
      createdAt: "",
      updatedAt: ""
    },
    {
      id: "v2",
      title: "DeepSeek API 文档",
      type: "url",
      pathOrUrl: "https://platform.deepseek.com/api-docs",
      tags: ["ai", "api"],
      extractedText: "DeepSeek API supports streaming, function calling, and context caching.",
      createdAt: "",
      updatedAt: ""
    }
  ];
  return defaults.map((d, i) => ({ ...d, ...(overrides[i] ?? {}) }));
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("buildWorkspaceContext()", () => {
  it("includes workspace name and description", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toContain("客户门户");
    expect(result.prompt).toContain("React + Electron 项目");
  });

  it("includes project path section", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toContain("C:\\Projects\\ClientPortal");
  });

  it("includes startup URLs section", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toContain("https://github.com/example/client-portal");
    expect(result.prompt).toContain("https://linear.app/example");
  });

  it("includes attached files section", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toContain("PRD.docx");
    expect(result.prompt).toContain("数据模板.xlsx");
  });

  it("includes local tools section", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toContain("VS Code");
    expect(result.prompt).toContain("Chrome");
    expect(result.prompt).toContain("Git Bash");
  });

  it("includes user-entered AI context", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toContain("使用 TypeScript strict mode，禁止 any。");
  });

  it("includes related Knowledge Vault documents when provided", () => {
    const ws = makeWorkspace();
    const vaultItems = makeVaultItems();
    const result = buildWorkspaceContext(ws, { vaultItems });

    expect(result.prompt).toContain("【知识库引用】");
    expect(result.prompt).toContain("作为当前对话背景参考");
    expect(result.prompt).toContain("不要过度信任");
    expect(result.prompt).toContain("Electron 最佳实践");
    expect(result.prompt).toContain("DeepSeek API 文档");
    // Verify numbered format
    expect(result.prompt).toContain("1. 标题：Electron 最佳实践");
    expect(result.prompt).toContain("2. 标题：DeepSeek API 文档");
  });

  it("omits Knowledge Vault section when vaultItems is empty", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws, { vaultItems: [] });

    expect(result.prompt).not.toContain("Electron 最佳实践");
  });

  it("omits Knowledge Vault section when not provided", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).not.toContain("Electron 最佳实践");
  });

  it("is deterministic (same input = same output)", () => {
    const ws = makeWorkspace();
    const a = buildWorkspaceContext(ws);
    const b = buildWorkspaceContext(ws);

    expect(a.prompt).toBe(b.prompt);
    expect(a.sections).toEqual(b.sections);
  });

  it("returns per-section breakdown", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.sections).toBeInstanceOf(Array);
    expect(result.sections.length).toBeGreaterThanOrEqual(6);

    const sectionNames = result.sections.map((s) => s.name);
    expect(sectionNames).toContain("基本信息");
    expect(sectionNames).toContain("关联链接");
    expect(sectionNames).toContain("关联文件");
    expect(sectionNames).toContain("本地工具");
    expect(sectionNames).toContain("AI 上下文");
  });

  it("estimates tokens (chars / 4)", () => {
    const ws = makeWorkspace();
    const result = buildWorkspaceContext(ws);

    expect(result.estimatedTokens).toBeGreaterThan(0);
    expect(result.estimatedTokens).toBeLessThanOrEqual(Math.ceil(result.prompt.length / 4));
  });

  it("truncates total prompt when maxTokens is specified", () => {
    const ws = makeWorkspace();
    // Add a lot of AI context to exceed a small token limit
    const wsWithLongContext = makeWorkspace({
      aiContext: "A".repeat(4000)
    });
    const result = buildWorkspaceContext(wsWithLongContext, { maxTokens: 100 });

    // Should still be a complete prompt
    expect(result.prompt.length).toBeGreaterThan(0);
    // Should be truncated
    expect(result.estimatedTokens).toBeLessThanOrEqual(150); // allow some slack
  });

  it("handles empty workspace gracefully", () => {
    const ws = makeWorkspace({
      name: "",
      description: "",
      projectFolder: "",
      urls: [],
      files: [],
      aiContext: "",
      tools: []
    });
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toBeTruthy();
    expect(result.prompt.length).toBeGreaterThan(0);
  });

  it("uses vaultItems from options if provided (backward compat)", () => {
    const ws = makeWorkspace();
    const items: VaultItem[] = [
      {
        id: "v3",
        title: "Test Doc",
        type: "file",
        pathOrUrl: "/test.md",
        tags: [],
        extractedText: "This is a test document.",
        createdAt: "",
        updatedAt: ""
      }
    ];

    const result = buildWorkspaceContext(ws, { vaultItems: items });
    expect(result.prompt).toContain("Test Doc");
    expect(result.prompt).toContain("This is a test document.");
    // Verify new format header present
    expect(result.prompt).toContain("【知识库引用】");
    expect(result.prompt).toContain("1. 标题：Test Doc");
  });

  it("caps vault item excerpt at 500 characters", () => {
    const ws = makeWorkspace();
    const longText = "A".repeat(1000);
    const items: VaultItem[] = [
      {
        id: "v4",
        title: "Long Doc",
        type: "note",
        pathOrUrl: "",
        tags: [],
        extractedText: longText,
        createdAt: "",
        updatedAt: ""
      }
    ];

    const result = buildWorkspaceContext(ws, { vaultItems: items });
    // The full 1000 chars should NOT appear
    expect(result.prompt).not.toContain(longText);
    // The truncated 500 chars SHOULD appear
    expect(result.prompt).toContain("A".repeat(500));
  });

  it("uses Chinese type labels in vault section", () => {
    const ws = makeWorkspace();
    const items: VaultItem[] = [
      {
        id: "v5",
        title: "My Note",
        type: "note",
        pathOrUrl: "",
        tags: [],
        extractedText: "Content",
        createdAt: "",
        updatedAt: ""
      }
    ];

    const result = buildWorkspaceContext(ws, { vaultItems: items });
    expect(result.prompt).toContain("类型：笔记");
  });

  it("caps vault items to max 5 in buildVaultSection", () => {
    const ws = makeWorkspace();
    const items: VaultItem[] = Array.from({ length: 8 }, (_, i) => ({
      id: `v${i}`,
      title: `Item ${i + 1}`,
      type: "note" as const,
      pathOrUrl: "",
      tags: [],
      extractedText: `Content ${i + 1}`,
      createdAt: "",
      updatedAt: ""
    }));

    const result = buildWorkspaceContext(ws, { vaultItems: items });
    // Items 1-5 should appear
    expect(result.prompt).toContain("1. 标题：Item 1");
    expect(result.prompt).toContain("5. 标题：Item 5");
    // Items 6-8 should NOT appear
    expect(result.prompt).not.toContain("6. 标题：Item 6");
    expect(result.prompt).not.toContain("7. 标题：Item 7");
    expect(result.prompt).not.toContain("8. 标题：Item 8");
  });

  it("handles URLs with filenames by showing display name", () => {
    const ws = makeWorkspace({
      files: ["C:\\path\\with\\spaces\\my file.pdf"]
    });
    const result = buildWorkspaceContext(ws);

    expect(result.prompt).toContain("my file.pdf");
  });
});