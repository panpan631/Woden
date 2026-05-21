/**
 * Tests for modelCatalog — AI model option lookup and normalization
 *
 * Phase 2-D-3: Model Switching
 *
 * Covers:
 * - Default model is deepseek-chat
 * - isSupportedModel true for deepseek-chat and deepseek-reasoner
 * - normalizeModel returns default for unknown/null/undefined
 * - getModelOption returns correct option
 */

import { describe, it, expect } from "vitest";
import {
  DEFAULT_AI_MODEL,
  AVAILABLE_AI_MODELS,
  DEEPSEEK_MODELS,
  getModelOption,
  isSupportedModel,
  normalizeModel,
  type AIModelOption,
} from "../shared/ai/modelCatalog";

// ── Interface contracts ──────────────────────────────────────────────────────

describe("AIModelOption interface", () => {
  it("has the correct shape", () => {
    const option: AIModelOption = {
      provider: "deepseek",
      model: "deepseek-chat",
      label: "DeepSeek Chat",
      description: "通用对话模型",
      contextWindow: 64000,
      supportsVision: false,
    };
    expect(option.provider).toBe("deepseek");
    expect(option.model).toBe("deepseek-chat");
    expect(option.label).toBe("DeepSeek Chat");
    expect(option.description).toBe("通用对话模型");
    expect(option.contextWindow).toBe(64000);
    expect(option.supportsVision).toBe(false);
  });
});

// ── Constants ──────────────────────────────────────────────────────────────

describe("DEFAULT_AI_MODEL", () => {
  it("is deepseek-chat", () => {
    expect(DEFAULT_AI_MODEL).toBe("deepseek-chat");
  });
});

describe("AVAILABLE_AI_MODELS", () => {
  it("contains models from all 6 providers (27 total)", () => {
    expect(AVAILABLE_AI_MODELS).toHaveLength(27);
  });

  it("contains deepseek-chat and deepseek-reasoner", () => {
    const models = AVAILABLE_AI_MODELS.map((m) => m.model);
    expect(models).toContain("deepseek-chat");
    expect(models).toContain("deepseek-reasoner");
  });

  it("includes models from all providers", () => {
    const providers = [...new Set(AVAILABLE_AI_MODELS.map((m) => m.provider))];
    expect(providers.sort()).toEqual([
      "anthropic",
      "deepseek",
      "gemini",
      "ollama",
      "openai",
      "openrouter",
    ]);
  });
});

describe("DEEPSEEK_MODELS", () => {
  it("is a subset of AVAILABLE_AI_MODELS (2 models)", () => {
    expect(DEEPSEEK_MODELS).toHaveLength(2);
    expect(AVAILABLE_AI_MODELS).toEqual(
      expect.arrayContaining(DEEPSEEK_MODELS),
    );
  });
});

// ── getModelOption ─────────────────────────────────────────────────────────

describe("getModelOption", () => {
  it("returns option for deepseek-chat", () => {
    const option = getModelOption("deepseek-chat");
    expect(option.model).toBe("deepseek-chat");
    expect(option.provider).toBe("deepseek");
    expect(option.label).toBe("deepseek-chat");
  });

  it("returns option for deepseek-reasoner", () => {
    const option = getModelOption("deepseek-reasoner");
    expect(option.model).toBe("deepseek-reasoner");
    expect(option.provider).toBe("deepseek");
    expect(option.label).toBe("deepseek-reasoner");
  });

  it("falls back to first option for unknown model", () => {
    const option = getModelOption("unknown-model");
    expect(option.model).toBe(DEFAULT_AI_MODEL);
    expect(option).toEqual(AVAILABLE_AI_MODELS[0]);
  });

  it("falls back to first option for empty string", () => {
    const option = getModelOption("");
    expect(option).toEqual(AVAILABLE_AI_MODELS[0]);
  });
});

// ── isSupportedModel ───────────────────────────────────────────────────────

describe("isSupportedModel", () => {
  it("returns true for deepseek-chat", () => {
    expect(isSupportedModel("deepseek-chat")).toBe(true);
  });

  it("returns true for deepseek-reasoner", () => {
    expect(isSupportedModel("deepseek-reasoner")).toBe(true);
  });

  it("returns false for unknown model", () => {
    expect(isSupportedModel("claude-3-opus")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isSupportedModel("")).toBe(false);
  });

  it("is case-sensitive", () => {
    expect(isSupportedModel("DeepSeek-Chat")).toBe(false);
  });
});

// ── normalizeModel ─────────────────────────────────────────────────────────

describe("normalizeModel", () => {
  it("returns deepseek-chat for valid model deepseek-chat", () => {
    expect(normalizeModel("deepseek-chat")).toBe("deepseek-chat");
  });

  it("returns deepseek-reasoner for valid model deepseek-reasoner", () => {
    expect(normalizeModel("deepseek-reasoner")).toBe("deepseek-reasoner");
  });

  it("returns default for unknown model", () => {
    expect(normalizeModel("bogusmodel")).toBe(DEFAULT_AI_MODEL);
  });

  it("returns default for null", () => {
    expect(normalizeModel(null)).toBe(DEFAULT_AI_MODEL);
  });

  it("returns default for undefined", () => {
    expect(normalizeModel(undefined)).toBe(DEFAULT_AI_MODEL);
  });

  it("returns default for empty string", () => {
    expect(normalizeModel("")).toBe(DEFAULT_AI_MODEL);
  });

  it("returns default for whitespace-only string", () => {
    expect(normalizeModel("   ")).toBe(DEFAULT_AI_MODEL);
  });
});