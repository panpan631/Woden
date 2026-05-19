/**
 * Cost Calculator — pure functions for token cost estimation and formatting
 *
 * Phase 2-D-2: Token and Cost Tracking
 *
 * Pure functions only. No Node.js, Electron, or React imports.
 */

import type { ModelPricing } from "./modelPricing";
import { DEFAULT_MODEL_PRICING } from "./modelPricing";

// ── Cost calculation ─────────────────────────────────────────────────────────

/**
 * Calculate estimated USD cost for a token usage record.
 *
 * @param usage    Token usage (may contain null values)
 * @param pricing  Model pricing entry (per million tokens)
 * @returns Estimated cost in USD, or null if usage is null
 */
export function calculateCost(
  usage: {
    promptTokens: number | null;
    completionTokens: number | null;
    totalTokens?: number | null;
  } | null,
  pricing?: ModelPricing
): number | null {
  if (!usage) return null;

  const p = pricing ?? DEFAULT_MODEL_PRICING;
  const prompt = usage.promptTokens ?? 0;
  const completion = usage.completionTokens ?? 0;

  if (prompt === 0 && completion === 0) return 0;

  const cost =
    (prompt / 1_000_000) * p.inputPricePerMillionTokens +
    (completion / 1_000_000) * p.outputPricePerMillionTokens;

  return roundCost(cost);
}

/**
 * Round cost to 6 decimal places.
 */
function roundCost(cost: number): number {
  return Number(cost.toFixed(6));
}

// ── Formatting ───────────────────────────────────────────────────────────────

/**
 * Format a token count with locale-specific thousands separators.
 *
 * Examples:
 *   formatTokenCount(1234)      -> "1,234"
 *   formatTokenCount(52381)     -> "52,381"
 *   formatTokenCount(0)         -> "0"
 *   formatTokenCount(null)      -> "0"
 *   formatTokenCount(undefined) -> "0"
 */
export function formatTokenCount(
  tokens: number | null | undefined
): string {
  if (tokens == null) return "0";
  return tokens.toLocaleString("en-US");
}

/**
 * Format a USD cost value as a string with exactly 6 decimal places.
 *
 * Examples:
 *   formatCost(0.002145)   -> "$0.002145"
 *   formatCost(0.0874)     -> "$0.087400"
 *   formatCost(0)          -> "$0.000000"
 *   formatCost(null)       -> "$0.000000"
 *   formatCost(undefined)  -> "$0.000000"
 */
export function formatCost(cost: number | null | undefined): string {
  if (cost == null) return "$0.000000";
  return `$${cost.toFixed(6)}`;
}
