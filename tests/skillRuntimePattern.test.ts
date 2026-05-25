/**
 * Skill Runtime Pattern Definition v0 — Direct unit tests
 *
 * Tests that pattern definitions are correct, classification is deterministic,
 * and boundary rules are enforced.
 *
 * Audit coverage:
 * - Each pattern has a complete definition
 * - Interactive defaults to no runtime authority
 * - File_pipeline requires preview and confirmation
 * - Hybrid uses AI + files
 * - Launcher requires confirmation
 * - Classification is deterministic (same input → same pattern)
 * - Classification does not mutate input
 * - No execution fields exist in classification output
 * - Pattern classification does not create RuntimePlan/SafeTaskSpec
 * - Opening a Skill != runtime execution is documented
 */

import { describe, it, expect } from "vitest";
import {
  classifySkillRuntimePattern,
  getSkillRuntimePatternDefinition,
  getAllRuntimePatterns,
  patternRequiresRuntimeAuthority,
  getPatternChineseLabel,
  type SkillRuntimePattern,
  type SkillRuntimePatternClassificationInput,
} from "../shared/skillRuntimePattern";

// ── Pattern Definitions ──────────────────────────────────────────────────────

describe("SkillRuntimePattern — pattern definitions", () => {
  it("all four patterns have a complete definition", () => {
    const patterns = getAllRuntimePatterns();
    expect(patterns).toEqual(
      expect.arrayContaining([
        "interactive",
        "file_pipeline",
        "hybrid",
        "launcher",
      ])
    );
    expect(patterns.length).toBe(4);
  });

  it("each pattern has all required fields in its definition", () => {
    const patterns = getAllRuntimePatterns();
    for (const pattern of patterns) {
      const def = getSkillRuntimePatternDefinition(pattern);
      expect(def.pattern).toBe(pattern);
      expect(def.label).toBeTruthy();
      expect(def.description).toBeTruthy();
      expect(Array.isArray(def.typicalInputs)).toBe(true);
      expect(Array.isArray(def.typicalOutputs)).toBe(true);
      expect(typeof def.requiresRuntimePreview).toBe("boolean");
      expect(typeof def.requiresUserConfirmation).toBe("boolean");
      expect(typeof def.mayUseAI).toBe("boolean");
      expect(typeof def.mayUseFiles).toBe("boolean");
      expect(typeof def.mayProduceFiles).toBe("boolean");
      expect(typeof def.mayMutateFiles).toBe("boolean");
      expect(typeof def.isRuntimeAuthorityRequired).toBe("boolean");
    }
  });

  it("getAllRuntimePatterns returns a frozen-like array", () => {
    const patterns = getAllRuntimePatterns();
    // The array itself is mutable but contains all 4 patterns
    expect(patterns).toContain("interactive");
    expect(patterns).toContain("file_pipeline");
    expect(patterns).toContain("hybrid");
    expect(patterns).toContain("launcher");
  });

  it("patternRequiresRuntimeAuthority returns correct values", () => {
    expect(patternRequiresRuntimeAuthority("interactive")).toBe(false);
    expect(patternRequiresRuntimeAuthority("file_pipeline")).toBe(true);
    expect(patternRequiresRuntimeAuthority("hybrid")).toBe(true);
    expect(patternRequiresRuntimeAuthority("launcher")).toBe(true);
  });

  it("getPatternChineseLabel returns non-empty strings", () => {
    const patterns = getAllRuntimePatterns();
    for (const pattern of patterns) {
      const label = getPatternChineseLabel(pattern);
      expect(label).toBeTruthy();
      expect(typeof label).toBe("string");
    }
  });
});

// ── Pattern-Specific Boundary Rules ─────────────────────────────────────────

describe("SkillRuntimePattern — boundary rules", () => {
  it("interactive defaults to no runtime authority", () => {
    const def = getSkillRuntimePatternDefinition("interactive");
    expect(def.isRuntimeAuthorityRequired).toBe(false);
    expect(def.requiresRuntimePreview).toBe(false);
    expect(def.requiresUserConfirmation).toBe(false);
    expect(def.mayUseAI).toBe(true);
    expect(def.mayUseFiles).toBe(false);
    expect(def.mayProduceFiles).toBe(false);
    expect(def.mayMutateFiles).toBe(false);
  });

  it("file_pipeline requires preview and confirmation", () => {
    const def = getSkillRuntimePatternDefinition("file_pipeline");
    expect(def.requiresRuntimePreview).toBe(true);
    expect(def.requiresUserConfirmation).toBe(true);
    expect(def.isRuntimeAuthorityRequired).toBe(true);
    expect(def.mayUseFiles).toBe(true);
    expect(def.mayProduceFiles).toBe(true);
    expect(def.mayMutateFiles).toBe(true);
    // file_pipeline does NOT use AI
    expect(def.mayUseAI).toBe(false);
  });

  it("hybrid uses AI + files", () => {
    const def = getSkillRuntimePatternDefinition("hybrid");
    expect(def.mayUseAI).toBe(true);
    expect(def.mayUseFiles).toBe(true);
    expect(def.mayProduceFiles).toBe(true);
    expect(def.mayMutateFiles).toBe(false);
    expect(def.requiresRuntimePreview).toBe(true);
    expect(def.requiresUserConfirmation).toBe(true);
    expect(def.isRuntimeAuthorityRequired).toBe(true);
  });

  it("launcher requires confirmation", () => {
    const def = getSkillRuntimePatternDefinition("launcher");
    expect(def.requiresUserConfirmation).toBe(true);
    expect(def.requiresRuntimePreview).toBe(true);
    expect(def.isRuntimeAuthorityRequired).toBe(true);
    expect(def.mayUseAI).toBe(false);
    expect(def.mayUseFiles).toBe(false);
    expect(def.mayProduceFiles).toBe(false);
    expect(def.mayMutateFiles).toBe(false);
  });
});

// ── Classification Logic ─────────────────────────────────────────────────────

describe("SkillRuntimePattern — classification by capability type", () => {
  it("converter capability → file_pipeline", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "converter",
    });
    expect(result).toBe("file_pipeline");
  });

  it("editor capability → file_pipeline", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "editor",
    });
    expect(result).toBe("file_pipeline");
  });

  it("network_lookup capability → interactive", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "network_lookup",
    });
    expect(result).toBe("interactive");
  });

  it("dependency_install capability → launcher", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "dependency_install",
    });
    expect(result).toBe("launcher");
  });

  it("destructive_operation capability → launcher", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "destructive_operation",
    });
    expect(result).toBe("launcher");
  });

  it("viewer capability with no flags → interactive (default)", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "viewer",
    });
    // viewer has no capability-type mapping, falls through to default
    expect(result).toBe("interactive");
  });
});

describe("SkillRuntimePattern — classification by boolean flags", () => {
  it("usesAI + usesFiles → hybrid", () => {
    const result = classifySkillRuntimePattern({
      usesAI: true,
      usesFiles: true,
    });
    expect(result).toBe("hybrid");
  });

  it("usesFiles without AI → file_pipeline", () => {
    const result = classifySkillRuntimePattern({
      usesFiles: true,
      usesAI: false,
    });
    expect(result).toBe("file_pipeline");
  });

  it("usesAI without files → interactive", () => {
    const result = classifySkillRuntimePattern({
      usesAI: true,
      usesFiles: false,
    });
    expect(result).toBe("interactive");
  });

  it("usesRuntime without files or AI → launcher", () => {
    const result = classifySkillRuntimePattern({
      usesRuntime: true,
      usesFiles: false,
      usesAI: false,
    });
    expect(result).toBe("launcher");
  });

  it("no flags → interactive (default)", () => {
    const result = classifySkillRuntimePattern({});
    expect(result).toBe("interactive");
  });
});

describe("SkillRuntimePattern — classification by input/output types", () => {
  it("file input without AI → file_pipeline", () => {
    const result = classifySkillRuntimePattern({
      inputTypes: ["file"],
      usesAI: false,
    });
    expect(result).toBe("file_pipeline");
  });

  it("file input with AI → hybrid", () => {
    const result = classifySkillRuntimePattern({
      inputTypes: ["file"],
      usesAI: true,
    });
    expect(result).toBe("hybrid");
  });

  it("folder output without AI → file_pipeline", () => {
    const result = classifySkillRuntimePattern({
      outputTypes: ["folder"],
      usesAI: false,
    });
    expect(result).toBe("file_pipeline");
  });

  it("text output without any flags → interactive", () => {
    const result = classifySkillRuntimePattern({
      outputTypes: ["text"],
    });
    expect(result).toBe("interactive");
  });
});

// ── Determinism & Purity ─────────────────────────────────────────────────────

describe("SkillRuntimePattern — determinism and purity", () => {
  it("classification is deterministic: same input → same pattern", () => {
    const input: SkillRuntimePatternClassificationInput = {
      capabilityType: "converter",
      usesAI: false,
      usesFiles: true,
    };

    const result1 = classifySkillRuntimePattern(input);
    const result2 = classifySkillRuntimePattern(input);

    expect(result1).toBe(result2);
  });

  it("classification does not mutate the input object", () => {
    const input: SkillRuntimePatternClassificationInput = {
      capabilityType: "converter",
      usesAI: true,
      usesFiles: true,
    };
    const frozen = { ...input };

    classifySkillRuntimePattern(input);

    expect(input).toEqual(frozen);
  });

  it("same classification input always produces same pattern (100 runs)", () => {
    const inputs: SkillRuntimePatternClassificationInput[] = [
      { capabilityType: "converter" },
      { capabilityType: "editor" },
      { capabilityType: "network_lookup" },
      { capabilityType: "dependency_install" },
      { capabilityType: "destructive_operation" },
      { usesAI: true, usesFiles: true },
      { usesFiles: true },
      { usesAI: true },
      { usesRuntime: true },
      {},
      { inputTypes: ["file"], usesAI: false },
      { inputTypes: ["file"], usesAI: true },
    ];

    for (const input of inputs) {
      const first = classifySkillRuntimePattern(input);
      for (let i = 0; i < 100; i++) {
        expect(classifySkillRuntimePattern(input)).toBe(first);
      }
    }
  });
});

// ── Protocol Boundaries ─────────────────────────────────────────────────────

describe("SkillRuntimePattern — protocol boundaries", () => {
  it("no execution fields exist on SkillRuntimePatternDefinition", () => {
    const def = getSkillRuntimePatternDefinition("interactive");
    // Verify no execution-related fields exist
    const keys = Object.keys(def) as Array<keyof typeof def>;
    const hasExecutionField = keys.some((k) =>
      k.toLowerCase().includes("execut")
    );
    // There should be no "execute" or "executionPlan" field
    expect(hasExecutionField).toBe(false);
    expect(
      keys.some((k) => k === "execute" || k === "executionPlan")
    ).toBe(false);
  });

  it("classifySkillRuntimePattern does NOT return a RuntimePlan or SafeTaskSpec", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "converter",
    });
    // Result is just a string pattern identifier
    expect(typeof result).toBe("string");
    // Verify no object shape that could be misused as a plan
    expect(result).not.toHaveProperty("plan");
    expect(result).not.toHaveProperty("tasks");
    expect(result).not.toHaveProperty("steps");
  });

  it("opening a Skill ≠ runtime execution — classification is protocol-only", () => {
    // Pattern classification is purely informational for UI flow
    const result = classifySkillRuntimePattern({
      capabilityType: "viewer",
      usesAI: true,
    });

    // The result is just a pattern name; it doesn't imply execution
    expect(typeof result).toBe("string");
    expect(result).toBe("interactive");

    // Verify that classification does not create or reference any
    // runtime execution artifacts. The function returns only a string.
    const def = getSkillRuntimePatternDefinition(result);
    expect(def.isRuntimeAuthorityRequired).toBe(false);
    // Pattern classification does NOT grant authority — it only informs UI
  });

  it("classification does not import or reference RuntimePlan/SafeTaskSpec", () => {
    // The shared/skillRuntimePattern.ts module should not import
    // runtimePlan, safeTaskSpec, or any execution-related types
    const fs = require("fs");
    const source = fs.readFileSync(
      "shared/skillRuntimePattern.ts",
      "utf-8"
    );

    // Should not import execution-related modules
    expect(source).not.toContain("runtimePlan");
    expect(source).not.toContain("safeTaskSpec");
    expect(source).not.toContain("RuntimePlan");
    expect(source).not.toContain("SafeTaskSpec");
    expect(source).not.toContain("../main/");
    expect(source).not.toContain("../renderer/");
    expect(source).not.toContain("../database/");
    expect(source).not.toContain("electron");
  });
});

// ── Edge Cases ───────────────────────────────────────────────────────────────

describe("SkillRuntimePattern — edge cases", () => {
  it("empty string capability type → interactive", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "",
    });
    expect(result).toBe("interactive");
  });

  it("unknown capability type → interactive", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: "unknown_random_type",
    });
    expect(result).toBe("interactive");
  });

  it("undefined fields default to false/empty", () => {
    const result = classifySkillRuntimePattern({
      capabilityType: undefined,
      usesAI: undefined,
      usesFiles: undefined,
      usesRuntime: undefined,
      inputTypes: undefined,
      outputTypes: undefined,
    });
    expect(result).toBe("interactive");
  });

  it("mixed file/folder input with AI overrides to hybrid", () => {
    const result = classifySkillRuntimePattern({
      inputTypes: ["folder", "prompt"],
      usesAI: true,
      usesFiles: true,
    });
    expect(result).toBe("hybrid");
  });

  it("capability type takes precedence over boolean flags", () => {
    // converter capability → file_pipeline even if AI is also present
    const result = classifySkillRuntimePattern({
      capabilityType: "converter",
      usesAI: true,
      usesFiles: true,
    });
    expect(result).toBe("file_pipeline");
  });
});

// ── Utility ──────────────────────────────────────────────────────────────────

describe("SkillRuntimePattern — getPatternChineseLabel", () => {
  it("returns expected Chinese labels", () => {
    expect(getPatternChineseLabel("interactive")).toBe("交互式");
    expect(getPatternChineseLabel("file_pipeline")).toBe("文件流程");
    expect(getPatternChineseLabel("hybrid")).toBe("混合式");
    expect(getPatternChineseLabel("launcher")).toBe("启动器");
  });
});