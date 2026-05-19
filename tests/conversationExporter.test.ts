/**
 * Tests for conversationExporter — export service.
 *
 * Phase 2-D-4: Conversation Export
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Use vi.hoisted for mocks (hoist-safe) ─────────────────────────────────

const { mockRepository, mockFs } = vi.hoisted(() => {
  const repo = { getConversation: vi.fn(), listMessages: vi.fn() };
  const fs = { writeFile: vi.fn(), mkdir: vi.fn() };
  return { mockRepository: repo, mockFs: fs };
});

// ── Mock imports before static imports ─────────────────────────────────────

vi.mock("../database/aiConversationRepository", () => ({
  AiConversationRepository: vi.fn(() => mockRepository),
}));

vi.mock("node:fs/promises", () => ({
  default: { writeFile: mockFs.writeFile, mkdir: mockFs.mkdir },
  writeFile: mockFs.writeFile,
  mkdir: mockFs.mkdir,
}));

vi.mock("node:fs", () => {
  const existsSync = vi.fn(() => true);
  return {
    default: { existsSync },
    existsSync,
  };
});

// ── Static imports ──────────────────────────────────────────────────────────

import { ConversationExporter } from "../main/services/conversationExporter";
import type { AIConversation, AIConversationMessage } from "../shared/types";

// ── Fixtures ────────────────────────────────────────────────────────────────

const sampleConversation: AIConversation = {
  id: "conv-1",
  workspaceId: null,
  title: "Test Conversation",
  model: "deepseek-chat",
  createdAt: "2026-05-20T10:00:00.000Z",
  updatedAt: "2026-05-20T10:30:00.000Z",
  lastOpenedAt: "2026-05-20T10:30:00.000Z",
  totalPromptTokens: 0,
  totalCompletionTokens: 0,
  totalTokens: 0,
  totalCostUsd: 0,
};

const sampleMessages: AIConversationMessage[] = [
  {
    id: "msg-1",
    conversationId: "conv-1",
    role: "user",
    content: "Hello",
    createdAt: "2026-05-20T10:01:00.000Z",
  },
];

// ── Tests ──────────────────────────────────────────────────────────────────

describe("ConversationExporter", () => {
  let exporter: ConversationExporter;

  beforeEach(() => {
    vi.clearAllMocks();

    mockRepository.getConversation.mockResolvedValue(sampleConversation);
    mockRepository.listMessages.mockResolvedValue(sampleMessages);
    mockFs.writeFile.mockResolvedValue(undefined as never);

    exporter = new ConversationExporter(mockRepository as any);
  });

  it("calls formatter with correct data for md format", async () => {
    const result = await exporter.exportConversation("conv-1", "md", "/tmp/export.md");

    expect(mockRepository.getConversation).toHaveBeenCalledWith("conv-1");
    expect(mockRepository.listMessages).toHaveBeenCalledWith("conv-1");
    expect(result.success).toBe(true);
  });

  it("writes file to correct path", async () => {
    const result = await exporter.exportConversation("conv-1", "md", "/tmp/export.md");

    expect(mockFs.writeFile).toHaveBeenCalledWith(
      "/tmp/export.md",
      expect.any(String),
      "utf-8"
    );
    expect(result.success).toBe(true);
    expect(result.filePath).toBe("/tmp/export.md");
  });

  it("writes markdown content for md format", async () => {
    const result = await exporter.exportConversation("conv-1", "md", "/tmp/export.md");

    const writeCall = mockFs.writeFile.mock.calls[0];
    const content = writeCall[1] as string;
    expect(content).toContain("# Test Conversation");
    expect(content).toContain("Hello");
    expect(result.success).toBe(true);
  });

  it("writes plain text for txt format", async () => {
    const result = await exporter.exportConversation("conv-1", "txt", "/tmp/export.txt");

    const writeCall = mockFs.writeFile.mock.calls[0];
    const content = writeCall[1] as string;
    expect(content).not.toContain("#");
    expect(content).toContain("Hello");
    expect(result.success).toBe(true);
  });

  it("writes valid JSON for json format", async () => {
    const result = await exporter.exportConversation("conv-1", "json", "/tmp/export.json");

    const writeCall = mockFs.writeFile.mock.calls[0];
    const content = writeCall[1] as string;
    const parsed = JSON.parse(content);
    expect(parsed.title).toBe("Test Conversation");
    expect(parsed.messages[0].content).toBe("Hello");
    expect(result.success).toBe(true);
  });

  it("returns error on write failure", async () => {
    mockFs.writeFile.mockRejectedValue(new Error("Permission denied"));

    const result = await exporter.exportConversation("conv-1", "md", "/tmp/export.md");

    expect(result.success).toBe(false);
    expect(result.error).toBe("Permission denied");
  });

  it("returns error when conversation not found", async () => {
    mockRepository.getConversation.mockResolvedValue(null);

    const result = await exporter.exportConversation("nonexistent", "md", "/tmp/export.md");

    expect(result.success).toBe(false);
    expect(result.error).toBe("对话未找到");
  });
});
