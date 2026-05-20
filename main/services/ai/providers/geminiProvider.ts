/**
 * Google Gemini AI provider implementation.
 *
 * Implements the Gemini generateContent API (v1beta).
 * Docs: https://ai.google.dev/api/generate-content
 */

import type {
  AIMessage,
  AIOptions,
  AIProvider,
  AIProviderInterface,
  AIResponse,
} from "../../../../shared/ai/types.js";
import { AIProviderError } from "../errors.js";

// ── Types for Gemini API responses ────────────────────────────────────────────

interface GeminiContent {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      role: string;
      parts?: Array<{ text: string }>;
    };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
  error?: {
    message: string;
    code: number;
    status: string;
  };
}

interface GeminiStreamChunk {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text: string }>;
    };
    finishReason?: string | null;
  }>;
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
  if (statusCode === 400 && (bodyMessage.toLowerCase().includes("token") || bodyMessage.toLowerCase().includes("context"))) {
    return new AIProviderError("CONTEXT_TOO_LONG", bodyMessage || "上下文过长", statusCode);
  }
  return new AIProviderError("PROVIDER_ERROR", bodyMessage || "Gemini API 返回错误", statusCode);
}

// ── Constants ─────────────────────────────────────────────────────────────────

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com";
const DEFAULT_MODEL = "gemini-2.0-flash";

// ── Helpers ───────────────────────────────────────────────────────────────────

function toGeminiContents(messages: AIMessage[]): { systemInstruction?: { parts: Array<{ text: string }> }; contents: GeminiContent[] } {
  const systemMsg = messages.find((m) => m.role === "system");
  const nonSystem = messages.filter((m) => m.role !== "system");

  const contents: GeminiContent[] = [];
  let lastRole = "";

  for (const msg of nonSystem) {
    const role = msg.role === "assistant" ? "model" : "user";
    const text = msg.content;

    if (role === lastRole) {
      // Merge consecutive same-role messages
      contents[contents.length - 1].parts.push({ text: "\n\n" + text });
    } else {
      contents.push({ role, parts: [{ text }] });
      lastRole = role;
    }
  }

  // Gemini requires first message to be user
  if (contents.length > 0 && contents[0].role !== "user") {
    contents.unshift({ role: "user", parts: [{ text: "(continue)" }] });
  }

  return {
    systemInstruction: systemMsg ? { parts: [{ text: systemMsg.content }] } : undefined,
    contents,
  };
}

function extractTextFromResponse(data: GeminiGenerateResponse): string {
  return data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text)
    .join("") ?? "";
}

// ── Provider implementation ───────────────────────────────────────────────────

export const geminiProvider: AIProviderInterface = {
  provider: "gemini" as AIProvider,

  async send(messages: AIMessage[], options: AIOptions): Promise<AIResponse> {
    const baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, "");
    const model = options.model || DEFAULT_MODEL;
    const { systemInstruction, contents } = toGeminiContents(messages);

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {} as Record<string, unknown>,
    };

    if (systemInstruction) {
      body.systemInstruction = systemInstruction;
    }

    const genConfig = body.generationConfig as Record<string, unknown>;
    if (options.maxTokens !== undefined) genConfig.maxOutputTokens = options.maxTokens;
    if (options.temperature !== undefined) genConfig.temperature = options.temperature;

    try {
      const res = await fetch(
        `${baseUrl}/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": options.apiKey,
          },
          body: JSON.stringify(body),
        },
      );

      if (!res.ok) {
        let errMsg = `HTTP ${res.status}`;
        try {
          const errData = (await res.json()) as GeminiGenerateResponse;
          if (errData.error?.message) errMsg = errData.error.message;
        } catch {
          // ignore
        }
        throw mapError(res.status, errMsg);
      }

      const data = (await res.json()) as GeminiGenerateResponse;
      const content = extractTextFromResponse(data);

      return {
        content,
        model,
        usage: data.usageMetadata
          ? {
              promptTokens: data.usageMetadata.promptTokenCount,
              completionTokens: data.usageMetadata.candidatesTokenCount,
              totalTokens: data.usageMetadata.totalTokenCount,
            }
          : undefined,
      };
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      throw new AIProviderError(
        "PROVIDER_ERROR",
        err instanceof Error ? err.message : "Gemini API 请求失败",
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
    const { systemInstruction, contents } = toGeminiContents(messages);

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {} as Record<string, unknown>,
    };

    if (systemInstruction) {
      body.systemInstruction = systemInstruction;
    }

    const genConfig = body.generationConfig as Record<string, unknown>;
    if (options.maxTokens !== undefined) genConfig.maxOutputTokens = options.maxTokens;
    if (options.temperature !== undefined) genConfig.temperature = options.temperature;

    const res = await fetch(
      `${baseUrl}/v1beta/models/${model}:streamGenerateContent?alt=sse`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": options.apiKey,
        },
        body: JSON.stringify(body),
      },
    );

    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const errData = (await res.json()) as GeminiGenerateResponse;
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
            const chunk = JSON.parse(data) as GeminiStreamChunk;
            const text = chunk.candidates?.[0]?.content?.parts
              ?.map((p) => p.text)
              .join("") ?? "";

            if (text) {
              yield { content: text, done: false };
            }

            if (chunk.candidates?.[0]?.finishReason) {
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