/**
 * Model Catalog — defines available AI models and provides utility functions.
 *
 * Phase 2-D-3: Model Switching
 *
 * Rules:
 * - Pure functions only
 * - No Node.js imports
 * - No Electron imports
 * - No React imports
 */

export type AIProviderId = "deepseek" | "openai" | "anthropic" | "gemini" | "openrouter" | "ollama";

export interface AIModelOption {
  provider: AIProviderId;
  model: string;
  label: string;
  description?: string;
  contextWindow: number | null;
  supportsVision: boolean;
}

/** Provider metadata registry */
export interface ProviderMeta {
  id: AIProviderId;
  displayName: string;
  defaultBaseUrl: string;
  defaultModel: string;
  defaultModels: string[];
}

export const PROVIDER_META: Record<AIProviderId, ProviderMeta> = {
  deepseek: {
    id: "deepseek",
    displayName: "DeepSeek",
    defaultBaseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-chat",
    defaultModels: ["deepseek-chat", "deepseek-reasoner"],
  },
  openai: {
    id: "openai",
    displayName: "OpenAI",
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o",
    defaultModels: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o1", "o3-mini"],
  },
  anthropic: {
    id: "anthropic",
    displayName: "Anthropic",
    defaultBaseUrl: "https://api.anthropic.com",
    defaultModel: "claude-sonnet-4-20250514",
    defaultModels: [
      "claude-sonnet-4-20250514",
      "claude-3-5-sonnet-20241022",
      "claude-3-5-haiku-20241022",
      "claude-opus-4-20250514",
    ],
  },
  gemini: {
    id: "gemini",
    displayName: "Gemini",
    defaultBaseUrl: "https://generativelanguage.googleapis.com",
    defaultModel: "gemini-2.0-flash",
    defaultModels: ["gemini-2.0-flash", "gemini-2.0-pro", "gemini-1.5-pro", "gemini-1.5-flash"],
  },
  openrouter: {
    id: "openrouter",
    displayName: "OpenRouter",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o",
    defaultModels: [
      "openai/gpt-4o",
      "openai/gpt-4o-mini",
      "anthropic/claude-sonnet-4-20250514",
      "google/gemini-2.0-flash",
      "deepseek/deepseek-chat",
      "meta-llama/llama-4-maverick",
    ],
  },
  ollama: {
    id: "ollama",
    displayName: "Ollama",
    defaultBaseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3",
    defaultModels: ["llama3", "llama3.2", "mistral", "gemma2", "qwen2.5", "deepseek-r1"],
  },
};

/** Per-model metadata keyed by provider:model */
const MODEL_EXTRA: Record<string, { contextWindow: number | null; supportsVision: boolean; description?: string }> = {
  // DeepSeek
  "deepseek:deepseek-chat": { contextWindow: 64000, supportsVision: false },
  "deepseek:deepseek-reasoner": { contextWindow: 64000, supportsVision: false },
  // OpenAI
  "openai:gpt-4o": { contextWindow: 128000, supportsVision: true },
  "openai:gpt-4o-mini": { contextWindow: 128000, supportsVision: true },
  "openai:gpt-4-turbo": { contextWindow: 128000, supportsVision: true },
  "openai:o1": { contextWindow: 128000, supportsVision: false },
  "openai:o3-mini": { contextWindow: 200000, supportsVision: false },
  // Anthropic
  "anthropic:claude-sonnet-4-20250514": { contextWindow: 200000, supportsVision: true },
  "anthropic:claude-3-5-sonnet-20241022": { contextWindow: 200000, supportsVision: true },
  "anthropic:claude-3-5-haiku-20241022": { contextWindow: 200000, supportsVision: true },
  "anthropic:claude-opus-4-20250514": { contextWindow: 200000, supportsVision: true },
  // Gemini
  "gemini:gemini-2.0-flash": { contextWindow: 1000000, supportsVision: true },
  "gemini:gemini-2.0-pro": { contextWindow: 1000000, supportsVision: true },
  "gemini:gemini-1.5-pro": { contextWindow: 1000000, supportsVision: true },
  "gemini:gemini-1.5-flash": { contextWindow: 1000000, supportsVision: true },
  // OpenRouter
  "openrouter:openai/gpt-4o": { contextWindow: 128000, supportsVision: true },
  "openrouter:openai/gpt-4o-mini": { contextWindow: 128000, supportsVision: true },
  "openrouter:anthropic/claude-sonnet-4-20250514": { contextWindow: 200000, supportsVision: true },
  "openrouter:google/gemini-2.0-flash": { contextWindow: 1000000, supportsVision: true },
  "openrouter:deepseek/deepseek-chat": { contextWindow: 64000, supportsVision: false },
  "openrouter:meta-llama/llama-4-maverick": { contextWindow: null, supportsVision: false },
};

function buildModels(providerId: AIProviderId): AIModelOption[] {
  const meta = PROVIDER_META[providerId];
  return meta.defaultModels.map((model) => {
    const key = `${providerId}:${model}`;
    const extra = MODEL_EXTRA[key];
    return {
      provider: providerId,
      model,
      label: model,
      description: extra?.description,
      contextWindow: extra?.contextWindow ?? null,
      supportsVision: extra?.supportsVision ?? false,
    };
  });
}

export const DEEPSEEK_MODELS: AIModelOption[] = buildModels("deepseek");
export const OPENAI_MODELS: AIModelOption[] = buildModels("openai");
export const ANTHROPIC_MODELS: AIModelOption[] = buildModels("anthropic");
export const GEMINI_MODELS: AIModelOption[] = buildModels("gemini");
export const OPENROUTER_MODELS: AIModelOption[] = buildModels("openrouter");
export const OLLAMA_MODELS: AIModelOption[] = buildModels("ollama");

export const AVAILABLE_AI_MODELS: AIModelOption[] = [
  ...DEEPSEEK_MODELS,
  ...OPENAI_MODELS,
  ...ANTHROPIC_MODELS,
  ...GEMINI_MODELS,
  ...OPENROUTER_MODELS,
  ...OLLAMA_MODELS,
];

export const DEFAULT_AI_MODEL = "deepseek-chat";

const INVALID_CUSTOM_MODEL_NAMES = new Set(["gizmo", "test", "default", "model"]);

export function isValidModelName(model?: string | null): boolean {
  const trimmed = model?.trim();
  if (!trimmed) return false;
  const normalized = trimmed.toLowerCase();
  if (INVALID_CUSTOM_MODEL_NAMES.has(normalized)) return false;
  if (!/^[a-z0-9._:/-]+$/i.test(trimmed)) return false;
  if (/\s/.test(trimmed)) return false;
  return (
    /[-.:/]/.test(trimmed) ||
    /^(deepseek|gpt|claude|qwen|kimi|gemini|llama|mistral|openai|o\d)/i.test(trimmed)
  );
}

/**
 * Returns available models for UI dropdowns.
 * Always includes both DeepSeek built-in models (Flash + Pro).
 * If a custom model is configured that isn't built-in, appends it as well.
 */
export function getAvailableModels(customModel?: string): AIModelOption[] {
  const model = customModel?.trim() ?? "";
  const isCustom = isValidModelName(model) && !DEEPSEEK_MODELS.find((m) => m.model === model);
  const extra: AIModelOption[] = isCustom
    ? [{ provider: "deepseek", model, label: model, description: "自定义模型", contextWindow: null, supportsVision: false }]
    : [];
  return [...DEEPSEEK_MODELS, ...extra];
}

export function getModelOption(model: string): AIModelOption {
  return (
    AVAILABLE_AI_MODELS.find((item) => item.model === model) ??
    AVAILABLE_AI_MODELS[0]
  );
}

export function isSupportedModel(model: string): boolean {
  return AVAILABLE_AI_MODELS.some((item) => item.model === model);
}

export function normalizeModel(model?: string | null): string {
  const trimmed = model?.trim();
  if (!trimmed) return DEFAULT_AI_MODEL;
  return isSupportedModel(trimmed) || isValidModelName(trimmed)
    ? trimmed
    : DEFAULT_AI_MODEL;
}