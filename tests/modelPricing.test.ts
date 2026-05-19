/**
 * Tests for modelPricing — pricing configuration and lookup
 *
 * Phase 2-D-2: Token and Cost Tracking
 *
 * Covers:
 * - DEFAULT_MODEL_PRICING values
 * - getModelPricingByProvider returns correct defaults for DeepSeek
 * - getModelPricingByProvider fallback for unknown providers/models
 * - Interface contract
 * - Legacy getModelPricing still works
 */

import { describe, it, expect } from "vitest";
import {
  DEFAULT_MODEL_PRICING,
  getModelPricingByProvider,
  getModelPricing,
  DEFAULT_PRICING,
  type ModelPricing,
  type ModelPricingEntry,
} from "../shared/ai/modelPricing";

// ── Interface contracts ──────────────────────────────────────────────────────

describe("ModelPricingInterface", () => {
  it("has the correct shape for new per-million-token pricing", () => {
    const pricing: ModelPricing = {
      inputPricePerMillionTokens: 0.14,
      outputPricePerMillionTokens: 0.28,
    };
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("has the correct shape for legacy per-1K-token pricing", () => {
    const pricing: ModelPricingEntry = {
      input: 0.00027,
      output: 0.0011,
    };
    expect(pricing.input).toBe(0.00027);
    expect(pricing.output).toBe(0.0011);
  });
});

// ── DEFAULT_MODEL_PRICING ──────────────────────────────────────────────────

describe("DEFAULT_MODEL_PRICING", () => {
  it("uses DeepSeek defaults (0.14 / 0.28 per million)", () => {
    expect(DEFAULT_MODEL_PRICING.inputPricePerMillionTokens).toBe(0.14);
    expect(DEFAULT_MODEL_PRICING.outputPricePerMillionTokens).toBe(0.28);
  });
});

// ── getModelPricingByProvider ──────────────────────────────────────────────

describe("getModelPricingByProvider", () => {
  it("returns deepseek-coder pricing for deepseek + deepseek-coder", () => {
    const pricing = getModelPricingByProvider("deepseek", "deepseek-coder");
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("returns deepseek-chat pricing for deepseek + deepseek-chat", () => {
    const pricing = getModelPricingByProvider("deepseek", "deepseek-chat");
    expect(pricing.inputPricePerMillionTokens).toBe(0.27);
    expect(pricing.outputPricePerMillionTokens).toBe(1.10);
  });

  it("falls back to default pricing for unknown provider", () => {
    const pricing = getModelPricingByProvider("unknown-provider", "some-model");
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("falls back to default pricing for unknown model", () => {
    const pricing = getModelPricingByProvider("deepseek", "unknown-model-v42");
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("falls back to default pricing for null provider", () => {
    const pricing = getModelPricingByProvider(null, "deepseek-coder");
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("falls back to default pricing for undefined provider", () => {
    const pricing = getModelPricingByProvider(undefined, "deepseek-coder");
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("falls back to default pricing for null model", () => {
    const pricing = getModelPricingByProvider("deepseek", null);
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("falls back to default pricing for undefined model", () => {
    const pricing = getModelPricingByProvider("deepseek", undefined);
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });

  it("is case-sensitive for provider key lookup", () => {
    // Only lowercase matches the map; uppercase falls back to default
    const pricing = getModelPricingByProvider("DeepSeek", "deepseek-coder");
    expect(pricing.inputPricePerMillionTokens).toBe(0.14);
    expect(pricing.outputPricePerMillionTokens).toBe(0.28);
  });
});

// ── Legacy getModelPricing ─────────────────────────────────────────────────

describe("getModelPricing (legacy, per-1K tokens)", () => {
  it("returns pricing for known models", () => {
    const pricing = getModelPricing("deepseek-chat");
    expect(pricing.input).toBe(0.00027);
    expect(pricing.output).toBe(0.0011);
  });

  it("falls back to DEFAULT_PRICING for unknown models", () => {
    const pricing = getModelPricing("nonexistent-model");
    expect(pricing.input).toBe(DEFAULT_PRICING.input);
    expect(pricing.output).toBe(DEFAULT_PRICING.output);
  });
});
