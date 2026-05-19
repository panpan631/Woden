/**
 * Model Pricing — cost per 1,000 tokens for supported AI models.
 *
 * Phase 2-D-2: Token and Cost Tracking
 *
 * Prices are in USD per 1K tokens.
 * Source: official pricing as of 2026-05.
 *
 * Extend this map as new models are supported.
 */

export interface ModelPricingEntry {
  input: number;  // USD per 1K input tokens
  output: number; // USD per 1K output tokens
}

/** Default pricing map for known models. */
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

/** Default fallback pricing when model is not recognized. */
export const DEFAULT_PRICING: ModelPricingEntry = {
  input: 0.001,
  output: 0.002,
};

/**
 * Get the pricing entry for a given model.
 * Falls back to DEFAULT_PRICING if the model is not in the map.
 */
export function getModelPricing(model: string): ModelPricingEntry {
  return MODEL_PRICING[model] ?? DEFAULT_PRICING;
}

/**
 * Calculate the total cost for a given number of tokens and model.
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
