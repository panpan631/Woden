import { describe, it, expect } from "vitest";
import { buildSkillCreationPrompt } from "../shared/skillCreationPrompt";

describe("buildSkillCreationPrompt", () => {
  it("includes the user goal in the prompt", () => {
    const prompt = buildSkillCreationPrompt("I need a CAD DXF viewer");
    expect(prompt).toContain("I need a CAD DXF viewer");
  });

  it("instructs the AI to output SkillIntent JSON", () => {
    const prompt = buildSkillCreationPrompt("test");
    expect(prompt).toContain("SkillIntent");
    expect(prompt).toContain("intentType");
    expect(prompt).toContain("canProceedToDraft");
    expect(prompt).toContain("rejectionReason");
  });

  it("forbids code generation", () => {
    const prompt = buildSkillCreationPrompt("test");
    expect(prompt).toContain("MUST NOT generate any code");
    expect(prompt).toContain("MUST NOT output markdown code fences");
    expect(prompt).toContain("MUST NOT execute anything");
    expect(prompt).toContain("MUST NOT save a skill");
  });

  it("mentions all capability types", () => {
    const prompt = buildSkillCreationPrompt("test");
    expect(prompt).toContain("file_workflow");
    expect(prompt).toContain("data_processing");
    expect(prompt).toContain("viewer");
    expect(prompt).toContain("converter");
    expect(prompt).toContain("network_lookup");
    expect(prompt).toContain("unknown");
  });

  it("mentions all risk levels", () => {
    const prompt = buildSkillCreationPrompt("test");
    expect(prompt).toContain("low");
    expect(prompt).toContain("medium");
    expect(prompt).toContain("high");
    expect(prompt).toContain("unknown");
  });

  it("includes network_lookup guidelines", () => {
    const prompt = buildSkillCreationPrompt("test");
    expect(prompt).toContain("network_lookup");
    expect(prompt).toContain("data source");
    expect(prompt).toContain("region");
  });

  it("includes missing info guidelines", () => {
    const prompt = buildSkillCreationPrompt("test");
    expect(prompt).toContain("missingInfo");
    expect(prompt).toContain("make me a useful skill");
    expect(prompt).toContain("CAD DXF viewer");
  });

  it("includes rejection guidelines", () => {
    const prompt = buildSkillCreationPrompt("test");
    expect(prompt).toContain("rejectionReason");
    expect(prompt).toContain("illegal, unsafe");
  });

  it("returns a string with reasonable length", () => {
    const prompt = buildSkillCreationPrompt("Short request");
    expect(prompt.length).toBeGreaterThan(200);
    expect(prompt.length).toBeLessThan(5000);
  });

  it("is deterministic (same input → same output)", () => {
    const p1 = buildSkillCreationPrompt("Build a converter");
    const p2 = buildSkillCreationPrompt("Build a converter");
    expect(p1).toBe(p2);
  });
});