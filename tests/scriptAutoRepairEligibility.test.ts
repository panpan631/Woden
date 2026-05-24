/**
 * Script Auto-Repair Eligibility v0 — Unit Tests
 *
 * Covers all seven error types from the eligibility rules:
 *   syntax_error    → eligible: true
 *   module_not_found → eligible: true
 *   import_error    → eligible: true
 *   path_error      → eligible: true
 *   file_not_found  → eligible: false
 *   permission_error → eligible: false
 *   unknown_error   → eligible: false
 *
 * Also tests the reason-returning helper getAutoRepairEligibility()
 * and edge cases like null/undefined classification (via unknown_error).
 */
import { describe, it, expect } from "vitest";
import {
  isAutoRepairEligible,
  getAutoRepairEligibility,
} from "../shared/scriptAutoRepairEligibility";
import { classifyScriptError } from "../shared/scriptErrorClassifier";

describe("isAutoRepairEligible", () => {
  // ── Eligible types ──────────────────────────────────────────────────

  describe("eligible types", () => {
    it("syntax_error → eligible true", () => {
      const classification = classifyScriptError("SyntaxError: invalid syntax");
      expect(isAutoRepairEligible(classification)).toBe(true);
    });

    it("module_not_found → eligible true", () => {
      const classification = classifyScriptError(
        "ModuleNotFoundError: No module named 'pandas'"
      );
      expect(isAutoRepairEligible(classification)).toBe(true);
    });

    it("import_error → eligible true", () => {
      const classification = classifyScriptError(
        "ImportError: cannot import name 'SomeClass'"
      );
      expect(isAutoRepairEligible(classification)).toBe(true);
    });

    it("path_error → eligible true", () => {
      const classification = classifyScriptError(
        "路径不存在：C:\\missing"
      );
      expect(isAutoRepairEligible(classification)).toBe(true);
    });
  });

  // ── Not eligible types ──────────────────────────────────────────────

  describe("not eligible types", () => {
    it("permission_error → eligible false", () => {
      const classification = classifyScriptError(
        "PermissionError: [Errno 13] Permission denied"
      );
      expect(isAutoRepairEligible(classification)).toBe(false);
    });

    it("file_not_found → eligible false", () => {
      const classification = classifyScriptError(
        "FileNotFoundError: [Errno 2] No such file or directory: 'input.csv'"
      );
      expect(isAutoRepairEligible(classification)).toBe(false);
    });

    it("unknown_error → eligible false", () => {
      const classification = classifyScriptError(
        "Some unexpected error occurred"
      );
      expect(isAutoRepairEligible(classification)).toBe(false);
    });
  });
});

describe("getAutoRepairEligibility", () => {
  // ── Eligible: returns eligible: true + contextual reason ────────────

  describe("eligible types return correct reasons", () => {
    it("syntax_error returns repair-edit reason", () => {
      const classification = classifyScriptError("SyntaxError: invalid syntax");
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(true);
      expect(result.reason).toContain("Syntax errors");
      expect(result.reason).toContain("repair");
    });

    it("module_not_found returns install reason", () => {
      const classification = classifyScriptError(
        "ModuleNotFoundError: No module named 'pandas'"
      );
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(true);
      expect(result.reason).toContain("Missing modules");
      expect(result.reason).toContain("installing");
    });

    it("import_error returns install/fix reason", () => {
      const classification = classifyScriptError(
        "ImportError: cannot import name 'SomeClass'"
      );
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(true);
      expect(result.reason).toContain("Import errors");
      expect(result.reason).toContain("installing");
    });

    it("path_error returns correct reason", () => {
      const classification = classifyScriptError(
        "invalid path: /bad/path"
      );
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(true);
      expect(result.reason).toContain("Path errors");
      expect(result.reason).toContain("correcting");
    });
  });

  // ── Not eligible: returns eligible: false + contextual reason ────────

  describe("not eligible types return correct reasons", () => {
    it("permission_error returns permission-specific reason", () => {
      const classification = classifyScriptError(
        "PermissionError: [Errno 13] Permission denied"
      );
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(false);
      expect(result.reason).toContain("Permission errors");
      expect(result.reason).toContain("permission changes");
    });

    it("file_not_found returns file-specific reason", () => {
      const classification = classifyScriptError(
        "FileNotFoundError: [Errno 2] No such file or directory: 'input.csv'"
      );
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(false);
      expect(result.reason).toContain("File not found");
      expect(result.reason).toContain("user");
    });

    it("unknown_error returns safe-guard reason", () => {
      const classification = classifyScriptError(
        "Something went wrong"
      );
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(false);
      expect(result.reason).toContain("Unknown errors");
      expect(result.reason).toContain("safe");
    });
  });

  // ── Edge cases ──────────────────────────────────────────────────────

  describe("edge cases", () => {
    it("null error text classifies as unknown_error → not eligible", () => {
      const classification = classifyScriptError(null);
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(false);
      expect(result.reason).toContain("Unknown errors");
    });

    it("empty string error text classifies as unknown_error → not eligible", () => {
      const classification = classifyScriptError("");
      const result = getAutoRepairEligibility(classification);

      expect(result.eligible).toBe(false);
      expect(result.reason).toContain("Unknown errors");
    });
  });
});

describe("isAutoRepairEligible is pure (no side effects)", () => {
  it("can be called multiple times returning consistent results", () => {
    const classification = classifyScriptError("SyntaxError: invalid syntax");

    const results = Array.from({ length: 10 }, () =>
      isAutoRepairEligible(classification)
    );

    // All calls return true for syntax_error
    expect(results.every((r) => r === true)).toBe(true);
  });

  it("getAutoRepairEligibility does not modify classification input", () => {
    const classification = classifyScriptError("SyntaxError: invalid syntax");
    const originalType = classification.type;
    const originalCanRetry = classification.canRetry;

    getAutoRepairEligibility(classification);

    expect(classification.type).toBe(originalType);
    expect(classification.canRetry).toBe(originalCanRetry);
  });
});