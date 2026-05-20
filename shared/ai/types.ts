/**
 * AI Provider Abstraction — shared types
 *
 * These types are used across main process AI services and are
 * designed to be framework-agnostic. They do NOT import any
 * Node.js/Electron APIs.
 */

// ── Core message types ────────────────────────────────────────────────────────

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

// ── Options ───────────────────────────────────────────────────────────────────

export interface AIOptions {
  /** API key for the provider */
  apiKey: string;
  /** Base URL override (e.g. for proxies or self-hosted endpoints) */
  baseUrl?: string;
  /** Model identifier (provider-specific) */
  model?: string;
  /** Max output tokens */
  maxTokens?: number;
  /** Temperature (0–2) */
  temperature?: number;
}

export interface AIStreamOptions {
  /** Abort signal for cancellation */
  signal?: AbortSignal;
}

// ── Response types ────────────────────────────────────────────────────────────

export interface AIResponse {
  content: string;
  model?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

/**
 * Token usage information tracked per conversation message.
 * Phase 2-D-2: Token and Cost Tracking
 */
export interface AITokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/**
 * Aggregated token and cost statistics for a conversation.
 */
export interface AIConversationStats {
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalCostUSD: number;
  messageCount: number;
}

export interface AIStreamChunk {
  content: string;
  done: boolean;
}

// ── Error types ───────────────────────────────────────────────────────────────

export type AIErrorCode =
  | "RATE_LIMIT"
  | "CONTEXT_TOO_LONG"
  | "PROVIDER_ERROR"
  | "AUTH_ERROR"
  | "UNKNOWN";

export interface AIErrorInfo {
  code: AIErrorCode;
  message: string;
  statusCode?: number;
}

// ── Provider identification ───────────────────────────────────────────────────

export type AIProvider =
  | "deepseek"
  | "openai"
  | "anthropic"
  | "gemini"
  | "openrouter"
  | "ollama"
  | "azure"
  | "custom";

// ── Provider interface (contract for implementation in main process) ──────────

export interface AIProviderInterface {
  /** Provider identifier */
  readonly provider: AIProvider;

  /**
   * Send a list of messages and get a complete response.
   * Implementations should throw AIProviderError on failures.
   */
  send(messages: AIMessage[], options: AIOptions): Promise<AIResponse>;

  /**
   * Convenience: send a single user message with optional system prompt.
   * Default implementation builds messages and calls send().
   * Providers may override for optimizations (e.g. fast-path models).
   */
  ask(
    userMessage: string,
    options: AIOptions & { systemPrompt?: string }
  ): Promise<AIResponse>;

  /**
   * Optional streaming foundation.
   * Providers that do not support streaming can leave this unimplemented
   * (the client will fall back to send()).
   */
  stream?(
    messages: AIMessage[],
    options: AIOptions & AIStreamOptions
  ): AsyncIterable<AIStreamChunk>;
}
