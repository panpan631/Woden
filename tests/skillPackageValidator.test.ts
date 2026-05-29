/**
 * Tests for Skill Package Validator v0
 *
 * Covers:
 * 1. Valid skill with runtimePattern="launcher" and runtimeExecutor="environment_check"
 * 2. Rejects runtimePattern="environment_check" (not a UI flow pattern)
 * 3. Rejects runtime_tool without runtimeExecutor
 * 4. Rejects runtimeExecutor with unknown value
 * 5. Accepts interactive skill without runtimeExecutor
 */

import { describe, it, expect } from "vitest";
import { validateSkillPackage } from "../shared/skillPackageValidator";

describe("validateSkillPackage — runtimePattern / runtimeExecutor", () => {
  const validMinimal: Record<string, unknown> = {
    schemaVersion: "1.0",
    skillId: "test-environment-check",
    name: "Environment Check Test",
    description: "Test Controlled Runtime environment_check execution.",
    category: "runtime_tool",
    runtimePattern: "launcher",
    runtimeExecutor: "environment_check",
    requiredPermissions: [],
    requiredTools: [],
    forbiddenActions: ["delete_files", "run_unreviewed_script"],
  };

  it("accepts valid skill with runtimePattern='launcher' and runtimeExecutor='environment_check'", () => {
    const result = validateSkillPackage(validMinimal);
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.normalizedSkill).toBeDefined();
    expect(result.normalizedSkill!.runtimePattern).toBe("launcher");
    expect(result.normalizedSkill!.runtimeExecutor).toBe("environment_check");
  });

  it("rejects runtimePattern='environment_check' (not a UI flow pattern)", () => {
    const pkg = {
      ...validMinimal,
      runtimePattern: "environment_check",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    // Should complain that runtimePattern is not a known UI flow pattern
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some((e) => e.includes("runtimePattern"))).toBe(true);
  });

  it("rejects runtime_tool category without runtimeExecutor", () => {
    const pkg = {
      ...validMinimal,
      runtimeExecutor: undefined,
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("runtimeExecutor") || e.includes("runtime_tool"))).toBe(true);
  });

  it("rejects runtime_tool with empty runtimeExecutor", () => {
    const pkg = {
      ...validMinimal,
      runtimeExecutor: "",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("runtimeExecutor") || e.includes("runtime_tool"))).toBe(true);
  });

  it("rejects unknown runtimeExecutor value", () => {
    const pkg = {
      ...validMinimal,
      runtimeExecutor: "unknown_executor",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("runtimeExecutor"))).toBe(true);
  });

  it("accepts non-runtime_tool skill without runtimeExecutor", () => {
    const pkg = {
      ...validMinimal,
      category: "ai_workflow",
      runtimeExecutor: undefined,
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(true);
    expect(result.normalizedSkill).toBeDefined();
    expect(result.normalizedSkill!.runtimeExecutor).toBeUndefined();
  });

  it("accepts runtimeExecutor='markdown_to_word'", () => {
    const pkg = {
      ...validMinimal,
      runtimeExecutor: "markdown_to_word",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(true);
    expect(result.normalizedSkill!.runtimeExecutor).toBe("markdown_to_word");
  });

  it("rejects runtimePattern='new_output' (legacy import pattern)", () => {
    const pkg = {
      ...validMinimal,
      runtimePattern: "new_output",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("runtimePattern"))).toBe(true);
  });

  it("rejects runtimePattern='ai_workflow' (legacy import pattern)", () => {
    const pkg = {
      ...validMinimal,
      runtimePattern: "ai_workflow",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("runtimePattern"))).toBe(true);
  });

  it("rejects runtimePattern='inspection' (legacy import pattern)", () => {
    const pkg = {
      ...validMinimal,
      runtimePattern: "inspection",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("runtimePattern"))).toBe(true);
  });

  it("rejects runtimePattern='unsupported' (legacy import pattern)", () => {
    const pkg = {
      ...validMinimal,
      runtimePattern: "unsupported",
    };
    const result = validateSkillPackage(pkg);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("runtimePattern"))).toBe(true);
  });

  it("accepts all valid UI flow patterns: interactive, file_pipeline, hybrid, launcher", () => {
    const patterns = ["interactive", "file_pipeline", "hybrid", "launcher"];
    for (const pattern of patterns) {
      const pkg = {
        ...validMinimal,
        runtimePattern: pattern,
        // For non-launcher patterns, executor is optional
        category: "ai_workflow",
        runtimeExecutor: undefined,
      };
      const result = validateSkillPackage(pkg);
      expect(result.ok).toBe(true);
      expect(result.normalizedSkill!.runtimePattern).toBe(pattern);
    }
  });
});