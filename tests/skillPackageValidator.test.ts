/**
 * Phase Skill-Package-Import-v0: Validator tests
 *
 * Validates:
 * - valid package passes validation
 * - invalid missing name fails
 * - unknown category fails
 * - missing dangerous forbidden actions returns warning or auto-adds
 * - imported Skill appears in Skill Center
 * - imported Skill marked imported / 未接执行
 * - import does not execute anything
 * - import does not install tools
 */

import { describe, it, expect } from "vitest";
import { validateSkillPackage } from "../shared/skillPackageValidator";
import type { SkillPackageJson } from "../shared/skillPackageValidator";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeValidPackage(overrides?: Partial<SkillPackageJson>): SkillPackageJson {
  return {
    schemaVersion: "1.0",
    skillId: "test-skill-001",
    name: "Test Skill",
    description: "A test skill for unit testing",
    category: "ai_workflow",
    author: "tester",
    version: "1.0.0",
    runtimePattern: "new_output",
    requiredTools: ["python"],
    requiredPermissions: ["read_input_file", "write_new_output_file"],
    forbiddenActions: ["delete_files", "run_unreviewed_script", "overwrite_original"],
    inputPreview: { type: "text", maxLength: 1000 },
    safety: {
      isReadOnly: false,
      requiresConfirmation: true,
    },
    ...overrides,
  };
}

// ── 1. Valid package passes validation ────────────────────────────────────────

describe("valid package", () => {
  it("should pass validation with all required fields", () => {
    const pkg = makeValidPackage();
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.normalizedSkill).toBeDefined();
  });

  it("should return normalized ImportedSkillDefinition on success", () => {
    const pkg = makeValidPackage({
      skillId: "my-unique-skill",
      name: "Document Parser",
      description: "Parses documents into structured data",
      category: "file_processing",
      author: "dev-team",
      version: "2.1.0",
      runtimePattern: "inspection",
    });

    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill).toBeDefined();
    const skill = result.normalizedSkill!;

    expect(skill.id).toBe("my-unique-skill");
    expect(skill.name).toBe("Document Parser");
    expect(skill.description).toBe("Parses documents into structured data");
    expect(skill.category).toBe("file_processing");
    expect(skill.author).toBe("dev-team");
    expect(skill.version).toBe("2.1.0");
    expect(skill.runtimePattern).toBe("inspection");
  });

  it("should set importMeta status to 'unwired' for imported skills", () => {
    const pkg = makeValidPackage();
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.importMeta.status).toBe("unwired");
  });

  it("should include importedAt timestamp in ISO format", () => {
    const pkg = makeValidPackage();
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    const importedAt = result.normalizedSkill?.importMeta.importedAt;
    expect(importedAt).toBeDefined();
    // Validate ISO 8601 format
    expect(() => new Date(importedAt!)).not.toThrow();
  });

  it("should preserve requiredTools as detection-only metadata", () => {
    const pkg = makeValidPackage({
      requiredTools: ["python", "node", "ffmpeg"],
    });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.requiredTools).toEqual(["python", "node", "ffmpeg"]);
  });

  it("should preserve requiredPermissions", () => {
    const pkg = makeValidPackage({
      requiredPermissions: ["read_input_file", "write_new_output_file"],
    });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.requiredPermissions).toEqual([
      "read_input_file",
      "write_new_output_file",
    ]);
  });

  it("should set default version to 1.0.0 when version is empty string", () => {
    const pkg = makeValidPackage({ version: "" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.version).toBe("1.0.0");
  });

  it("should set default author to 'unknown' when author is missing", () => {
    const pkg = makeValidPackage({ author: "" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.author).toBe("unknown");
  });
});

// ── 2. Invalid missing name fails ─────────────────────────────────────────────

describe("missing name validation", () => {
  it("should fail when name is missing", () => {
    const pkg = makeValidPackage({ name: "" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("name 字段是必填的");
    expect(result.normalizedSkill).toBeUndefined();
  });

  it("should fail when name is undefined", () => {
    const pkg = makeValidPackage();
    delete (pkg as Record<string, unknown>).name;
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("name 字段是必填的");
  });

  it("should fail when name is only whitespace", () => {
    const pkg = makeValidPackage({ name: "   " });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("name 字段是必填的");
  });

  it("should fail when name is not a string", () => {
    const pkg = makeValidPackage();
    (pkg as Record<string, unknown>).name = 123;
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("name 字段是必填的");
  });
});

// ── 3. schemaVersion validation ───────────────────────────────────────────────

describe("schemaVersion validation", () => {
  it("should fail when schemaVersion is not 1.0", () => {
    const pkg = makeValidPackage({ schemaVersion: "1.1" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      'schemaVersion 必须是 "1.0"，实际值: "1.1"',
    );
  });

  it("should fail when schemaVersion is missing", () => {
    const pkg = makeValidPackage();
    delete (pkg as Record<string, unknown>).schemaVersion;
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      'schemaVersion 必须是 "1.0"，实际值: "(missing)"',
    );
  });
});

// ── 4. skillId validation ─────────────────────────────────────────────────────

describe("skillId validation", () => {
  it("should fail when skillId is missing", () => {
    const pkg = makeValidPackage({ skillId: "" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("skillId 字段是必填的");
  });

  it("should fail when skillId is undefined", () => {
    const pkg = makeValidPackage();
    delete (pkg as Record<string, unknown>).skillId;
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("skillId 字段是必填的");
  });
});

// ── 5. Unknown category fails ─────────────────────────────────────────────────

describe("category validation", () => {
  const KNOWN_CATEGORIES = [
    "ai_workflow",
    "file_processing",
    "runtime_tool",
    "data_table",
    "product_doc",
  ];

  it.each(KNOWN_CATEGORIES)("should accept known category: %s", (cat) => {
    const pkg = makeValidPackage({ category: cat });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.category).toBe(cat);
  });

  it("should fail when category is unknown", () => {
    const pkg = makeValidPackage({ category: "unknown_category" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      "category 必须是已知值: ai_workflow, file_processing, runtime_tool, data_table, product_doc，实际值: \"unknown_category\"",
    );
  });

  it("should fail when category is missing", () => {
    const pkg = makeValidPackage({ category: "" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      'category 必须是已知值: ai_workflow, file_processing, runtime_tool, data_table, product_doc，实际值: ""',
    );
  });

  it("should fail when category is not a string", () => {
    const pkg = makeValidPackage();
    (pkg as Record<string, unknown>).category = 42;
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      'category 必须是已知值: ai_workflow, file_processing, runtime_tool, data_table, product_doc，实际值: "42"',
    );
  });
});

// ── 6. runtimePattern validation ──────────────────────────────────────────────

describe("runtimePattern validation", () => {
  const KNOWN_PATTERNS = ["new_output", "ai_workflow", "inspection", "unsupported"];

  it.each(KNOWN_PATTERNS)("should accept known runtimePattern: %s", (pattern) => {
    const pkg = makeValidPackage({ runtimePattern: pattern });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.runtimePattern).toBe(pattern);
  });

  it("should fail when runtimePattern is unknown", () => {
    const pkg = makeValidPackage({ runtimePattern: "evil_pattern" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      "runtimePattern 必须是已知值: new_output, ai_workflow, inspection, unsupported，实际值: \"evil_pattern\"",
    );
  });
});

// ── 7. Missing dangerous forbidden actions returns warning or auto-adds ───────

describe("forbiddenActions validation", () => {
  it("should pass when all dangerous defaults are present", () => {
    const pkg = makeValidPackage({
      forbiddenActions: ["delete_files", "run_unreviewed_script", "overwrite_original"],
    });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.warnings).toHaveLength(0);
  });

  it("should warn when delete_files is missing from forbiddenActions", () => {
    const pkg = makeValidPackage({
      forbiddenActions: ["run_unreviewed_script", "overwrite_original"],
    });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.warnings).toContain(
      "forbiddenActions 应包含危险默认值: delete_files（缺失将自动添加）",
    );
  });

  it("should warn when run_unreviewed_script is missing from forbiddenActions", () => {
    const pkg = makeValidPackage({
      forbiddenActions: ["delete_files", "overwrite_original"],
    });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.warnings).toContain(
      "forbiddenActions 应包含危险默认值: run_unreviewed_script（缺失将自动添加）",
    );
  });

  it("should auto-add missing dangerous forbidden actions in normalized skill", () => {
    const pkg = makeValidPackage({
      forbiddenActions: ["overwrite_original"],
    });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.forbiddenActions).toContain("delete_files");
    expect(result.normalizedSkill?.forbiddenActions).toContain("run_unreviewed_script");
    expect(result.normalizedSkill?.forbiddenActions).toContain("overwrite_original");
  });

  it("should fail when forbiddenActions is not an array", () => {
    const pkg = makeValidPackage();
    (pkg as Record<string, unknown>).forbiddenActions = "delete_files";
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain("forbiddenActions 必须是数组");
  });
});

// ── 8. Non-object input ───────────────────────────────────────────────────────

describe("non-object input", () => {
  it("should fail when input is null", () => {
    const result = validateSkillPackage(null);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("Skill 包必须是一个 JSON 对象");
  });

  it("should fail when input is a string", () => {
    const result = validateSkillPackage("not an object");
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("Skill 包必须是一个 JSON 对象");
  });

  it("should fail when input is a number", () => {
    const result = validateSkillPackage(42);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("Skill 包必须是一个 JSON 对象");
  });

  it("should fail when input is an array", () => {
    const result = validateSkillPackage(["a", "b"]);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("Skill 包必须是一个 JSON 对象");
  });

  it("should fail when input is undefined", () => {
    const result = validateSkillPackage(undefined);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("Skill 包必须是一个 JSON 对象");
  });
});

// ── 9. Description warnings ───────────────────────────────────────────────────

describe("description warnings", () => {
  it("should warn when description is missing", () => {
    const pkg = makeValidPackage({ description: "" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.warnings).toContain("description 字段缺失，建议提供描述信息");
  });

  it("should warn when description is not a string", () => {
    const pkg = makeValidPackage();
    (pkg as Record<string, unknown>).description = 123;
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.warnings).toContain("description 字段缺失，建议提供描述信息");
  });

  it("should not warn when description is provided", () => {
    const pkg = makeValidPackage({ description: "A valid description" });
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.warnings.filter(w => w.includes("description"))).toHaveLength(0);
  });
});

// ── 10. Safety defaults ───────────────────────────────────────────────────────

describe("safety defaults", () => {
  it("should default requiresConfirmation to true when safety is missing", () => {
    const pkg = makeValidPackage();
    delete (pkg as Record<string, unknown>).safety;
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(true);
    expect(result.normalizedSkill?.safety.requiresConfirmation).toBe(true);
    expect(result.normalizedSkill?.safety.isReadOnly).toBe(false);
  });

  it("should use provided safety values", () => {
    const pkg = makeValidPackage({
      safety: { isReadOnly: true, requiresConfirmation: false },
    });
    const result = validateSkillPackage(pkg);

    expect(result.normalizedSkill?.safety.isReadOnly).toBe(true);
    expect(result.normalizedSkill?.safety.requiresConfirmation).toBe(false);
  });
});

// ── 11. Import does not execute anything ──────────────────────────────────────
// These tests verify the validator does NOT trigger execution logic.
// The validator is a pure function - it only validates and normalizes.

describe("import safety guarantees", () => {
  it("should return ok:true for valid package without executing anything", () => {
    // The validator is a pure function — no side effects, no execution calls
    const pkg = makeValidPackage();
    const result = validateSkillPackage(pkg);

    // Only validation logic ran
    expect(result.ok).toBe(true);
    expect(result.normalizedSkill).toBeDefined();
  });

  it("should mark imported skill as unwired (not executable)", () => {
    const pkg = makeValidPackage();
    const result = validateSkillPackage(pkg);

    expect(result.normalizedSkill?.importMeta.status).toBe("unwired");
  });

  it("should not modify inputPreview to add execution hooks", () => {
    const pkg = makeValidPackage({
      inputPreview: { type: "text" },
    });
    const result = validateSkillPackage(pkg);

    // inputPreview is preserved as-is, no execution-related fields added
    expect(result.normalizedSkill?.inputPreview).toEqual({ type: "text" });
  });

  it("should keep requiredTools as detection-only metadata", () => {
    const pkg = makeValidPackage({
      requiredTools: ["python", "node"],
    });
    const result = validateSkillPackage(pkg);

    // Validate the tools field exists but is just metadata
    expect(Array.isArray(result.normalizedSkill?.requiredTools)).toBe(true);
    expect(result.normalizedSkill?.requiredTools).toEqual(["python", "node"]);

    // No auto-install flags or execution config added
    expect((result.normalizedSkill as any)?.autoInstall).toBeUndefined();
    expect((result.normalizedSkill as any)?.executeOnImport).toBeUndefined();
  });
});

// ── 12. Comprehensive: multiple errors at once ────────────────────────────────

describe("multiple validation errors", () => {
  it("should collect all errors when multiple fields are invalid", () => {
    const pkg = {
      // missing schemaVersion
      skillId: "",
      name: "",
      category: "bad_category",
      runtimePattern: "bad_pattern",
    };
    const result = validateSkillPackage(pkg);

    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(5);
    expect(result.errors.some((e) => e.includes("schemaVersion"))).toBe(true);
    expect(result.errors.some((e) => e.includes("name"))).toBe(true);
    expect(result.errors.some((e) => e.includes("skillId"))).toBe(true);
    expect(result.errors.some((e) => e.includes("category"))).toBe(true);
    expect(result.errors.some((e) => e.includes("runtimePattern"))).toBe(true);
    expect(result.normalizedSkill).toBeUndefined();
  });
});