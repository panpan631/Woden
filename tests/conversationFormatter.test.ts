/**
 * Tests for conversationFormatter — pure formatting functions.
 *
 * Phase 2-D-4: Conversation Export
 */

import { describe, it, expect } from "vitest";
import {
  formatAsMarkdown,
  formatAsPlainText,
  formatAsJson,
} from "../shared/ai/conversationFormatter";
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
  totalPromptTokens: 150,
  totalCompletionTokens: 300,
  totalTokens: 450,
  totalCostUsd: 0.003,
};

const sampleMessages: AIConversationMessage[] = [
  {
    id: "msg-1",
    conversationId: "conv-1",
    role: "user",
    content: "Hello, how are you?",
    createdAt: "2026-05-20T10:01:00.000Z",
  },
  {
    id: "msg-2",
    conversationId: "conv-1",
    role: "assistant",
    content: "I'm doing great! How can I help you today?",
    createdAt: "2026-05-20T10:01:15.000Z",
    promptTokens: 50,
    completionTokens: 100,
    totalTokens: 150,
    estimatedCostUsd: 0.001,
  },
  {
    id: "msg-3",
    conversationId: "conv-1",
    role: "user",
    content: "What is the meaning of life?",
    createdAt: "2026-05-20T10:02:00.000Z",
  },
  {
    id: "msg-4",
    conversationId: "conv-1",
    role: "assistant",
    content: "42",
    createdAt: "2026-05-20T10:02:10.000Z",
  },
];

const sampleMessagesWithNullUsage: AIConversationMessage[] = [
  {
    id: "msg-5",
    conversationId: "conv-1",
    role: "assistant",
    content: "No usage data available.",
    createdAt: "2026-05-20T10:03:00.000Z",
    promptTokens: null,
    completionTokens: null,
    totalTokens: null,
    estimatedCostUsd: null,
  },
  {
    id: "msg-6",
    conversationId: "conv-1",
    role: "user",
    content: "I see.",
    createdAt: "2026-05-20T10:03:30.000Z",
  },
];

// ── Tests ──────────────────────────────────────────────────────────────────

describe("formatAsMarkdown", () => {
  it("includes title, model, and messages", () => {
    const output = formatAsMarkdown(sampleConversation, sampleMessages);
    expect(output).toContain("# Test Conversation");
    expect(output).toContain("deepseek-chat");
    expect(output).toContain("Hello, how are you?");
    expect(output).toContain("I'm doing great! How can I help you today?");
    expect(output).toContain("What is the meaning of life?");
    expect(output).toContain("42");
    expect(output).toContain("用户");
    expect(output).toContain("助手");
  });

  it("includes export timestamp", () => {
    const output = formatAsMarkdown(sampleConversation, sampleMessages);
    expect(output).toContain("导出时间");
  });

  it("includes token and cost when available", () => {
    const output = formatAsMarkdown(sampleConversation, sampleMessages);
    expect(output).toContain("150 tokens");
    expect(output).toContain("$0.001");
  });

  it("hides token/cost when null", () => {
    const output = formatAsMarkdown(sampleConversation, sampleMessagesWithNullUsage);
    expect(output).not.toContain("tokens");
    expect(output).not.toContain("$0.001");

    // Should still include messages content
    expect(output).toContain("No usage data available.");
    expect(output).toContain("I see.");
  });

  it("handles empty conversation", () => {
    const output = formatAsMarkdown(sampleConversation, []);
    expect(output).toContain("# Test Conversation");
    expect(output).toContain("deepseek-chat");
    expect(output).not.toContain("用户");
    expect(output).not.toContain("助手");
  });
});

describe("formatAsPlainText", () => {
  it("has no markdown symbols", () => {
    const output = formatAsPlainText(sampleConversation, sampleMessages);
    expect(output).not.toContain("#");
    expect(output).not.toContain("**");
    expect(output).not.toContain("```");

    // Should contain message content
    expect(output).toContain("Hello, how are you?");
    expect(output).toContain("I'm doing great! How can I help you today?");
  });

  it("includes title, model, and role labels", () => {
    const output = formatAsPlainText(sampleConversation, sampleMessages);
    expect(output).toContain("Test Conversation");
    expect(output).toContain("deepseek-chat");
    expect(output).toContain("用户");
    expect(output).toContain("助手");
  });

  it("includes export timestamp", () => {
    const output = formatAsPlainText(sampleConversation, sampleMessages);
    expect(output).toContain("导出时间");
  });

  it("handles empty conversation", () => {
    const output = formatAsPlainText(sampleConversation, []);
    expect(output).toContain("Test Conversation");
    expect(output).toContain("deepseek-chat");
    expect(output).not.toContain("用户");
    expect(output).not.toContain("助手");
  });
});

describe("formatAsJson", () => {
  it("produces valid JSON", () => {
    const output = formatAsJson(sampleConversation, sampleMessages);
    expect(() => JSON.parse(output)).not.toThrow();
  });

  it("includes all message fields", () => {
    const output = formatAsJson(sampleConversation, sampleMessages);
    const parsed = JSON.parse(output);

    expect(parsed.title).toBe("Test Conversation");
    expect(parsed.model).toBe("deepseek-chat");
    expect(parsed.exportedAt).toBeDefined();
    expect(Array.isArray(parsed.messages)).toBe(true);
    expect(parsed.messages.length).toBe(4);

    const firstMsg = parsed.messages[0];
    expect(firstMsg.role).toBe("user");
    expect(firstMsg.content).toBe("Hello, how are you?");
    expect(firstMsg.createdAt).toBeDefined();
    expect(firstMsg.promptTokens).toBeNull();
    expect(firstMsg.completionTokens).toBeNull();
    expect(firstMsg.estimatedCostUsd).toBeNull();
  });

  it("includes token usage when available in messages", () => {
    const output = formatAsJson(sampleConversation, sampleMessages);
    const parsed = JSON.parse(output);

    // Assistant message with usage
    const assistantMsg = parsed.messages[1];
    expect(assistantMsg.role).toBe("assistant");
    expect(assistantMsg.promptTokens).toBe(50);
    expect(assistantMsg.completionTokens).toBe(100);
    expect(assistantMsg.totalTokens).toBe(150);
    expect(assistantMsg.estimatedCostUsd).toBe(0.001);
  });

  it("handles empty conversation", () => {
    const output = formatAsJson(sampleConversation, []);
    const parsed = JSON.parse(output);

    expect(parsed.title).toBe("Test Conversation");
    expect(parsed.messages).toEqual([]);
  });
});
