/**
 * Model Pricing — cost per tokens for supported AI models.
 *
 * Phase 2-D-2: Token and Cost Tracking
 *
 * Prices are in USD.
 * Source: official pricing as of 2026-05.
 *
 * Two interfaces exist for backward compatibility:
 *   - ModelPricingEntry  → per-1K-tokens (legacy)
 *   - ModelPricing       → per-1M-tokens   (preferred for new code)
 *
 * Extend these maps as new models are supported.
 */

// ── Legacy per-1K-tokens interface ───────────────────────────────────────────

export interface ModelPricingEntry {
  input: number;  // USD per 1K input tokens
  output: number; // USD per 1K output tokens
}

/** Legacy default pricing map (per-1K tokens). */
export const MODEL_PRICING: Record<string, ModelPricingEntry> = {
  "deepseek-chat": {
    input: 0.00027,
    output: 0.0011,
  },
  "deepseek-coder": {
    input: 0.00014,
    output: 0.00028,
  },
  "gpt-4o": {
    input: 0.0025,
    output: 0.01,
  },
  "gpt-4o-mini": {
    input: 0.00015,
    output: 0.0006,
  },
  "gpt-4": {
    input: 0.03,
    output: 0.06,
  },
  "gpt-3.5-turbo": {
    input: 0.0005,
    output: 0.0015,
  },
  "claude-3-5-sonnet": {
    input: 0.003,
    output: 0.015,
  },
  "claude-3-haiku": {
    input: 0.00025,
    output: 0.00125,
  },
};

/** Default fallback pricing (per-1K tokens) when model is not recognized. */
export const DEFAULT_PRICING: ModelPricingEntry = {
  input: 0.001,
  output: 0.002,
};

/**
 * Get the pricing entry for a given model (per-1K tokens).
 * Falls back to DEFAULT_PRICING if the model is not in the map.
 */
export function getModelPricing(model: string): ModelPricingEntry {
  return MODEL_PRICING[model] ?? DEFAULT_PRICING;
}

/**
 * Calculate the total cost for a given number of tokens and model (legacy).
 *
 * @param model     The model identifier string
 * @param promptTokens     Number of input (prompt) tokens
 * @param completionTokens Number of output (completion) tokens
 * @returns Total cost in USD
 */
export function calculateCost(
  model: string,
  promptTokens: number | null | undefined,
  completionTokens: number | null | undefined
): number {
  const pricing = getModelPricing(model);
  const input = (promptTokens ?? 0) / 1000;
  const output = (completionTokens ?? 0) / 1000;
  return Number((input * pricing.input + output * pricing.output).toFixed(6));
}

// ── New per-1M-tokens interface (Phase 2-D-2) ────────────────────────────────

/**
 * Model pricing in USD per million tokens.
 * Preferred for new code.
 */
export interface ModelPricing {
  inputPricePerMillionTokens: number;
  outputPricePerMillionTokens: number;
}

/**
 * Default model pricing (per million tokens) for unknown providers/models.
 * Uses DeepSeek default pricing as the baseline.
 */
export const DEFAULT_MODEL_PRICING: ModelPricing = {
  inputPricePerMillionTokens: 0.14,
  outputPricePerMillionTokens: 0.28,
};

/**
 * Known per-million-token pricing for well-known provider+model combos.
 */
const MODEL_PRICING_PER_MILLION: Record<string, ModelPricing> = {
  "deepseek:deepseek-chat": {
    inputPricePerMillionTokens: 0.27,
    outputPricePerMillionTokens: 1.10,
  },
  "deepseek:deepseek-coder": {
    inputPricePerMillionTokens: 0.14,
    outputPricePerMillionTokens: 0.28,
  },
};

/**
 * Get per-million-token pricing by provider + model.
 *
 * @param provider AI provider identifier (e.g. "deepseek", "openai", "anthropic")
 * @param model    Model identifier (e.g. "deepseek-chat", "gpt-4o")
 * @returns ModelPricing entry; falls back to DEFAULT_MODEL_PRICING if not found.
 */
export function getModelPricingByProvider(
  provider: string | null | undefined,
  model: string | null | undefined
): ModelPricing {
  if (!model) return DEFAULT_MODEL_PRICING;
  const key = `${provider ?? "unknown"}:${model}`;
  return MODEL_PRICING_PER_MILLION[key] ?? DEFAULT_MODEL_PRICING;
}
