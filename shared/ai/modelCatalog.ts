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

export type AIProviderId = "deepseek" | "openai" | "claude" | "local";

export interface AIModelOption {
  provider: AIProviderId;
  model: string;
  label: string;
  description?: string;
}

export const DEEPSEEK_MODELS: AIModelOption[] = [
  {
    provider: "deepseek",
    model: "deepseek-chat",
    label: "Flash",
    description: "快速通用模型",
  },
  {
    provider: "deepseek",
    model: "deepseek-reasoner",
    label: "Pro",
    description: "深度推理模型",
  },
];

export const AVAILABLE_AI_MODELS: AIModelOption[] = [...DEEPSEEK_MODELS];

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
    ? [{ provider: "deepseek", model, label: model, description: "自定义模型" }]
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
