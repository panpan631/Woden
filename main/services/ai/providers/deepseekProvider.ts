/**
 * DeepSeek AI provider implementation.
 *
 * Uses the existing DeepSeek API endpoint and settings sources.
 * Replaces the old sendDeepSeekMessage() while keeping it as a
 * backward-compatible wrapper.
 */

import type {
  AIMessage,
  AIOptions,
  AIProvider,
  AIProviderInterface,
  AIResponse,
} from "../../../../shared/ai/types.js";
import { AIProviderError } from "../errors.js";

// ── Types for DeepSeek API responses ─────────────────────────────────────────

interface DeepSeekChoice {
  message: {
    role: string;
    content: string;
  };
}

interface DeepSeekChatResponse {
  choices: DeepSeekChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  error?: {
    message: string;
  };
}

// ── Known error code mapping ─────────────────────────────────────────────────

function mapError(statusCode: number, bodyMessage: string): AIProviderError {
  const code = statusCode;
  if (code === 429) {
    return new AIProviderError("RATE_LIMIT", "请求过于频繁，请稍后重试", statusCode);
  }
  if (code === 413 || bodyMessage.toLowerCase().includes("context length") || bodyMessage.toLowerCase().includes("token")) {
    return new AIProviderError("CONTEXT_TOO_LONG", bodyMessage || "上下文过长", statusCode);
  }
  if (code === 401 || code === 403) {
    return new AIProviderError("AUTH_ERROR", bodyMessage || "API Key 无效", statusCode);
  }
  return new AIProviderError("PROVIDER_ERROR", bodyMessage || "DeepSeek API 返回错误", statusCode);
}

// ── Default values ────────────────────────────────────────────────────────────

const DEFAULT_BASE_URL = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-chat";
const MAX_RETRIES = 0; // no retries for now; can be configurable later

// ── Provider implementation ───────────────────────────────────────────────────

export const deepseekProvider: AIProviderInterface = {
  provider: "deepseek" as AIProvider,

  async send(messages: AIMessage[], options: AIOptions): Promise<AIResponse> {
    const baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, "");
    const model = options.model || DEFAULT_MODEL;

    // Build the request payload
    const body: Record<string, unknown> = {
      model,
      messages,
    };
    if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens;
    if (options.temperature !== undefined) body.temperature = options.temperature;

    let lastError: AIProviderError | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${options.apiKey}`,
          },
          body: JSON.stringify(body),
        });

        const data = (await res.json()) as DeepSeekChatResponse;

        if (!res.ok) {
          const errMsg = data.error?.message ?? `HTTP ${res.status}`;
          lastError = mapError(res.status, errMsg);
          if (res.status === 429 && attempt < MAX_RETRIES) {
            // RATE_LIMIT: retry after 1s
            await new Promise((r) => setTimeout(r, 1000));
            continue;
          }
          throw lastError;
        }

        const content = data.choices?.[0]?.message?.content;
        if (typeof content !== "string") {
          throw new AIProviderError("PROVIDER_ERROR", "DeepSeek API 返回了无效的响应格式", res.status);
        }

        return {
          content,
          model: data.choices?.[0]?.message?.role ? model : undefined,
          usage: data.usage
            ? {
                promptTokens: data.usage.prompt_tokens,
                completionTokens: data.usage.completion_tokens,
                totalTokens: data.usage.total_tokens,
              }
            : undefined,
        };
      } catch (err) {
        if (err instanceof AIProviderError) throw err;
        lastError = new AIProviderError(
          "PROVIDER_ERROR",
          err instanceof Error ? err.message : "DeepSeek API 请求失败",
          0
        );
      }
    }

    throw lastError ?? new AIProviderError("UNKNOWN", "DeepSeek API 请求失败", 0);
  },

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
  },

  async *stream(messages: AIMessage[], options: AIOptions) {
    const baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, "");
    const model = options.model || DEFAULT_MODEL;

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
      }),
    });

    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const errData = (await res.json()) as DeepSeekChatResponse;
        if (errData.error?.message) errMsg = errData.error.message;
      } catch {
        // ignore
      }
      throw mapError(res.status, errMsg);
    }

    const reader = res.body?.getReader();
    if (!reader) throw new AIProviderError("PROVIDER_ERROR", "流式响应无法读取", 0);

    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          yield { content: "", done: true } as const;
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;
          const data = trimmed.slice(6);
          if (data === "[DONE]") {
            yield { content: "", done: true } as const;
            return;
          }

          try {
            const parsed = JSON.parse(data) as {
              choices?: Array<{
                delta?: { content?: string };
              }>;
            };
            const content = parsed.choices?.[0]?.delta?.content ?? "";
            if (content) {
              yield { content, done: false } as const;
            }
          } catch {
            // skip malformed JSON lines
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  },
};
