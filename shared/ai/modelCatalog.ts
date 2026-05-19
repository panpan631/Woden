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
    label: "DeepSeek Chat",
    description: "通用对话模型",
  },
  {
    provider: "deepseek",
    model: "deepseek-reasoner",
    label: "DeepSeek Reasoner",
    description: "推理增强模型",
  },
];

export const AVAILABLE_AI_MODELS: AIModelOption[] = [...DEEPSEEK_MODELS];

export const DEFAULT_AI_MODEL = "deepseek-chat";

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
  if (!model) return DEFAULT_AI_MODEL;
  return isSupportedModel(model) ? model : DEFAULT_AI_MODEL;
}
