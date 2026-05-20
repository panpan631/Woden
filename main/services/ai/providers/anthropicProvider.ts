/**
 * Anthropic (Claude) AI provider implementation.
 *
 * Implements the Anthropic Messages API.
 * Docs: https://docs.anthropic.com/en/api/messages
 */

import type {
  AIMessage,
  AIOptions,
  AIProvider,
  AIProviderInterface,
  AIResponse,
} from "../../../../shared/ai/types.js";
import { AIProviderError } from "../errors.js";

// ── Types for Anthropic API responses ─────────────────────────────────────────

interface AnthropicContentBlock {
  type: "text";
  text: string;
}

interface AnthropicMessageResponse {
  id: string;
  type: "message";
  role: "assistant";
  content: AnthropicContentBlock[];
  model: string;
  usage?: {
    input_tokens: number;
    output_tokens: number;
  };
  error?: {
    type: string;
    message: string;
  };
}

interface AnthropicStreamEvent {
  type: "content_block_delta" | "message_stop" | "error" | "message_start" | "content_block_start" | "ping";
  delta?: {
    type: "text_delta";
    text: string;
  };
  error?: {
    type: string;
    message: string;
  };
}

// ── Error mapping ─────────────────────────────────────────────────────────────

function mapError(statusCode: number, bodyMessage: string): AIProviderError {
  if (statusCode === 429) {
    return new AIProviderError("RATE_LIMIT", "请求过于频繁，请稍后重试", statusCode);
  }
  if (statusCode === 401 || statusCode === 403) {
    return new AIProviderError("AUTH_ERROR", bodyMessage || "API Key 无效", statusCode);
  }
  if (statusCode === 404) {
    return new AIProviderError("PROVIDER_ERROR", bodyMessage || "模型未找到", statusCode);
  }
  if (statusCode === 413 || bodyMessage.toLowerCase().includes("token") || bodyMessage.toLowerCase().includes("context")) {
    return new AIProviderError("CONTEXT_TOO_LONG", bodyMessage || "上下文过长", statusCode);
  }
  return new AIProviderError("PROVIDER_ERROR", bodyMessage || "Anthropic API 返回错误", statusCode);
}

// ── Constants ─────────────────────────────────────────────────────────────────

const DEFAULT_BASE_URL = "https://api.anthropic.com";
const DEFAULT_MODEL = "claude-sonnet-4-20250514";
const ANTHROPIC_VERSION = "2023-06-01";

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractSystemPrompt(messages: AIMessage[]): { systemPrompt?: string; apiMessages: AIMessage[] } {
  // First message with role "system" becomes the system prompt
  const systemMsg = messages.find((m) => m.role === "system");
  const apiMessages = messages.filter((m) => m.role !== "system");

  // Anthropic messages must alternate user/assistant
  // Ensure the first message is "user"
  const merged: AIMessage[] = [];
  let lastRole = "";

  for (const msg of apiMessages) {
    const role = msg.role === "assistant" ? "assistant" : "user";
    if (role === lastRole) {
      // Merge consecutive same-role messages
      merged[merged.length - 1].content += "\n\n" + msg.content;
    } else {
      merged.push({ role, content: msg.content });
      lastRole = role;
    }
  }

  // If first is assistant, prepend a dummy user message
  if (merged.length > 0 && merged[0].role === "assistant") {
    merged.unshift({ role: "user", content: "(continue)" });
  }

  return { systemPrompt: systemMsg?.content, apiMessages: merged };
}

// ── Provider implementation ───────────────────────────────────────────────────

export const anthropicProvider: AIProviderInterface = {
  provider: "anthropic" as AIProvider,

  async send(messages: AIMessage[], options: AIOptions): Promise<AIResponse> {
    const baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, "");
    const model = options.model || DEFAULT_MODEL;
    const { systemPrompt, apiMessages } = extractSystemPrompt(messages);

    const body: Record<string, unknown> = {
      model,
      max_tokens: options.maxTokens ?? 4096,
      messages: apiMessages.map((m) => ({ role: m.role, content: m.content })),
    };

    if (systemPrompt) {
      body.system = systemPrompt;
    }

    if (options.temperature !== undefined) {
      body.temperature = options.temperature;
    }

    try {
      const res = await fetch(`${baseUrl}/v1/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": options.apiKey,
          "anthropic-version": ANTHROPIC_VERSION,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        let errMsg = `HTTP ${res.status}`;
        try {
          const errData = (await res.json()) as AnthropicMessageResponse;
          if (errData.error?.message) errMsg = errData.error.message;
        } catch {
          // ignore parse errors
        }
        throw mapError(res.status, errMsg);
      }

      const data = (await res.json()) as AnthropicMessageResponse;
      const content = data.content
        ?.filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("") ?? "";

      return {
        content,
        model: data.model ?? model,
        usage: data.usage
          ? {
              promptTokens: data.usage.input_tokens,
              completionTokens: data.usage.output_tokens,
              totalTokens: data.usage.input_tokens + data.usage.output_tokens,
            }
          : undefined,
      };
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      throw new AIProviderError(
        "PROVIDER_ERROR",
        err instanceof Error ? err.message : "Anthropic API 请求失败",
        0,
      );
    }
  },

  async ask(
    userMessage: string,
    options: AIOptions & { systemPrompt?: string },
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
    const { systemPrompt, apiMessages } = extractSystemPrompt(messages);

    const body: Record<string, unknown> = {
      model,
      max_tokens: options.maxTokens ?? 4096,
      messages: apiMessages.map((m) => ({ role: m.role, content: m.content })),
      stream: true,
    };

    if (systemPrompt) {
      body.system = systemPrompt;
    }

    if (options.temperature !== undefined) {
      body.temperature = options.temperature;
    }

    const res = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": options.apiKey,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const errData = (await res.json()) as AnthropicMessageResponse;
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
          yield { content: "", done: true };
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;
          const data = trimmed.slice(6);

          try {
            const event = JSON.parse(data) as AnthropicStreamEvent;

            if (event.type === "error") {
              throw new AIProviderError(
                "PROVIDER_ERROR",
                event.error?.message ?? "Anthropic 流式错误",
              );
            }

            if (event.type === "content_block_delta" && event.delta?.text) {
              yield { content: event.delta.text, done: false };
            }

            if (event.type === "message_stop") {
              yield { content: "", done: true };
              return;
            }
          } catch (err) {
            if (err instanceof AIProviderError) throw err;
            // skip malformed SSE lines
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  },
};