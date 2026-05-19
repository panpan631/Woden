/**
 * Tests for costCalculator — pure functions for token cost estimation and formatting
 *
 * Phase 2-D-2: Token and Cost Tracking
 *
 * Covers:
 * - calculateCost with various inputs
 * - formatTokenCount
 * - formatCost
 * - null/undefined handling
 */

import { describe, it, expect } from "vitest";
import { calculateCost, formatTokenCount, formatCost } from "../shared/ai/costCalculator";

// ── calculateCost ───────────────────────────────────────────────────────────

describe("calculateCost", () => {
  const deepseekPricing = {
    inputPricePerMillionTokens: 0.14,
    outputPricePerMillionTokens: 0.28,
  };

  it("calculates correct DeepSeek cost for non-zero usage", () => {
    const cost = calculateCost(
      { promptTokens: 1000, completionTokens: 500, totalTokens: 1500 },
      deepseekPricing
    );
    // (1000 / 1_000_000) * 0.14 + (500 / 1_000_000) * 0.28 = 0.00014 + 0.00014 = 0.00028
    expect(cost).toBe(0.00028);
  });

  it("returns 0 for zero tokens", () => {
    const cost = calculateCost(
      { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      deepseekPricing
    );
    expect(cost).toBe(0);
  });

  it("returns null for null usage input", () => {
    const cost = calculateCost(null, deepseekPricing);
    expect(cost).toBeNull();
  });

  it("handles null prompt tokens as 0", () => {
    const cost = calculateCost(
      { promptTokens: null, completionTokens: 500, totalTokens: null },
      deepseekPricing
    );
    // (0 / 1_000_000) * 0.14 + (500 / 1_000_000) * 0.28 = 0 + 0.00014 = 0.00014
    expect(cost).toBe(0.00014);
  });

  it("handles null completion tokens as 0", () => {
    const cost = calculateCost(
      { promptTokens: 1000, completionTokens: null, totalTokens: null },
      deepseekPricing
    );
    // (1000 / 1_000_000) * 0.14 + (0 / 1_000_000) * 0.28 = 0.00014 + 0 = 0.00014
    expect(cost).toBe(0.00014);
  });

  it("handles all null fields", () => {
    const cost = calculateCost(
      { promptTokens: null, completionTokens: null, totalTokens: null },
      deepseekPricing
    );
    expect(cost).toBe(0);
  });

  it("rounds cost to 6 decimal places", () => {
    // Use larger numbers to verify 6-decimal rounding precision
    // 12345 prompt + 6789 completion:
    // (12345 / 1_000_000) * 0.14 + (6789 / 1_000_000) * 0.28
    // = 0.0017283 + 0.00190092 = 0.00362922
    const cost = calculateCost(
      { promptTokens: 12345, completionTokens: 6789, totalTokens: 19134 },
      deepseekPricing
    );
    expect(cost).toBe(0.003629);
  });

  it("works without specifying pricing (uses default)", () => {
    const cost = calculateCost({
      promptTokens: 1000,
      completionTokens: 500,
      totalTokens: 1500,
    });
    // Uses DEFAULT_MODEL_PRICING (0.14/0.28 per million)
    expect(cost).toBe(0.00028);
  });

  it("accepts usage without totalTokens", () => {
    const cost = calculateCost(
      { promptTokens: 2000, completionTokens: 1000 },
      deepseekPricing
    );
    // (2000 / 1_000_000) * 0.14 + (1000 / 1_000_000) * 0.28 = 0.00028 + 0.00028 = 0.00056
    expect(cost).toBe(0.00056);
  });
});

// ── formatTokenCount ───────────────────────────────────────────────────────

describe("formatTokenCount", () => {
  it("formats positive numbers with thousands separator", () => {
    expect(formatTokenCount(1234)).toBe("1,234");
    expect(formatTokenCount(52381)).toBe("52,381");
    expect(formatTokenCount(1000000)).toBe("1,000,000");
  });

  it("returns '0' for 0", () => {
    expect(formatTokenCount(0)).toBe("0");
  });

  it("returns '0' for null", () => {
    expect(formatTokenCount(null)).toBe("0");
  });

  it("returns '0' for undefined", () => {
    expect(formatTokenCount(undefined)).toBe("0");
  });

  it("formats small numbers correctly", () => {
    expect(formatTokenCount(1)).toBe("1");
    expect(formatTokenCount(999)).toBe("999");
  });
});

// ── formatCost ─────────────────────────────────────────────────────────────

describe("formatCost", () => {
  it("formats cost with 6 decimal places", () => {
    expect(formatCost(0.002145)).toBe("$0.002145");
    expect(formatCost(0.0874)).toBe("$0.087400");
  });

  it("formats zero cost", () => {
    expect(formatCost(0)).toBe("$0.000000");
  });

  it("returns '$0.000000' for null", () => {
    expect(formatCost(null)).toBe("$0.000000");
  });

  it("returns '$0.000000' for undefined", () => {
    expect(formatCost(undefined)).toBe("$0.000000");
  });

  it("formats very small costs", () => {
    expect(formatCost(0.00000042)).toBe("$0.000000");
    expect(formatCost(0.000001)).toBe("$0.000001");
  });

  it("formats large costs", () => {
    expect(formatCost(1.5)).toBe("$1.500000");
    expect(formatCost(100.123456)).toBe("$100.123456");
  });
});
