/**
 * SafeTaskSpec Core Schema v0 — Unit Tests
 *
 * Covers:
 * - Default unknown spec creation
 * - Default forbidden actions
 * - Duplicate forbidden action removal
 * - read_only does not require confirmation
 * - new_output requires preview and confirmation
 * - rename_move uses preview_only
 * - overwrite_modify requires confirmation
 * - delete requires confirmation
 * - dependency_install requires confirmation
 * - auditRequired is always true
 * - validate fails missing id
 * - validate fails missing userGoal
 * - validate reports unknown category
 * - validate reports unknown riskType
 * - validate reports missingInfo
 * - validate catches overwrite_modify without allowOverwrite
 * - input arrays are copied, not mutated by caller
 * - forbiddenActions array is copied, not mutated by caller
 */
import { describe, it, expect } from "vitest";
import {
  createSafeTaskSpec,
  validateSafeTaskSpec,
  DEFAULT_FORBIDDEN_ACTIONS,
  type SafeTaskSpec,
} from "../shared/safeTaskSpec";

describe("createSafeTaskSpec", () => {
  // ── Default unknown spec ──────────────────────────────────────────────

  it("creates a default unknown spec safely", () => {
    const spec = createSafeTaskSpec({
      id: "test-1",
      userGoal: "Read a file",
    });

    expect(spec.id).toBe("test-1");
    expect(spec.userGoal).toBe("Read a file");
    expect(spec.category).toBe("unknown");
    expect(spec.riskType).toBe("unknown");
    expect(spec.inputScope.files).toEqual([]);
    expect(spec.inputScope.folders).toEqual([]);
    expect(spec.inputScope.text).toBeUndefined();
    expect(spec.outputPolicy.mode).toBe("none");
    expect(spec.outputPolicy.targetPath).toBeUndefined();
    expect(spec.outputPolicy.allowOverwrite).toBe(false);
    expect(spec.allowedActions).toEqual([]);
    expect(spec.missingInfo).toEqual([]);
  });

  // ── Default forbidden actions ─────────────────────────────────────────

  it("applies default forbidden actions", () => {
    const spec = createSafeTaskSpec({
      id: "test-2",
      userGoal: "List directory contents",
    });

    expect(spec.forbiddenActions).toEqual(Array.from(DEFAULT_FORBIDDEN_ACTIONS));
  });

  // ── Duplicate removal ─────────────────────────────────────────────────

  it("removes duplicate forbidden actions", () => {
    const spec = createSafeTaskSpec({
      id: "test-3",
      userGoal: "Edit a config file",
      forbiddenActions: ["delete", "network_access", "custom_block"],
    });

    // "delete" and "network_access" are already in DEFAULT_FORBIDDEN_ACTIONS
    // duplicates should be removed, "custom_block" should be added
    expect(spec.forbiddenActions).toContain("delete");
    expect(spec.forbiddenActions).toContain("overwrite_without_confirmation");
    expect(spec.forbiddenActions).toContain("network_access");
    expect(spec.forbiddenActions).toContain("permission_bypass");
    expect(spec.forbiddenActions).toContain("hidden_background_execution");
    expect(spec.forbiddenActions).toContain("custom_block");
    expect(spec.forbiddenActions.length).toBe(
      DEFAULT_FORBIDDEN_ACTIONS.length + 1
    );
  });

  // ── Execution modes ──────────────────────────────────────────────────

  it("read_only does not require confirmation", () => {
    const spec = createSafeTaskSpec({
      id: "test-4",
      userGoal: "Read file contents",
      riskType: "read_only",
    });

    expect(spec.executionMode).toBe("dry_run_first");
    expect(spec.requiresPreview).toBe(false);
    expect(spec.requiresConfirmation).toBe(false);
  });

  it("new_output requires preview and confirmation", () => {
    const spec = createSafeTaskSpec({
      id: "test-5",
      userGoal: "Create a new file",
      riskType: "new_output",
    });

    expect(spec.executionMode).toBe("dry_run_first");
    expect(spec.requiresPreview).toBe(true);
    expect(spec.requiresConfirmation).toBe(true);
  });

  it("rename_move uses preview_only", () => {
    const spec = createSafeTaskSpec({
      id: "test-6",
      userGoal: "Rename a file",
      riskType: "rename_move",
    });

    expect(spec.executionMode).toBe("preview_only");
    expect(spec.requiresPreview).toBe(true);
    expect(spec.requiresConfirmation).toBe(true);
  });

  it("overwrite_modify requires confirmation", () => {
    const spec = createSafeTaskSpec({
      id: "test-7",
      userGoal: "Modify an existing file",
      riskType: "overwrite_modify",
    });

    expect(spec.executionMode).toBe("confirm_before_execute");
    expect(spec.requiresPreview).toBe(true);
    expect(spec.requiresConfirmation).toBe(true);
  });

  it("delete requires confirmation", () => {
    const spec = createSafeTaskSpec({
      id: "test-8",
      userGoal: "Delete a file",
      riskType: "delete",
    });

    expect(spec.executionMode).toBe("confirm_before_execute");
    expect(spec.requiresPreview).toBe(true);
    expect(spec.requiresConfirmation).toBe(true);
  });

  it("dependency_install requires confirmation", () => {
    const spec = createSafeTaskSpec({
      id: "test-9",
      userGoal: "Install a dependency",
      riskType: "dependency_install",
    });

    expect(spec.executionMode).toBe("confirm_before_execute");
    expect(spec.requiresPreview).toBe(true);
    expect(spec.requiresConfirmation).toBe(true);
  });

  // ── auditRequired ────────────────────────────────────────────────────

  it("auditRequired is always true", () => {
    const riskTypes: Array<Parameters<typeof createSafeTaskSpec>[0]["riskType"]> = [
      "read_only",
      "new_output",
      "rename_move",
      "overwrite_modify",
      "delete",
      "dependency_install",
      "unknown",
    ];

    for (const riskType of riskTypes) {
      const spec = createSafeTaskSpec({
        id: "test-audit",
        userGoal: "Some task",
        riskType,
      });
      expect(spec.auditRequired).toBe(true);
    }
  });

  // ── Input array immutability ─────────────────────────────────────────

  it("input arrays are copied, not mutated by caller", () => {
    const files = ["doc.txt", "notes.md"];
    const folders = ["src", "lib"];
    const allowedActions = ["read", "list"];
    const forbiddenActions = ["custom_block"];
    const missingInfo = ["target path"];

    const spec = createSafeTaskSpec({
      id: "test-immutable",
      userGoal: "Test immutability",
      files,
      folders,
      allowedActions,
      forbiddenActions,
      missingInfo,
    });

    // Mutate originals after creation
    files.push("evil.txt");
    folders.push("evil");
    allowedActions.push("delete");
    forbiddenActions.push("network_access");
    missingInfo.push("hacked");

    // Spec should have original values
    expect(spec.inputScope.files).toEqual(["doc.txt", "notes.md"]);
    expect(spec.inputScope.folders).toEqual(["src", "lib"]);
    expect(spec.allowedActions).toEqual(["read", "list"]);
    expect(spec.missingInfo).toEqual(["target path"]);
  });

  it("forbiddenActions array is copied, not mutated by caller", () => {
    const userForbidden = ["custom_rule"];

    const spec = createSafeTaskSpec({
      id: "test-forbidden-immutable",
      userGoal: "Test forbidden immutability",
      forbiddenActions: userForbidden,
    });

    // Mutate original after creation
    userForbidden.push("another_rule");

    // Spec forbidden should include DEFAULT + "custom_rule" only
    expect(spec.forbiddenActions).toContain("custom_rule");
    expect(spec.forbiddenActions).not.toContain("another_rule");
    expect(spec.forbiddenActions.length).toBe(DEFAULT_FORBIDDEN_ACTIONS.length + 1);
  });
});

describe("validateSafeTaskSpec", () => {
  // ── Validation helpers ────────────────────────────────────────────────

  function makeValidSpec(overrides: Partial<SafeTaskSpec> = {}): SafeTaskSpec {
    return {
      id: "valid-spec",
      userGoal: "Perform a safe task",
      category: "file",
      riskType: "read_only",
      inputScope: {
        files: [],
        folders: [],
      },
      outputPolicy: {
        mode: "none",
        allowOverwrite: false,
      },
      allowedActions: [],
      forbiddenActions: Array.from(DEFAULT_FORBIDDEN_ACTIONS),
      executionMode: "dry_run_first",
      requiresPreview: false,
      requiresConfirmation: false,
      auditRequired: true,
      missingInfo: [],
      ...overrides,
    };
  }

  // ── Valid spec ────────────────────────────────────────────────────────

  it("passes validation for a valid spec", () => {
    const result = validateSafeTaskSpec(makeValidSpec());
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  // ── Missing id ────────────────────────────────────────────────────────

  it("validate fails missing id", () => {
    const spec = makeValidSpec({ id: "" });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain("id must not be empty");
  });

  it("validate fails whitespace-only id", () => {
    const spec = makeValidSpec({ id: "   " });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain("id must not be empty");
  });

  // ── Missing userGoal ──────────────────────────────────────────────────

  it("validate fails missing userGoal", () => {
    const spec = makeValidSpec({ userGoal: "" });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain("userGoal must not be empty");
  });

  it("validate fails whitespace-only userGoal", () => {
    const spec = makeValidSpec({ userGoal: "   " });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain("userGoal must not be empty");
  });

  // ── Unknown category ──────────────────────────────────────────────────

  it("validate reports unknown category", () => {
    const spec = makeValidSpec({ category: "unknown" });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain(
      "category is unknown — task category has not been specified"
    );
  });

  // ── Unknown riskType ──────────────────────────────────────────────────

  it("validate reports unknown riskType", () => {
    const spec = makeValidSpec({ riskType: "unknown" });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain(
      "riskType is unknown — task risk cannot be assessed"
    );
  });

  // ── Missing info ──────────────────────────────────────────────────────

  it("validate reports missingInfo", () => {
    const spec = makeValidSpec({
      missingInfo: ["target path is required", "output format is required"],
    });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain("missing information: target path is required");
    expect(result.issues).toContain("missing information: output format is required");
  });

  // ── overwrite_modify without allowOverwrite ──────────────────────────

  it("validate catches overwrite_modify without allowOverwrite", () => {
    const spec = makeValidSpec({
      riskType: "overwrite_modify",
      outputPolicy: {
        mode: "modify_existing",
        allowOverwrite: false,
      },
      requiresConfirmation: true,
    });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain(
      "overwrite_modify risk requires allowOverwrite to be true"
    );
  });

  it("validate catches overwrite_modify without requiresConfirmation", () => {
    const spec = makeValidSpec({
      riskType: "overwrite_modify",
      outputPolicy: {
        mode: "modify_existing",
        allowOverwrite: true,
      },
      requiresConfirmation: false,
    });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain(
      "overwrite_modify risk requires requiresConfirmation to be true"
    );
  });

  it("validate passes overwrite_modify with both allowOverwrite and requiresConfirmation", () => {
    const spec = makeValidSpec({
      riskType: "overwrite_modify",
      outputPolicy: {
        mode: "modify_existing",
        allowOverwrite: true,
      },
      requiresConfirmation: true,
    });
    const result = validateSafeTaskSpec(spec);

    // Should not contain overwrite_modify-related issues
    expect(result.issues).not.toContain(
      "overwrite_modify risk requires allowOverwrite to be true"
    );
    expect(result.issues).not.toContain(
      "overwrite_modify risk requires requiresConfirmation to be true"
    );
  });

  // ── delete requires confirmation ─────────────────────────────────────

  it("validate catches delete without requiresConfirmation", () => {
    const spec = makeValidSpec({
      riskType: "delete",
      requiresConfirmation: false,
    });
    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain(
      "delete risk requires requiresConfirmation to be true"
    );
  });

  it("validate passes delete with requiresConfirmation", () => {
    const spec = makeValidSpec({
      riskType: "delete",
      requiresConfirmation: true,
    });
    const result = validateSafeTaskSpec(spec);

    expect(result.issues).not.toContain(
      "delete risk requires requiresConfirmation to be true"
    );
  });

  // ── Multiple issues ───────────────────────────────────────────────────

  it("reports multiple issues simultaneously", () => {
    const spec = makeValidSpec({
      id: "",
      userGoal: "",
      category: "unknown",
      riskType: "overwrite_modify",
      outputPolicy: {
        mode: "modify_existing",
        allowOverwrite: false,
      },
      requiresConfirmation: false,
      missingInfo: ["target path"],
    });

    const result = validateSafeTaskSpec(spec);

    expect(result.valid).toBe(false);
    expect(result.issues).toContain("id must not be empty");
    expect(result.issues).toContain("userGoal must not be empty");
    expect(result.issues).toContain("category is unknown — task category has not been specified");
    expect(result.issues).toContain(
      "overwrite_modify risk requires allowOverwrite to be true"
    );
    expect(result.issues).toContain(
      "overwrite_modify risk requires requiresConfirmation to be true"
    );
    expect(result.issues).toContain("missing information: target path");
  });
});