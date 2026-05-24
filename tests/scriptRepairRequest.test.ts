/**
 * Script Repair Request v0 — Unit Tests
 *
 * Covers:
 * - syntax_error → syntax_only request
 * - module_not_found → dependency_only request
 * - import_error → import_only request
 * - path_error → path_only request
 * - permission_error → null
 * - file_not_found → null
 * - unknown_error → null
 * - forbiddenChanges are always present
 * - maxAttempts is always 2
 * - Input object is not mutated
 */
import { describe, it, expect } from "vitest";
import { createScriptRepairRequest } from "../shared/scriptRepairRequest";
import { classifyScriptError } from "../shared/scriptErrorClassifier";
import type { ScriptErrorClassification } from "../shared/scriptErrorClassifier";

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a minimal ScriptErrorClassification for a given type.
 * All non-essential fields get generic defaults.
 */
function makeClassification(
  type: ScriptErrorClassification["type"],
  overrides: Partial<ScriptErrorClassification> = {},
): ScriptErrorClassification {
  return {
    type,
    summary: `Test ${type}`,
    detail: `Detail for ${type}`,
    canRetry: type !== "permission_error" && type !== "unknown_error",
    ...overrides,
  };
}

const DEFAULT_SCRIPT = 'print("hello world")';
const DEFAULT_LANG = "python" as const;
const DEFAULT_CLASSIFICATION = makeClassification("syntax_error");

// ── Tests ───────────────────────────────────────────────────────────────────

describe("createScriptRepairRequest", () => {
  // ── Eligible error types → scope mapping ─────────────────────────────

  describe("scope mapping", () => {
    it("maps syntax_error to syntax_only request", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("syntax_error"),
      });

      expect(result).not.toBeNull();
      expect(result!.repairScope).toBe("syntax_only");
    });

    it("maps module_not_found to dependency_only request", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("module_not_found"),
      });

      expect(result).not.toBeNull();
      expect(result!.repairScope).toBe("dependency_only");
    });

    it("maps import_error to import_only request", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("import_error"),
      });

      expect(result).not.toBeNull();
      expect(result!.repairScope).toBe("import_only");
    });

    it("maps path_error to path_only request", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("path_error"),
      });

      expect(result).not.toBeNull();
      expect(result!.repairScope).toBe("path_only");
    });
  });

  // ── Ineligible error types → null ────────────────────────────────────

  describe("null cases", () => {
    it("returns null for permission_error", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("permission_error"),
      });

      expect(result).toBeNull();
    });

    it("returns null for file_not_found", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("file_not_found"),
      });

      expect(result).toBeNull();
    });

    it("returns null for unknown_error", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("unknown_error"),
      });

      expect(result).toBeNull();
    });
  });

  // ── Static constraints ───────────────────────────────────────────────

  describe("static constraints", () => {
    it("includes all forbiddenChanges in every request", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: DEFAULT_CLASSIFICATION,
      });

      expect(result).not.toBeNull();
      expect(result!.forbiddenChanges).toEqual([
        "Do not add delete operations.",
        "Do not add overwrite operations.",
        "Do not change the user's original intent.",
        "Do not add network access.",
        "Do not bypass permission checks.",
        "Do not execute the script.",
      ]);
    });

    it("sets maxAttempts to 2 for every request", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: DEFAULT_CLASSIFICATION,
      });

      expect(result).not.toBeNull();
      expect(result!.maxAttempts).toBe(2);
    });

    it("forbiddenChanges is the same array reference across calls", () => {
      const a = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: DEFAULT_CLASSIFICATION,
      });
      const b = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: makeClassification("module_not_found"),
      });

      // Each call gets its own array (no shared mutable state)
      expect(a!.forbiddenChanges).not.toBe(b!.forbiddenChanges);
      // But the values must be identical
      expect(a!.forbiddenChanges).toEqual(b!.forbiddenChanges);
    });
  });

  // ── Input passthrough ────────────────────────────────────────────────

  describe("input passthrough", () => {
    it("preserves the originalScript unchanged", () => {
      const script = 'import os\nprint(os.getcwd())';
      const result = createScriptRepairRequest({
        originalScript: script,
        language: "python",
        errorClassification: DEFAULT_CLASSIFICATION,
      });

      expect(result).not.toBeNull();
      expect(result!.originalScript).toBe(script);
    });

    it("preserves the language value", () => {
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: "powershell",
        errorClassification: DEFAULT_CLASSIFICATION,
      });

      expect(result).not.toBeNull();
      expect(result!.language).toBe("powershell");
    });

    it("preserves bat language", () => {
      const result = createScriptRepairRequest({
        originalScript: "@echo off",
        language: "bat",
        errorClassification: DEFAULT_CLASSIFICATION,
      });

      expect(result).not.toBeNull();
      expect(result!.language).toBe("bat");
    });

    it("preserves the errorClassification unchanged", () => {
      const classification = makeClassification("path_error", { line: 15 });
      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: classification,
      });

      expect(result).not.toBeNull();
      expect(result!.errorClassification).toBe(classification);
      expect(result!.errorClassification.line).toBe(15);
    });
  });

  // ── Input object immutability ────────────────────────────────────────

  describe("input object immutability", () => {
    it("does not mutate the input params object", () => {
      const classification = makeClassification("syntax_error");
      const params = {
        originalScript: DEFAULT_SCRIPT,
        language: DEFAULT_LANG,
        errorClassification: classification,
      };

      // Freeze the object to catch any mutations
      const frozen = Object.freeze(params);

      // This should not throw — createScriptRepairRequest must not mutate its input
      expect(() => createScriptRepairRequest(frozen)).not.toThrow();
    });

    it("does not mutate the nested errorClassification object", () => {
      const classification: ScriptErrorClassification = {
        type: "syntax_error",
        summary: "Test syntax error",
        detail: "Some detail",
        canRetry: true,
      };

      // Freeze the classification to catch accidental mutations
      Object.freeze(classification);

      expect(() =>
        createScriptRepairRequest({
          originalScript: DEFAULT_SCRIPT,
          language: DEFAULT_LANG,
          errorClassification: classification,
        }),
      ).not.toThrow();
    });
  });

  // ── Integration: full pipeline from classified error ─────────────────

  describe("integration with classifyScriptError", () => {
    it("creates a syntax_only request from a real SyntaxError classification", () => {
      const classification = classifyScriptError("SyntaxError: invalid syntax");

      const result = createScriptRepairRequest({
        originalScript: 'print("hello"',
        language: "python",
        errorClassification: classification,
      });

      expect(result).not.toBeNull();
      expect(result!.repairScope).toBe("syntax_only");
      expect(result!.errorClassification.type).toBe("syntax_error");
    });

    it("creates a dependency_only request from a real ModuleNotFoundError", () => {
      const classification = classifyScriptError(
        "ModuleNotFoundError: No module named 'pandas'"
      );

      const result = createScriptRepairRequest({
        originalScript: "import pandas",
        language: "python",
        errorClassification: classification,
      });

      expect(result).not.toBeNull();
      expect(result!.repairScope).toBe("dependency_only");
    });

    it("returns null for a real PermissionError classification", () => {
      const classification = classifyScriptError(
        "PermissionError: [Errno 13] Permission denied"
      );

      const result = createScriptRepairRequest({
        originalScript: DEFAULT_SCRIPT,
        language: "python",
        errorClassification: classification,
      });

      expect(result).toBeNull();
    });
  });

  // ── Language variants ────────────────────────────────────────────────

  describe("language variants", () => {
    it("accepts all three supported languages", () => {
      const languages: Array<"python" | "powershell" | "bat"> = [
        "python",
        "powershell",
        "bat",
      ];

      for (const lang of languages) {
        const result = createScriptRepairRequest({
          originalScript: DEFAULT_SCRIPT,
          language: lang,
          errorClassification: DEFAULT_CLASSIFICATION,
        });

        expect(result).not.toBeNull();
        expect(result!.language).toBe(lang);
      }
    });
  });
});