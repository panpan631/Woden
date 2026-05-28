import { describe, it, expect } from "vitest";
import { classifySkillDefinitionPattern } from "../renderer/SkillsPage";

function makeSkill(category: string, name?: string, description?: string, icon?: string) {
  return {
    id: "test-" + category,
    name: name ?? "Test Skill",
    description: description ?? "",
    category,
    version: "1.0.0",
    kind: "imported" as const,
    icon: icon ?? "",
  };
}

describe("classifySkillDefinitionPattern category mapping", () => {
  it("maps ai_workflow → hybrid", () => {
    const skill = makeSkill("ai_workflow");
    expect(classifySkillDefinitionPattern(skill)).toBe("hybrid");
  });

  it("maps file_processing → file_pipeline", () => {
    const skill = makeSkill("file_processing");
    expect(classifySkillDefinitionPattern(skill)).toBe("file_pipeline");
  });

  it("maps file_pipeline → file_pipeline", () => {
    const skill = makeSkill("file_pipeline");
    expect(classifySkillDefinitionPattern(skill)).toBe("file_pipeline");
  });

  it("maps runtime_tool → launcher", () => {
    const skill = makeSkill("runtime_tool");
    expect(classifySkillDefinitionPattern(skill)).toBe("launcher");
  });

  it("maps runtime_tools → launcher", () => {
    const skill = makeSkill("runtime_tools");
    expect(classifySkillDefinitionPattern(skill)).toBe("launcher");
  });

  it("maps data_table → file_pipeline", () => {
    const skill = makeSkill("data_table");
    expect(classifySkillDefinitionPattern(skill)).toBe("file_pipeline");
  });

  it("maps product_doc → file_pipeline", () => {
    const skill = makeSkill("product_doc");
    expect(classifySkillDefinitionPattern(skill)).toBe("file_pipeline");
  });

  it("maps 文件处理 (Chinese label) → file_pipeline", () => {
    const skill = makeSkill("文件处理");
    expect(classifySkillDefinitionPattern(skill)).toBe("file_pipeline");
  });

  it("maps ai 工作流 (Chinese label) → hybrid", () => {
    const skill = makeSkill("ai 工作流");
    expect(classifySkillDefinitionPattern(skill)).toBe("hybrid");
  });

  it("maps runtime 工具 (Chinese label) → launcher", () => {
    const skill = makeSkill("runtime 工具");
    expect(classifySkillDefinitionPattern(skill)).toBe("launcher");
  });

  it("falls through to interactive for unknown category", () => {
    const skill = makeSkill("ai 交互");
    expect(classifySkillDefinitionPattern(skill)).toBe("interactive");
  });

  it("falls through to interactive for empty category", () => {
    const skill = makeSkill("");
    expect(classifySkillDefinitionPattern(skill)).toBe("interactive");
  });
});

describe("classifySkillDefinitionPattern heuristic fallback", () => {
  it("detects launcher from description containing 启动", () => {
    const skill = makeSkill("unknown", "Start Server", "一键启动开发环境");
    expect(classifySkillDefinitionPattern(skill)).toBe("launcher");
  });

  it("detects launcher from icon containing terminal", () => {
    const skill = makeSkill("unknown", "Run Script", "some task", "terminal");
    expect(classifySkillDefinitionPattern(skill)).toBe("launcher");
  });

  it("detects file_pipeline from description containing 文件", () => {
    const skill = makeSkill("unknown", "Convert Doc", "处理并转换文件");
    expect(classifySkillDefinitionPattern(skill)).toBe("file_pipeline");
  });

  it("detects hybrid when both file ops and AI signals present", () => {
    const skill = makeSkill("unknown", "AI File Analyzer", "ai分析并批量处理pdf");
    expect(classifySkillDefinitionPattern(skill)).toBe("hybrid");
  });
});