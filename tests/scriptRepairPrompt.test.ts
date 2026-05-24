/**
 * Script Repair Prompt Builder v0 — Unit Tests
 *
 * Covers:
 * - prompt includes stable section headings
 * - prompt includes original script
 * - prompt includes language
 * - prompt includes repairScope
 * - prompt includes error summary
 * - prompt includes all forbiddenChanges
 * - prompt requires output-only repaired script
 * - prompt forbids markdown fences
 * - prompt is deterministic for same input
 * - prompt does not mutate request object
 */
import { describe, it, expect } from "vitest";
import { buildScriptRepairPrompt } from "../shared/scriptRepairPrompt";
import { createScriptRepairRequest } from "../shared/scriptRepairRequest";
import { classifyScriptError } from "../shared/scriptErrorClassifier";
import type { ScriptRepairRequest } from "../shared/scriptRepairRequest";

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Create a minimal ScriptRepairRequest for testing purposes.
 * Uses createScriptRepairRequest with a syntax_error to get a valid request.
 */
function createTestRequest(
  overrides?: Partial<ScriptRepairRequest>,
): ScriptRepairRequest {
  const classification = classifyScriptError("SyntaxError: invalid syntax (line 5)");
  const base = createScriptRepairRequest({
    originalScript: "print('hello world')",
    language: "python",
    errorClassification: classification,
  });

  if (!base) {
    throw new Error("Failed to create test ScriptRepairRequest");
  }

  return { ...base, ...overrides };
}

// ── Tests ───────────────────────────────────────────────────────────────────

describe("buildScriptRepairPrompt", () => {
  // ── Stable section headings ──────────────────────────────────────────

  describe("section headings", () => {
    it("includes all stable section headings in order", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      const lines = prompt.split("\n");
      const headings = lines.filter((l) => l.startsWith("## "));

      expect(headings).toHaveLength(8);
      expect(headings[0]).toBe("## Role");
      expect(headings[1]).toBe("## Task");
      expect(headings[2]).toBe("## Language");
      expect(headings[3]).toBe("## Repair Scope");
      expect(headings[4]).toBe("## Error Summary");
      expect(headings[5]).toBe("## Original Script");
      expect(headings[6]).toBe("## Forbidden Changes");
      expect(headings[7]).toBe("## Output Format");
    });

    it("each section heading appears exactly once", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      const headings = ["## Role", "## Task", "## Language", "## Repair Scope", "## Error Summary", "## Original Script", "## Forbidden Changes", "## Output Format"];

      for (const heading of headings) {
        // Count occurrences
        const regex = new RegExp(`^${heading}$`, "gm");
        const matches = prompt.match(regex);
        expect(matches).toHaveLength(1);
      }
    });
  });

  // ── Section content ──────────────────────────────────────────────────

  describe("section content", () => {
    it("includes the original script verbatim", () => {
      const script = 'import os\nprint(os.getcwd())';
      const request = createTestRequest({ originalScript: script });
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Original Script");
      expect(prompt).toContain(script);
    });

    it("includes the language", () => {
      const request = createTestRequest({ language: "python" });
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Language");
      expect(prompt).toContain("python");
    });

    it("includes powershell language", () => {
      const request = createTestRequest({ language: "powershell" });
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Language");
      expect(prompt).toContain("powershell");
    });

    it("includes bat language", () => {
      const request = createTestRequest({ language: "bat" });
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Language");
      expect(prompt).toContain("bat");
    });

    it("includes the repair scope", () => {
      const request = createTestRequest({ repairScope: "syntax_only" });
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Repair Scope");
      expect(prompt).toContain("syntax_only");
    });

    it("includes dependency_only scope", () => {
      const request = createTestRequest({ repairScope: "dependency_only" });
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Repair Scope");
      expect(prompt).toContain("dependency_only");
    });

    it("includes the error summary type", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Error Summary");
      expect(prompt).toContain("Type: syntax_error");
    });

    it("includes the error summary text", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("Summary:");
      expect(prompt).toContain("Detail:");
    });

    it("includes the error line number when present", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("Line: 5");
    });
  });

  // ── Forbidden Changes ────────────────────────────────────────────────

  describe("forbidden changes", () => {
    it("includes all forbidden changes from the request", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("## Forbidden Changes");
      for (const rule of request.forbiddenChanges) {
        expect(prompt).toContain(`- ${rule}`);
      }
    });

    it("includes custom forbiddenChanges when overridden", () => {
      const customForbidden = [
        "Do not modify imports.",
        "Do not change function signatures.",
      ];
      const request = createTestRequest({ forbiddenChanges: customForbidden });
      const prompt = buildScriptRepairPrompt(request);

      for (const rule of customForbidden) {
        expect(prompt).toContain(`- ${rule}`);
      }
    });

    it("does not hardcode a separate forbidden list", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      // Verify the prompt uses request.forbiddenChanges by checking
      // that the exact same rules appear in the prompt
      for (const rule of request.forbiddenChanges) {
        expect(prompt).toContain(rule);
      }
    });
  });

  // ── Output format rules ──────────────────────────────────────────────

  describe("output format rules", () => {
    it("requires output-only repaired script", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("Output only the repaired script code");
    });

    it("forbids markdown fences", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("Do NOT wrap the code in markdown fences");
    });

    it("forbids explanations", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("Do NOT include any explanations");
    });

    it("requires standalone executable script", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt).toContain("standalone script ready to execute");
    });
  });

  // ── Determinism ──────────────────────────────────────────────────────

  describe("determinism", () => {
    it("returns identical output for the same input", () => {
      const request = createTestRequest();
      const promptA = buildScriptRepairPrompt(request);
      const promptB = buildScriptRepairPrompt(request);

      expect(promptA).toBe(promptB);
    });

    it("returns identical output across multiple calls with identical data", () => {
      const request1 = createTestRequest();
      const request2 = createTestRequest();

      const promptA = buildScriptRepairPrompt(request1);
      const promptB = buildScriptRepairPrompt(request2);

      // Deep copy to ensure structural equality
      expect(promptA).toBe(promptB);
    });

    it("no random or timestamp content in the output", () => {
      // Run multiple times and verify there's no variation
      const request = createTestRequest();
      const prompts = Array.from({ length: 10 }, () =>
        buildScriptRepairPrompt(request),
      );

      const first = prompts[0];
      for (let i = 1; i < prompts.length; i++) {
        expect(prompts[i]).toBe(first);
      }
    });
  });

  // ── Request object immutability ──────────────────────────────────────

  describe("request object immutability", () => {
    it("does not mutate the request object", () => {
      const request = createTestRequest();

      // Snapshot key properties before calling
      const originalScript = request.originalScript;
      const language = request.language;
      const repairScope = request.repairScope;
      const forbiddenLen = request.forbiddenChanges.length;

      buildScriptRepairPrompt(request);

      // Verify nothing changed
      expect(request.originalScript).toBe(originalScript);
      expect(request.language).toBe(language);
      expect(request.repairScope).toBe(repairScope);
      expect(request.forbiddenChanges).toHaveLength(forbiddenLen);
    });

    it("does not mutate nested errorClassification", () => {
      const request = createTestRequest();
      const originalType = request.errorClassification.type;
      const originalSummary = request.errorClassification.summary;

      buildScriptRepairPrompt(request);

      expect(request.errorClassification.type).toBe(originalType);
      expect(request.errorClassification.summary).toBe(originalSummary);
    });

    it("handles frozen request object without throwing", () => {
      const request = createTestRequest();
      const frozen = Object.freeze({ ...request });

      expect(() => buildScriptRepairPrompt(frozen)).not.toThrow();
    });
  });

  // ── Prompt structure integrity ───────────────────────────────────────

  describe("prompt structure integrity", () => {
    it("sections are separated by double newlines", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      // Split by double newline to get sections
      const sections = prompt.split("\n\n");

      // Each section should be a non-empty string
      for (const section of sections) {
        expect(section.trim().length).toBeGreaterThan(0);
      }
    });

    it("produces a non-empty prompt", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt.length).toBeGreaterThan(0);
    });

    it("prompt starts with the Role section", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt.startsWith("## Role")).toBe(true);
    });

    it("prompt ends with the Output Format section", () => {
      const request = createTestRequest();
      const prompt = buildScriptRepairPrompt(request);

      expect(prompt.endsWith("standalone script ready to execute.")).toBe(true);
    });
  });

  // ── Integration with full pipeline ───────────────────────────────────

  describe("integration with classified errors", () => {
    it("builds prompt from a real ModuleNotFoundError request", () => {
      const classification = classifyScriptError(
        "ModuleNotFoundError: No module named 'pandas'"
      );
      const request = createScriptRepairRequest({
        originalScript: "import pandas\nprint('ok')",
        language: "python",
        errorClassification: classification,
      });

      expect(request).not.toBeNull();
      const prompt = buildScriptRepairPrompt(request!);

      expect(prompt).toContain("## Language");
      expect(prompt).toContain("python");
      expect(prompt).toContain("## Repair Scope");
      expect(prompt).toContain("dependency_only");
      expect(prompt).toContain("## Error Summary");
      expect(prompt).toContain("Missing Python module: pandas");
      expect(prompt).toContain("## Original Script");
      expect(prompt).toContain("import pandas");
    });

    it("builds prompt for a path_error request", () => {
      const classification = classifyScriptError("Path not found: /invalid/path");
      const request = createScriptRepairRequest({
        originalScript: "cd /invalid/path",
        language: "bat",
        errorClassification: classification,
      });

      expect(request).not.toBeNull();
      const prompt = buildScriptRepairPrompt(request!);

      expect(prompt).toContain("bat");
      expect(prompt).toContain("path_only");
      expect(prompt).toContain("## Error Summary");
    });
  });
});