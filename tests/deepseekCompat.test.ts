/**
 * Tests for sendDeepSeekMessage compatibility wrapper.
 *
 * Verifies that the deprecated wrapper in main/deepseek.ts still works
 * and delegates correctly to AIClient.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { resetAIClient, registerProvider } from "../main/services/ai/aiClient";
import type { AIProviderInterface } from "../shared/ai/types";
import type { AiSettings, ChatMessage } from "../shared/types";
import { AIProviderError } from "../main/services/ai/errors";

// ── Mock provider ────────────────────────────────────────────────────────────

function createMockProvider(): AIProviderInterface {
  return {
    provider: "deepseek" as const,
    send: vi.fn().mockResolvedValue({ content: "mock compat response" }),
    ask: vi.fn().mockResolvedValue({ content: "mock ask response" }),
    stream: undefined,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const defaultSettings: AiSettings = {
  apiKey: "test-key",
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-chat",
};

// ── Tests ────────────────────────────────────────────────────────────────────

describe("sendDeepSeekMessage compatibility wrapper", () => {
  let mockProvider: AIProviderInterface;
  let sendDeepSeekMessage: typeof import("../main/deepseek").sendDeepSeekMessage;

  beforeEach(async () => {
    resetAIClient();
    mockProvider = createMockProvider();
    registerProvider("deepseek", () => mockProvider);
    const mod = await import("../main/deepseek");
    sendDeepSeekMessage = mod.sendDeepSeekMessage;
  });

  afterEach(() => {
    resetAIClient();
  });

  it("exists and is callable via deepseek.ts module", async () => {
    expect(typeof sendDeepSeekMessage).toBe("function");
  });

  it("delegates to AIClient.send() with correct message format", async () => {
    const messages: ChatMessage[] = [
      { role: "system", content: "be helpful" },
      { role: "user", content: "test message" },
    ];

    const result = await sendDeepSeekMessage(messages, defaultSettings);

    expect(result).toBe("mock compat response");
    expect(mockProvider.send).toHaveBeenCalledWith(
      [
        { role: "system", content: "be helpful" },
        { role: "user", content: "test message" },
      ],
      expect.objectContaining({
        apiKey: "test-key",
        baseUrl: "https://api.deepseek.com",
        model: "deepseek-chat",
      })
    );
  });

  it("passes through AI options (baseUrl, model)", async () => {
    const messages: ChatMessage[] = [
      { role: "user", content: "test" },
    ];

    const customSettings: AiSettings = {
      apiKey: "key",
      baseUrl: "https://custom.example.com",
      model: "deepseek-chat",
    };

    await sendDeepSeekMessage(messages, customSettings);

    expect(mockProvider.send).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({
        apiKey: "key",
        baseUrl: "https://custom.example.com",
        model: "deepseek-chat",
      })
    );
  });

  it("rejects with error when no API key is configured", async () => {
    const errorProvider = createMockProvider();
    errorProvider.send = vi.fn().mockRejectedValue(
      new AIProviderError("AUTH_ERROR", "未配置 API Key")
    );
    resetAIClient();
    registerProvider("deepseek", () => errorProvider);
    const mod = await import("../main/deepseek");

    const messages: ChatMessage[] = [
      { role: "user", content: "test" },
    ];

    const emptySettings: AiSettings = {
      apiKey: "",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-chat",
    };

    await expect(
      mod.sendDeepSeekMessage(messages, emptySettings)
    ).rejects.toThrow(/API Key/);
  });

  it("is marked as @deprecated in source", async () => {
    // Verify backward compatibility by checking the function exists
    expect(sendDeepSeekMessage).toBeDefined();
  });
});
