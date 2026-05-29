import { describe, it, expect } from "vitest";
import { classifyHubSkill } from "../renderer/components/skills/classifySkillPattern";
import type { HubSkillDefinition } from "../shared/skills/types";

/**
 * Build a minimal HubSkillDefinition for test purposes.
 * All optional fields default to empty/undefined unless provided.
 */
function makeSkill(overrides: Partial<HubSkillDefinition>): HubSkillDefinition {
  return {
    id: "test-skill",
    name: "Test Skill",
    description: "",
    category: "",
    version: "1.0.0",
    kind: "imported",
    icon: "",
    ...overrides,
  };
}

describe("classifyHubSkill — explicit runtime metadata (imported skills)", () => {
  it("category: runtime_tool → launcher", () => {
    const skill = makeSkill({
      category: "runtime_tool",
      runtimePattern: undefined,
      runtimeExecutor: undefined,
    });
    expect(classifyHubSkill(skill)).toBe("launcher");
  });

  it("runtimePattern: launcher → launcher", () => {
    const skill = makeSkill({
      category: "some_other",
      runtimePattern: "launcher",
      runtimeExecutor: undefined,
    });
    expect(classifyHubSkill(skill)).toBe("launcher");
  });

  it("runtimeExecutor: environment_check → launcher", () => {
    const skill = makeSkill({
      category: "some_other",
      runtimePattern: undefined,
      runtimeExecutor: "environment_check",
    });
    expect(classifyHubSkill(skill)).toBe("launcher");
  });

  it("runtimeExecutor: markdown_to_word → launcher", () => {
    const skill = makeSkill({
      category: "some_other",
      runtimePattern: undefined,
      runtimeExecutor: "markdown_to_word",
    });
    expect(classifyHubSkill(skill)).toBe("launcher");
  });
});

describe("classifyHubSkill — fallback behavior (no runtime metadata)", () => {
  it("falls back to interactive for an unknown category with no runtime fields", () => {
    const skill = makeSkill({
      category: "ai 交互",
      runtimePattern: undefined,
      runtimeExecutor: undefined,
    });
    expect(classifyHubSkill(skill)).toBe("interactive");
  });

  it("falls back to interactive for an empty category with no runtime fields", () => {
    const skill = makeSkill({
      category: "",
      runtimePattern: undefined,
      runtimeExecutor: undefined,
    });
    expect(classifyHubSkill(skill)).toBe("interactive");
  });

  it("falls through via heuristic converter → file_pipeline from description containing 转换", () => {
    const skill = makeSkill({
      category: "unknown",
      description: "文件格式转换工具",
      runtimePattern: undefined,
      runtimeExecutor: undefined,
    });
    // capabilityType "converter" maps to "file_pipeline" in classifySkillRuntimePattern
    expect(classifyHubSkill(skill)).toBe("file_pipeline");
  });

  it("falls through to interactive when no heuristic matches", () => {
    const skill = makeSkill({
      category: "uncategorized",
      description: "a simple tool",
      runtimePattern: undefined,
      runtimeExecutor: undefined,
    });
    expect(classifyHubSkill(skill)).toBe("interactive");
  });
});