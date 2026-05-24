/**
 * SafeTaskSpec JSON Validation Layer v0 — Unit Tests
 *
 * Covers:
 * - parses valid JSON spec successfully
 * - trims whitespace
 * - rejects empty string
 * - rejects markdown fenced JSON
 * - rejects invalid JSON
 * - rejects JSON array
 * - rejects null
 * - rejects primitive JSON string/number/boolean
 * - rejects invalid category enum
 * - rejects invalid riskType enum
 * - rejects invalid executionMode enum
 * - rejects invalid outputPolicy.mode enum
 * - rejects missing inputScope
 * - rejects missing outputPolicy
 * - fills missing auditRequired as true
 * - forces auditRequired false to true
 * - fills missing allowOverwrite as false
 * - fills missing forbiddenActions defaults
 * - fills missing allowedActions as []
 * - fills missing missingInfo as []
 * - fills missing inputScope.files/folders as []
 * - fails when non-read_only has requiresConfirmation false
 * - fails when delete has requiresConfirmation false
 * - fails overwrite_modify without allowOverwrite
 * - preserves rawText in result
 * - does not mutate parsed object externally
 */
import { describe, it, expect } from "vitest";
import { parseSafeTaskSpecJson, isSafeTaskCategory, isSafeTaskRiskType, isSafeTaskExecutionMode, isSafeTaskOutputMode } from "../shared/safeTaskSpecParser";
import type { SafeTaskSpec } from "../shared/safeTaskSpec";

// ── Valid Spec Factory ─────────────────────────────────────────────────────

/**
 * Build a valid SafeTaskSpec object for testing.
 * Property values can be overridden.
 */
function validSpec(overrides?: Partial<SafeTaskSpec>): SafeTaskSpec {
  return {
    id: "task-test-1",
    userGoal: "Read a file safely",
    category: "file",
    riskType: "read_only",
    inputScope: {
      files: ["/path/to/file.txt"],
      folders: [],
    },
    outputPolicy: {
      mode: "none",
      allowOverwrite: false,
    },
    allowedActions: ["read", "list"],
    forbiddenActions: ["delete", "overwrite_without_confirmation", "network_access", "permission_bypass", "hidden_background_execution"],
    executionMode: "dry_run_first",
    requiresPreview: false,
    requiresConfirmation: false,
    auditRequired: true,
    missingInfo: [],
    ...overrides,
  };
}

// ── JSON String Helpers ────────────────────────────────────────────────────

function specToJson(spec: SafeTaskSpec): string {
  return JSON.stringify(spec);
}

// ── Enum Validator Tests ───────────────────────────────────────────────────

describe("isSafeTaskCategory", () => {
  it("returns true for valid categories", () => {
    expect(isSafeTaskCategory("file")).toBe(true);
    expect(isSafeTaskCategory("document")).toBe(true);
    expect(isSafeTaskCategory("spreadsheet")).toBe(true);
    expect(isSafeTaskCategory("script")).toBe(true);
    expect(isSafeTaskCategory("business")).toBe(true);
    expect(isSafeTaskCategory("unknown")).toBe(true);
  });

  it("returns false for invalid categories", () => {
    expect(isSafeTaskCategory("invalid")).toBe(false);
    expect(isSafeTaskCategory("")).toBe(false);
    expect(isSafeTaskCategory("  ")).toBe(false);
  });
});

describe("isSafeTaskRiskType", () => {
  it("returns true for valid risk types", () => {
    expect(isSafeTaskRiskType("read_only")).toBe(true);
    expect(isSafeTaskRiskType("new_output")).toBe(true);
    expect(isSafeTaskRiskType("rename_move")).toBe(true);
    expect(isSafeTaskRiskType("overwrite_modify")).toBe(true);
    expect(isSafeTaskRiskType("delete")).toBe(true);
    expect(isSafeTaskRiskType("dependency_install")).toBe(true);
    expect(isSafeTaskRiskType("unknown")).toBe(true);
  });

  it("returns false for invalid risk types", () => {
    expect(isSafeTaskRiskType("write")).toBe(false);
    expect(isSafeTaskRiskType("execute")).toBe(false);
    expect(isSafeTaskRiskType("")).toBe(false);
  });
});

describe("isSafeTaskExecutionMode", () => {
  it("returns true for valid execution modes", () => {
    expect(isSafeTaskExecutionMode("preview_only")).toBe(true);
    expect(isSafeTaskExecutionMode("dry_run_first")).toBe(true);
    expect(isSafeTaskExecutionMode("confirm_before_execute")).toBe(true);
  });

  it("returns false for invalid execution modes", () => {
    expect(isSafeTaskExecutionMode("auto_execute")).toBe(false);
    expect(isSafeTaskExecutionMode("")).toBe(false);
  });
});

describe("isSafeTaskOutputMode", () => {
  it("returns true for valid output modes", () => {
    expect(isSafeTaskOutputMode("none")).toBe(true);
    expect(isSafeTaskOutputMode("new_file")).toBe(true);
    expect(isSafeTaskOutputMode("new_folder")).toBe(true);
    expect(isSafeTaskOutputMode("modify_existing")).toBe(true);
    expect(isSafeTaskOutputMode("rename_or_move")).toBe(true);
  });

  it("returns false for invalid output modes", () => {
    expect(isSafeTaskOutputMode("delete")).toBe(false);
    expect(isSafeTaskOutputMode("overwrite")).toBe(false);
    expect(isSafeTaskOutputMode("")).toBe(false);
  });
});

// ── Main Parse Tests ───────────────────────────────────────────────────────

describe("parseSafeTaskSpecJson", () => {
  // ── Valid spec ─────────────────────────────────────────────────────────

  it("parses valid JSON spec successfully", () => {
    const spec = validSpec();
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec).toBeDefined();
    expect(result.errors).toEqual([]);
    expect(result.rawText).toBe(json);

    // Verify spec fields are preserved
    expect(result.spec!.id).toBe("task-test-1");
    expect(result.spec!.userGoal).toBe("Read a file safely");
    expect(result.spec!.category).toBe("file");
    expect(result.spec!.riskType).toBe("read_only");
    expect(result.spec!.inputScope.files).toEqual(["/path/to/file.txt"]);
    expect(result.spec!.outputPolicy.mode).toBe("none");
  });

  // ── Trims whitespace ──────────────────────────────────────────────────

  it("trims whitespace", () => {
    const spec = validSpec();
    const json = specToJson(spec);
    const withWhitespace = `  \n  ${json}  \n  `;
    const result = parseSafeTaskSpecJson(withWhitespace);

    expect(result.success).toBe(true);
    expect(result.spec).toBeDefined();
    expect(result.errors).toEqual([]);
    expect(result.rawText).toBe(withWhitespace);
  });

  // ── Rejects empty string ──────────────────────────────────────────────

  it("rejects empty string", () => {
    const result = parseSafeTaskSpecJson("");

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("empty string: no JSON content provided");
  });

  it("rejects whitespace-only string", () => {
    const result = parseSafeTaskSpecJson("   \n  \t  ");

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("empty string: no JSON content provided");
  });

  // ── Rejects markdown fences ──────────────────────────────────────────

  it("rejects markdown fenced JSON with ```json", () => {
    const spec = validSpec();
    const json = specToJson(spec);
    const fenced = "```json\n" + json + "\n```";
    const result = parseSafeTaskSpecJson(fenced);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("markdown fences detected; raw JSON expected without fences");
    expect(result.rawText).toBe(fenced);
  });

  it("rejects markdown fenced JSON with ``` (no language)", () => {
    const spec = validSpec();
    const json = specToJson(spec);
    const fenced = "```\n" + json + "\n```";
    const result = parseSafeTaskSpecJson(fenced);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("markdown fences detected; raw JSON expected without fences");
  });

  it("rejects markdown fenced JSON with ~~~json", () => {
    const spec = validSpec();
    const json = specToJson(spec);
    const fenced = "~~~json\n" + json + "\n~~~";
    const result = parseSafeTaskSpecJson(fenced);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("markdown fences detected; raw JSON expected without fences");
  });

  it("rejects markdown fenced JSON with ~~~ (no language)", () => {
    const spec = validSpec();
    const json = specToJson(spec);
    const fenced = "~~~\n" + json + "\n~~~";
    const result = parseSafeTaskSpecJson(fenced);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("markdown fences detected; raw JSON expected without fences");
  });

  // ── Rejects invalid JSON ─────────────────────────────────────────────

  it("rejects invalid JSON", () => {
    const result = parseSafeTaskSpecJson("{ invalid json }");

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain("invalid JSON");
  });

  it("rejects malformed JSON (trailing comma)", () => {
    const result = parseSafeTaskSpecJson('{"id": "test",}');

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors[0]).toContain("invalid JSON");
  });

  // ── Rejects JSON array ───────────────────────────────────────────────

  it("rejects JSON array", () => {
    const result = parseSafeTaskSpecJson('[{"id": "test"}]');

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("parsed JSON is an array; expected a SafeTaskSpec object");
  });

  // ── Rejects null ─────────────────────────────────────────────────────

  it("rejects null", () => {
    const result = parseSafeTaskSpecJson("null");

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("parsed JSON is null; expected a SafeTaskSpec object");
  });

  // ── Rejects primitive JSON ───────────────────────────────────────────

  it("rejects primitive JSON string", () => {
    const result = parseSafeTaskSpecJson('"hello"');

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("parsed JSON is a string; expected a SafeTaskSpec object");
  });

  it("rejects primitive JSON number", () => {
    const result = parseSafeTaskSpecJson("42");

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("parsed JSON is a number; expected a SafeTaskSpec object");
  });

  it("rejects primitive JSON boolean", () => {
    const result = parseSafeTaskSpecJson("true");

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("parsed JSON is a boolean; expected a SafeTaskSpec object");
  });

  // ── Rejects invalid category enum ────────────────────────────────────

  it("rejects invalid category enum", () => {
    const spec = validSpec({ category: "invalid_category" as any });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain('invalid category: "invalid_category"');
  });

  // ── Rejects invalid riskType enum ────────────────────────────────────

  it("rejects invalid riskType enum", () => {
    const spec = validSpec({ riskType: "invalid_risk" as any });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain('invalid riskType: "invalid_risk"');
  });

  // ── Rejects invalid executionMode enum ───────────────────────────────

  it("rejects invalid executionMode enum", () => {
    const spec = validSpec({ executionMode: "auto" as any });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain('invalid executionMode: "auto"');
  });

  // ── Rejects invalid outputPolicy.mode enum ───────────────────────────

  it("rejects invalid outputPolicy.mode enum", () => {
    const spec = validSpec({
      outputPolicy: { mode: "destroy" as any, allowOverwrite: false },
    });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain('invalid outputPolicy.mode: "destroy"');
  });

  // ── Rejects missing inputScope ───────────────────────────────────────

  it("rejects missing inputScope", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.inputScope;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("inputScope is required");
  });

  // ── Rejects missing outputPolicy ─────────────────────────────────────

  it("rejects missing outputPolicy", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.outputPolicy;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("outputPolicy is required");
  });

  // ── Fills missing auditRequired as true ──────────────────────────────

  it("fills missing auditRequired as true", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.auditRequired;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.auditRequired).toBe(true);
  });

  // ── Forces auditRequired false to true ───────────────────────────────

  it("forces auditRequired false to true", () => {
    const spec = validSpec({ auditRequired: false });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.auditRequired).toBe(true);
  });

  // ── Fills missing allowOverwrite as false ────────────────────────────

  it("fills missing allowOverwrite as false", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.outputPolicy.allowOverwrite;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.outputPolicy.allowOverwrite).toBe(false);
  });

  // ── Fills missing forbiddenActions defaults ──────────────────────────

  it("fills missing forbiddenActions defaults", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.forbiddenActions;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.forbiddenActions).toEqual([
      "delete",
      "overwrite_without_confirmation",
      "network_access",
      "permission_bypass",
      "hidden_background_execution",
    ]);
  });

  // ── Fills missing allowedActions as [] ───────────────────────────────

  it("fills missing allowedActions as []", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.allowedActions;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.allowedActions).toEqual([]);
  });

  // ── Fills missing missingInfo as [] ──────────────────────────────────

  it("fills missing missingInfo as []", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.missingInfo;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.missingInfo).toEqual([]);
  });

  // ── Fills missing inputScope.files/folders as [] ─────────────────────

  it("fills missing inputScope.files as []", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.inputScope.files;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.inputScope.files).toEqual([]);
  });

  it("fills missing inputScope.folders as []", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.inputScope.folders;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.inputScope.folders).toEqual([]);
  });

  // ── Fails when non-read_only has requiresConfirmation false ──────────

  it("fails when non-read_only has requiresConfirmation false", () => {
    const spec = validSpec({
      riskType: "new_output",
      requiresConfirmation: false,
      executionMode: "dry_run_first",
      requiresPreview: true,
    });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain(
      'non-read_only risk "new_output" requires requiresConfirmation to be true'
    );
  });

  // ── Fails when delete has requiresConfirmation false ──────────────────

  it("fails when delete has requiresConfirmation false", () => {
    const spec = validSpec({
      riskType: "delete",
      requiresConfirmation: false,
      executionMode: "confirm_before_execute",
      requiresPreview: true,
    });

    // Set outputPolicy for delete context
    spec.outputPolicy.mode = "modify_existing";
    spec.outputPolicy.allowOverwrite = false;

    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain(
      "delete risk requires requiresConfirmation to be true"
    );
  });

  // ── Fails overwrite_modify without allowOverwrite ─────────────────────

  it("fails overwrite_modify without allowOverwrite", () => {
    const spec = validSpec({
      riskType: "overwrite_modify",
      requiresConfirmation: true,
      executionMode: "confirm_before_execute",
      requiresPreview: true,
      outputPolicy: {
        mode: "modify_existing",
        allowOverwrite: false,
      },
    });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain(
      "overwrite_modify risk requires allowOverwrite to be true"
    );
  });

  // ── Preserves rawText in result ──────────────────────────────────────

  it("preserves rawText in result", () => {
    const spec = validSpec();
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.rawText).toBe(json);

    // Also verify for failures
    const emptyResult = parseSafeTaskSpecJson("");
    expect(emptyResult.rawText).toBe("");

    const badJson = "{bad}";
    const badJsonResult = parseSafeTaskSpecJson(badJson);
    expect(badJsonResult.rawText).toBe(badJson);
  });

  // ── Does not mutate parsed object externally ─────────────────────────

  it("does not mutate parsed object externally", () => {
    const json = specToJson(validSpec());
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec).toBeDefined();

    // The original JSON string should still be parseable identically
    const reParsed = JSON.parse(json);
    expect(reParsed.id).toBe("task-test-1");
    expect(reParsed.category).toBe("file");
    // Normalization shouldn't leak into original JSON parse
    expect(reParsed.auditRequired).toBe(true); // it was already true
  });

  // ── Edge case: null inputScope field values ───────────────────────────

  it("fills null inputScope.files as []", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    parsed.inputScope.files = null;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.inputScope.files).toEqual([]);
  });

  // ── Edge case: null outputPolicy.allowOverwrite ──────────────────────

  it("fills null outputPolicy.allowOverwrite as false", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    parsed.outputPolicy.allowOverwrite = null;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.outputPolicy.allowOverwrite).toBe(false);
  });

  // ── Edge case: null forbiddenActions ─────────────────────────────────

  it("fills null forbiddenActions with defaults", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    parsed.forbiddenActions = null;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.forbiddenActions).toEqual([
      "delete",
      "overwrite_without_confirmation",
      "network_access",
      "permission_bypass",
      "hidden_background_execution",
    ]);
  });

  // ── Edge case: inputScope is non-object ──────────────────────────────

  it("rejects non-object inputScope", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    parsed.inputScope = "not-an-object";
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("inputScope must be an object");
  });

  // ── Edge case: outputPolicy is non-object ─────────────────────────────

  it("rejects non-object outputPolicy", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    parsed.outputPolicy = 42;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.spec).toBeUndefined();
    expect(result.errors).toContain("outputPolicy must be an object");
  });

  // ── Single required field missing detection ───────────────────────────

  it("reports missing required field: id", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.id;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.errors).toContain('missing required field: "id"');
  });

  it("reports missing required field: userGoal", () => {
    const spec = validSpec();
    const parsed = JSON.parse(specToJson(spec));
    delete parsed.userGoal;
    const json = JSON.stringify(parsed);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(false);
    expect(result.errors).toContain('missing required field: "userGoal"');
  });

  // ── Default executionMode is preserved (not overwritten) ─────────────

  it("preserves executionMode from parsed JSON", () => {
    const spec = validSpec({ executionMode: "dry_run_first" });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec!.executionMode).toBe("dry_run_first");
  });

  // ── Valid overwrite_modify with requiredConfirmation and allowOverwrite ──

  it("passes valid overwrite_modify with all requirements met", () => {
    const spec = validSpec({
      riskType: "overwrite_modify",
      requiresConfirmation: true,
      executionMode: "confirm_before_execute",
      requiresPreview: true,
      outputPolicy: {
        mode: "modify_existing",
        allowOverwrite: true,
      },
    });
    const json = specToJson(spec);
    const result = parseSafeTaskSpecJson(json);

    expect(result.success).toBe(true);
    expect(result.spec).toBeDefined();
    expect(result.spec!.riskType).toBe("overwrite_modify");
    expect(result.spec!.outputPolicy.allowOverwrite).toBe(true);
    expect(result.spec!.requiresConfirmation).toBe(true);
  });
});