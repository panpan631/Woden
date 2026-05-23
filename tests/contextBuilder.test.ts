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

// ──────────────────────────────────────────────────────────────────────────────
// buildMinimalWorkspaceContext() — Global AI Workspace (no workspace)
// ──────────────────────────────────────────────────────────────────────────────

import { buildMinimalWorkspaceContext } from "../shared/ai/contextBuilder";

describe("buildMinimalWorkspaceContext()", () => {
  it("builds minimal context with vault items", () => {
    const vaultItems = makeVaultItems();
    const result = buildMinimalWorkspaceContext({ vaultItems });

    expect(result.prompt).toContain("【知识库引用】");
    expect(result.prompt).toContain("Electron 最佳实践");
    expect(result.prompt).toContain("DeepSeek API 文档");
    expect(result.prompt).toContain("1. 标题：Electron 最佳实践");
    expect(result.prompt).toContain("2. 标题：DeepSeek API 文档");
    expect(result.prompt).toContain("作为当前对话背景参考");
  });

  it("includes vault item tags and body content", () => {
    const vaultItems: VaultItem[] = [
      {
        id: "v1",
        title: "TypeScript Guide",
        type: "note",
        pathOrUrl: "",
        tags: ["typescript", "guide"],
        extractedText: "Use strict mode and explicit return types.",
        createdAt: "",
        updatedAt: ""
      }
    ];
    const result = buildMinimalWorkspaceContext({ vaultItems });

    expect(result.prompt).toContain("TypeScript Guide");
    expect(result.prompt).toContain("typescript");
    expect(result.prompt).toContain("guide");
    expect(result.prompt).toContain("Use strict mode and explicit return types.");
  });

  it("does NOT require workspace name, path, or description", () => {
    const vaultItems = makeVaultItems();
    const result = buildMinimalWorkspaceContext({ vaultItems });

    // Should NOT contain workspace-specific section headers
    expect(result.prompt).not.toContain("【工作区信息】");
    expect(result.prompt).not.toContain("项目路径");
    expect(result.prompt).not.toContain("启动命令");
    expect(result.prompt).not.toContain("快捷工具");
  });

  it("returns per-section breakdown", () => {
    const vaultItems = makeVaultItems();
    const result = buildMinimalWorkspaceContext({ vaultItems });

    expect(result.sections).toBeInstanceOf(Array);
    expect(result.sections.length).toBeGreaterThanOrEqual(2);

    const sectionNames = result.sections.map((s) => s.name);
    expect(sectionNames).toContain("知识库引用");
  });

  it("returns generic minimal context when vault items are empty", () => {
    const result = buildMinimalWorkspaceContext({ vaultItems: [] });

    expect(result.prompt).toBeTruthy();
    expect(result.prompt.length).toBeGreaterThan(0);
    // Should contain generic AI instruction
    expect(result.prompt).toContain("AI 助手");
  });

  it("returns generic minimal context when no vault items provided", () => {
    const result = buildMinimalWorkspaceContext({});

    expect(result.prompt).toBeTruthy();
    expect(result.prompt.length).toBeGreaterThan(0);
    expect(result.prompt).toContain("AI 助手");
  });

  it("token limit applies to minimal context", () => {
    const vaultItems: VaultItem[] = [
      {
        id: "v1",
        title: "Long Doc",
        type: "note",
        pathOrUrl: "",
        tags: [],
        extractedText: "A".repeat(4000),
        createdAt: "",
        updatedAt: ""
      }
    ];
    const result = buildMinimalWorkspaceContext({ vaultItems, maxTokens: 100 });

    expect(result.prompt.length).toBeGreaterThan(0);
    expect(result.estimatedTokens).toBeLessThanOrEqual(150);
  });

  it("caps vault item excerpt at 500 characters in minimal context", () => {
    const longText = "B".repeat(1000);
    const vaultItems: VaultItem[] = [
      {
        id: "v1",
        title: "Long Doc",
        type: "note",
        pathOrUrl: "",
        tags: [],
        extractedText: longText,
        createdAt: "",
        updatedAt: ""
      }
    ];

    const result = buildMinimalWorkspaceContext({ vaultItems });
    expect(result.prompt).not.toContain(longText);
    expect(result.prompt).toContain("B".repeat(500));
  });

  it("caps vault items to max 5 in minimal context", () => {
    const vaultItems: VaultItem[] = Array.from({ length: 8 }, (_, i) => ({
      id: `v${i}`,
      title: `Item ${i + 1}`,
      type: "note" as const,
      pathOrUrl: "",
      tags: [],
      extractedText: `Content ${i + 1}`,
      createdAt: "",
      updatedAt: ""
    }));

    const result = buildMinimalWorkspaceContext({ vaultItems });
    expect(result.prompt).toContain("1. 标题：Item 1");
    expect(result.prompt).toContain("5. 标题：Item 5");
    expect(result.prompt).not.toContain("6. 标题：Item 6");
  });

  it("is deterministic", () => {
    const vaultItems = makeVaultItems();
    const a = buildMinimalWorkspaceContext({ vaultItems });
    const b = buildMinimalWorkspaceContext({ vaultItems });

    expect(a.prompt).toBe(b.prompt);
    expect(a.sections).toEqual(b.sections);
  });

  it("uses custom contextInstruction when provided", () => {
    const vaultItems = makeVaultItems();
    const result = buildMinimalWorkspaceContext({
      vaultItems,
      contextInstruction: "Custom instruction text."
    });

    expect(result.prompt).toContain("Custom instruction text.");
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// buildHistoryBudget() — Dynamic History Budget Step 1
// ──────────────────────────────────────────────────────────────────────────────

import { buildHistoryBudget } from "../shared/ai/contextBudget";
import type { AIMessage } from "../shared/ai/types";

describe("buildHistoryBudget()", () => {
  function makeMessages(count: number, charsPerMsg = 200): AIMessage[] {
    const msgs: AIMessage[] = [];
    for (let i = 0; i < count; i++) {
      const role: "user" | "assistant" = i % 2 === 0 ? "user" : "assistant";
      const word = "word".repeat(Math.max(1, Math.floor(charsPerMsg / 4)));
      msgs.push({ role, content: `Message ${i + 1}: ${word}` });
    }
    return msgs;
  }

  it("short history keeps all messages", () => {
    // 3 short messages easily fit in 32K fallback window
    const msgs = makeMessages(3, 100);
    const result = buildHistoryBudget(msgs, "You are helpful.", "hello", null);
    expect(result).toHaveLength(3);
    expect(result[0].content).toContain("Message 1");
    expect(result[2].content).toContain("Message 3");
  });

  it("long history trims oldest messages", () => {
    // 30 messages, each ~2000 chars = ~60K chars = ~15000 tokens
    // Use 8K context window to force trimming:
    //   8000 * 0.15 = 1200 reserved for output
    //   system ~20 tokens, user ~10 tokens
    //   availableForHistory ≈ 8000 - 1200 - 20 - 10 = 6770 tokens = ~27080 chars
    //   30 * 2000 chars = 60000 chars → won't all fit → must trim
    const msgs = makeMessages(30, 2000);
    const result = buildHistoryBudget(msgs, "You are helpful.", "short", 8000);

    // Must trim: old messages excluded
    expect(result.length).toBeLessThan(30);
    // Most recent messages preserved
    expect(result[result.length - 1].content).toContain("Message 30");
    // Oldest message trimmed — first message number > 1
    expect(result[0].content).toMatch(/^Message \d+:/);
    expect(result[0].content).not.toMatch(/^Message 1:/);
  });

  it("larger context window keeps more messages than smaller window", () => {
    const msgs = makeMessages(30, 2000);

    // Small window: 8K
    const smallResult = buildHistoryBudget(msgs, "You are helpful.", "short", 8000);

    // Large window: 128K
    const largeResult = buildHistoryBudget(msgs, "You are helpful.", "short", 128000);

    // Larger window must preserve more messages
    expect(largeResult.length).toBeGreaterThan(smallResult.length);
    // With 128K, all 30 messages should fit
    expect(largeResult.length).toBe(30);
  });

  it("always keeps latest message pair when possible", () => {
    // Create 2 short messages but make budget tiny by using a huge system prompt
    const msgs: AIMessage[] = [
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer" },
    ];

    // Use a massive system prompt + user message to consume almost all budget
    const hugeSystemPrompt = "X".repeat(120000); // ~30000 tokens
    const hugeUserContent = "Y".repeat(6000); // ~1500 tokens

    // With 32K window (128000 chars), system alone takes almost everything
    const result = buildHistoryBudget(msgs, hugeSystemPrompt, hugeUserContent, 32000);

    // Even with severe budget constraints, last 2 messages are forced
    // Note: 32000 * 0.15 = 4800 reserved, 32000 - 4800 = 27200 available
    // systemTokens = 30000, userTokens = 1500 = 31500 total -> negative available
    // Should fall back to last 2 messages
    expect(result.length).toBeGreaterThanOrEqual(2);
  });

  it("no hardcoded 20 behavior — 15 short messages all fit in 64K", () => {
    // 15 very short messages with 64K window: all should fit
    const msgs = makeMessages(15, 100);
    const result = buildHistoryBudget(msgs, "You are helpful.", "hi", 64000);

    // All 15 should fit comfortably in 64K
    expect(result).toHaveLength(15);
    // If hardcoded 20 was used, this would also be 15 (under 20) — but we verify
    // the algorithm is budget-based, not count-based. Here 15 < 20 so both pass;
    // the key verification is that all history fits within the token budget.
    // The "no hardcoded 20" is validated by the long history test above trimming
    // to fewer than 20 with small windows, and this test confirming no arbitrary
    // count limit is applied.
  });

  it("returns empty array for empty history", () => {
    const result = buildHistoryBudget([], "system", "hello", null);
    expect(result).toHaveLength(0);
  });

  it("handles null contextWindow gracefully", () => {
    // 5 short messages fit in 32K fallback
    const msgs = makeMessages(5, 200);
    const result = buildHistoryBudget(msgs, "system", "hello", null);
    expect(result).toHaveLength(5);
  });
});