/**
 * Tests for main/services/ai/aiClient.ts — Unified AI Client
 *
 * Covers: AIClient class, singleton management, provider registry,
 * send(), ask(), stream() delegation.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AIClient, getAIClient, initAIClient, resetAIClient, registerProvider } from "../main/services/ai/aiClient";
import type { AIProviderInterface } from "../shared/ai/types";
import { AIProviderError } from "../main/services/ai/errors";

// ── Mock providers ────────────────────────────────────────────────────────────

function createMockProvider(overrides?: Partial<AIProviderInterface>): AIProviderInterface {
  return {
    provider: "deepseek" as const,
    send: vi.fn().mockResolvedValue({ content: "mock response" }),
    ask: vi.fn().mockResolvedValue({ content: "mock ask response" }),
    stream: vi.fn(),
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("AIClient", () => {
  let mockProvider: AIProviderInterface;

  beforeEach(() => {
    resetAIClient();
    mockProvider = createMockProvider();
    // Register the mock provider
    registerProvider("deepseek", () => mockProvider);
  });

  afterEach(() => {
    resetAIClient();
  });

  describe("constructor", () => {
    it("creates instance with default provider", () => {
      const client = new AIClient();
      expect(client.provider).toBe("deepseek");
    });

    it("creates instance with specified provider", () => {
      registerProvider("custom", () => createMockProvider({ provider: "custom" as const }));
      const client = new AIClient("custom");
      expect(client.provider).toBe("custom");
    });
  });

  describe("send", () => {
    it("delegates to provider.send()", async () => {
      const client = new AIClient();
      const result = await client.send(
        [{ role: "user", content: "hello" }],
        { apiKey: "test-key" }
      );

      expect(mockProvider.send).toHaveBeenCalledWith(
        [{ role: "user", content: "hello" }],
        { apiKey: "test-key" }
      );
      expect(result.content).toBe("mock response");
    });

    it("passes options to provider.send()", async () => {
      const client = new AIClient();
      await client.send(
        [{ role: "system", content: "be helpful" }],
        { apiKey: "key", model: "deepseek-chat", temperature: 0.7, maxTokens: 1000 }
      );

      expect(mockProvider.send).toHaveBeenCalledWith(
        expect.any(Array),
        expect.objectContaining({
          apiKey: "key",
          model: "deepseek-chat",
          temperature: 0.7,
          maxTokens: 1000,
        })
      );
    });
  });

  describe("ask", () => {
    it("sends single user message with optional system prompt", async () => {
      const client = new AIClient();
      const result = await client.ask("tell me a joke", {
        apiKey: "key",
        systemPrompt: "you are a comedian",
      });

      expect(mockProvider.send).toHaveBeenCalledWith(
        [
          { role: "system", content: "you are a comedian" },
          { role: "user", content: "tell me a joke" },
        ],
        expect.objectContaining({ apiKey: "key" })
      );
      expect(result.content).toBe("mock response");
    });

    it("sends without system prompt if not provided", async () => {
      const client = new AIClient();
      await client.ask("hello", { apiKey: "key" });

      expect(mockProvider.send).toHaveBeenCalledWith(
        [{ role: "user", content: "hello" }],
        expect.any(Object)
      );
    });
  });

  describe("stream", () => {
    it("delegates to provider.stream() when supported", async () => {
      const streamProvider = createMockProvider({
        stream: vi.fn().mockReturnValue(
          (async function* () {
            yield { content: "hello", done: false };
            yield { content: " world", done: false };
            yield { content: "", done: true };
          })()
        ),
      });
      registerProvider("deepseek", () => streamProvider);
      const client = new AIClient();

      const chunks: Array<{ content: string; done: boolean }> = [];
      for await (const chunk of client.stream(
        [{ role: "user", content: "hi" }],
        { apiKey: "key" }
      )) {
        chunks.push(chunk);
      }

      expect(chunks).toHaveLength(3);
      expect(chunks[0].content).toBe("hello");
      expect(chunks[2].done).toBe(true);
    });

    it("calls onChunk progressively for each emitted chunk", async () => {
      const streamProvider = createMockProvider({
        stream: vi.fn().mockReturnValue(
          (async function* () {
            yield { content: "chunk1", done: false };
            yield { content: "chunk2", done: false };
            yield { content: "chunk3", done: false };
            yield { content: "", done: true };
          })()
        ),
      });
      registerProvider("deepseek", () => streamProvider);
      const client = new AIClient();

      const onChunk = vi.fn();
      const onDone = vi.fn();
      const onError = vi.fn();

      try {
        for await (const chunk of client.stream(
          [{ role: "user", content: "hi" }],
          { apiKey: "key" }
        )) {
          onChunk(chunk);
          if (chunk.done) onDone(chunk);
        }
      } catch (e) {
        onError(e);
      }

      expect(onChunk).toHaveBeenCalledTimes(4);
      expect(onChunk).toHaveBeenNthCalledWith(1, { content: "chunk1", done: false });
      expect(onChunk).toHaveBeenNthCalledWith(2, { content: "chunk2", done: false });
      expect(onChunk).toHaveBeenNthCalledWith(3, { content: "chunk3", done: false });
      expect(onChunk).toHaveBeenNthCalledWith(4, { content: "", done: true });
    });

    it("calls onDone after last chunk with done:true", async () => {
      const streamProvider = createMockProvider({
        stream: vi.fn().mockReturnValue(
          (async function* () {
            yield { content: "a", done: false };
            yield { content: "b", done: false };
            yield { content: "", done: true };
          })()
        ),
      });
      registerProvider("deepseek", () => streamProvider);
      const client = new AIClient();

      let lastChunk: { content: string; done: boolean } | null = null;
      for await (const chunk of client.stream(
        [{ role: "user", content: "hi" }],
        { apiKey: "key" }
      )) {
        lastChunk = chunk;
      }

      expect(lastChunk).not.toBeNull();
      expect(lastChunk!.done).toBe(true);
    });

    it("respects AbortController signal and stops emitting after abort", async () => {
      const controller = new AbortController();
      const streamProvider = createMockProvider({
        stream: vi.fn().mockImplementation(
          async function* (_messages: unknown, options: { signal?: AbortSignal }) {
            yield { content: "first", done: false };
            // Simulate the provider checking the abort signal
            if (options.signal?.aborted) return;
            yield { content: "second", done: false };
            if (options.signal?.aborted) return;
            yield { content: "", done: true };
          }
        ),
      });
      registerProvider("deepseek", () => streamProvider);
      const client = new AIClient();

      const onChunk = vi.fn();
      const onError = vi.fn();

      let chunkCount = 0;
      try {
        for await (const chunk of client.stream(
          [{ role: "user", content: "hi" }],
          { apiKey: "key", signal: controller.signal }
        )) {
          onChunk(chunk);
          chunkCount++;
          if (chunkCount === 1) {
            controller.abort();
          }
        }
      } catch (e) {
        onError(e);
      }

      // After abort, no more chunks should be emitted
      expect(onChunk).toHaveBeenCalledTimes(1);
      expect(onError).not.toHaveBeenCalled();
    });

    it("falls back to send() when provider has no stream method", async () => {
      const noStreamProvider = createMockProvider({ stream: undefined });
      registerProvider("deepseek", () => noStreamProvider);
      const client = new AIClient();

      const chunks: Array<{ content: string; done: boolean }> = [];
      for await (const chunk of client.stream(
        [{ role: "user", content: "hi" }],
        { apiKey: "key" }
      )) {
        chunks.push(chunk);
      }

      expect(chunks).toHaveLength(2);
      expect(chunks[0].content).toBe("mock response");
      expect(chunks[0].done).toBe(false);
      expect(chunks[1].done).toBe(true);
    });

    it("calls onError with AIProviderError when provider throws", async () => {
      const errorProvider = createMockProvider({
        stream: vi.fn().mockImplementation(
          async function* () {
            throw new AIProviderError("PROVIDER_ERROR", "Provider failed");
          }
        ),
      });
      registerProvider("deepseek", () => errorProvider);
      const client = new AIClient();

      const onChunk = vi.fn();
      let caughtError: unknown = null;

      try {
        for await (const chunk of client.stream(
          [{ role: "user", content: "hi" }],
          { apiKey: "key" }
        )) {
          onChunk(chunk);
        }
      } catch (e) {
        caughtError = e;
      }

      expect(onChunk).not.toHaveBeenCalled();
      expect(caughtError).toBeInstanceOf(AIProviderError);
      expect((caughtError as AIProviderError).code).toBe("PROVIDER_ERROR");
    });
  });

  describe("singleton management", () => {
    it("getAIClient returns a singleton instance", () => {
      const a = getAIClient();
      const b = getAIClient();
      expect(a).toBe(b);
    });

    it("initAIClient reinitialises the singleton", () => {
      const a = getAIClient();
      const b = initAIClient();
      expect(a).not.toBe(b);
    });

    it("resetAIClient clears the singleton", () => {
      const a = getAIClient();
      resetAIClient();
      const b = getAIClient();
      expect(a).not.toBe(b);
    });

    it("getAIClient returns new instance after reset", () => {
      const a = getAIClient();
      resetAIClient();
      const b = getAIClient();
      expect(b).toBeInstanceOf(AIClient);
      expect(a).not.toBe(b);
    });
  });

  describe("provider registration", () => {
    it("registerProvider stores factory for later use", () => {
      const customProvider = createMockProvider({ provider: "custom" as const });
      registerProvider("custom", () => customProvider);

      // Should not throw
      const client = new AIClient("custom");
      expect(client.provider).toBe("custom");
    });

    it("throws on unknown provider", async () => {
      const client = new AIClient("nonexistent" as "deepseek");
      // Access the provider by calling send
      await expect(
        client.send([{ role: "user", content: "test" }], { apiKey: "key" })
      ).rejects.toThrow(/未知的 AI 提供商/);
    });
  });
});
