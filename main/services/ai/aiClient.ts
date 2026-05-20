/**
 * AI Client — unified interface to AI providers.
 *
 * This is the primary entry point for all AI calls in the application.
 * Business logic should never call a provider directly; instead it
 * should use getAIClient().send() or getAIClient().ask().
 *
 * Future providers (Claude, OpenAI, local models) can be registered
 * here without changing any business code.
 */

import type {
  AIOptions,
  AIProvider,
  AIProviderInterface,
  AIResponse,
  AIMessage,
  AIStreamChunk,
  AIStreamOptions,
} from "../../../shared/ai/types";
import { AIProviderError } from "./errors";

// ── Module-level state (singleton) ───────────────────────────────────────────

let _currentProvider: AIProvider = "deepseek";
let _clientInstance: AIClient | null = null;

// ── Provider map ─────────────────────────────────────────────────────────────

const providerRegistry = new Map<AIProvider, () => AIProviderInterface>();

/**
 * Register a provider factory for a given provider identifier.
 * This is used to lazily load providers without circular dependencies.
 */
export function registerProvider(
  provider: AIProvider,
  factory: () => AIProviderInterface
): void {
  providerRegistry.set(provider, factory);
}

// ── Default provider registration (DeepSeek) ───────────────────────────────

// ── Provider factories — each maps a provider type to its adapter ─────────

// OpenAI-compatible providers (chat/completions endpoint)
const openaiCompatibleProviders: AIProvider[] = ["deepseek", "openai", "openrouter", "ollama", "azure", "custom"];

for (const provider of openaiCompatibleProviders) {
  registerProvider(provider, () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { deepseekProvider } = require("./providers/deepseekProvider");
    return deepseekProvider as AIProviderInterface;
  });
}

// Anthropic (Claude) — native Messages API
registerProvider("anthropic", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { anthropicProvider } = require("./providers/anthropicProvider");
  return anthropicProvider as AIProviderInterface;
});

// Gemini — native generateContent API
registerProvider("gemini", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { geminiProvider } = require("./providers/geminiProvider");
  return geminiProvider as AIProviderInterface;
});

// ── AIClient class ───────────────────────────────────────────────────────────

export class AIClient {
  private providerId: AIProvider;
  private _providerCache: AIProviderInterface | null = null;

  constructor(provider: AIProvider = "deepseek") {
    this.providerId = provider;
  }

  /** Get the current provider identifier. */
  get provider(): AIProvider {
    return this.providerId;
  }

  /** Get the current provider instance (lazy-loaded). */
  private getProvider(): AIProviderInterface {
    if (!this._providerCache) {
      const factory = providerRegistry.get(this.providerId);
      if (!factory) {
        throw new AIProviderError(
          "PROVIDER_ERROR",
          `未知的 AI 提供商: "${this.providerId}"。可用: ${[...providerRegistry.keys()].join(", ")}`,
        );
      }
      this._providerCache = factory();
    }
    return this._providerCache;
  }

  /**
   * Send a list of messages and get a complete response.
   */
  async send(messages: AIMessage[], options: AIOptions): Promise<AIResponse> {
    return this.getProvider().send(messages, options);
  }

  /**
   * Convenience: send a single user message with optional system prompt.
   */
  async ask(
    userMessage: string,
    options: AIOptions & { systemPrompt?: string }
  ): Promise<AIResponse> {
    const messages: AIMessage[] = [];

    if (options.systemPrompt) {
      messages.push({ role: "system", content: options.systemPrompt });
    }

    messages.push({ role: "user", content: userMessage });

    return this.send(messages, options);
  }

  /**
   * Stream a response (if the provider supports it).
   * Falls back to send() if the provider does not support streaming.
   */
  async *stream(
    messages: AIMessage[],
    options: AIOptions & AIStreamOptions
  ): AsyncIterable<AIStreamChunk> {
    const provider = this.getProvider();
    if (provider.stream) {
      yield* provider.stream(messages, options);
    } else {
      // Fallback: single chunk response
      const result = await provider.send(messages, options);
      yield { content: result.content, done: false };
      yield { content: "", done: true };
    }
  }
}

// ── Singleton management ─────────────────────────────────────────────────────

/**
 * Initialise (or re-initialise) the global AI client with the given provider.
 */
export function initAIClient(provider: AIProvider = "deepseek"): AIClient {
  _currentProvider = provider;
  _clientInstance = new AIClient(provider);
  return _clientInstance;
}

/**
 * Get the global AI client instance.
 * If not yet initialised, creates one with the default provider (DeepSeek).
 */
export function getAIClient(): AIClient {
  if (!_clientInstance) {
    _clientInstance = new AIClient(_currentProvider);
  }
  return _clientInstance;
}

/**
 * Reset the singleton (useful for testing).
 */
export function resetAIClient(): void {
  _clientInstance = null;
  _currentProvider = "deepseek";
}