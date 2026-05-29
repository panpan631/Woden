import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

const SKILLS_PAGE_PATH = join(__dirname, "..", "renderer", "SkillsPage.tsx");

describe("SkillsPage — Controlled Runtime wiring", () => {
  const source = readFileSync(SKILLS_PAGE_PATH, "utf-8");

  it("contains executeControlledRuntime call", () => {
    expect(source).toContain("executeControlledRuntime");
  });

  it("does NOT contain .executeScript(", () => {
    expect(source).not.toContain(".executeScript(");
  });

  it("does NOT contain requestControlledRuntimeExecution", () => {
    expect(source).not.toContain("requestControlledRuntimeExecution");
  });

  it("does NOT contain installPythonDependencies", () => {
    expect(source).not.toContain("installPythonDependencies");
  });
});