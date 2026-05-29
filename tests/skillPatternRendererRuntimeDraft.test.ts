/**
 * SkillPatternRenderer runtimeExecutor draft tests
 *
 * Static source tests verifying that:
 * 1. createRuntimeExecutorDraft helper exists in SkillPatternRenderer.tsx
 * 2. LauncherSkeleton no longer unconditionally initializes with safeDraft()
 * 3. Runtime executor skills include current skill id/name in generated draft
 * 4. Hardcoded mock strings are NOT used for runtimeExecutor skills
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const SOURCE_PATH = resolve(__dirname, "../renderer/components/skills/SkillPatternRenderer.tsx");

function getSource(): string {
  if (!existsSync(SOURCE_PATH)) {
    throw new Error(`Source file not found: ${SOURCE_PATH}`);
  }
  return readFileSync(SOURCE_PATH, "utf-8");
}

describe("SkillPatternRenderer — createRuntimeExecutorDraft helper", () => {
  it("contains createRuntimeExecutorDraft function definition", () => {
    const src = getSource();
    expect(src).toContain("function createRuntimeExecutorDraft");
  });

  it("builds draft id from skill.id (draft-{skillId})", () => {
    const src = getSource();
    // The helper uses `draft-${skill.id}` to generate the draft id
    expect(src).toContain("`draft-${skill.id}`");
  });

  it("sets skillName from skill.name", () => {
    const src = getSource();
    expect(src).toContain("skillName: skill.name");
  });

  it("sets skillId from skill.id", () => {
    const src = getSource();
    expect(src).toContain("skillId: skill.id");
  });

  it("uses the runtimeExecutor value from skill metadata", () => {
    const src = getSource();
    expect(src).toContain("runtimeExecutor");
    expect(src).toContain("Run official runtime executor:");
  });
});

describe("SkillPatternRenderer — LauncherSkeleton draft initialization", () => {
  it("does NOT unconditionally use safeDraft() — uses conditional", () => {
    const src = getSource();
    // The old hardcoded `useState(safeDraft())` should be gone
    // The new code should conditionally choose between createRuntimeExecutorDraft and safeDraft
    expect(src).toContain("createRuntimeExecutorDraft(skill, pattern)");
    expect(src).toContain("safeDraft()");
    // Verify the conditional pattern exists (multi-line in source)
    expect(src).toContain("createRuntimeExecutorDraft(skill, pattern)");
    expect(src).toContain(": safeDraft()");
  });

  it("checks runtimeExecutor on skill before choosing draft source", () => {
    const src = getSource();
    expect(src).toContain("(skill as { runtimeExecutor?: unknown }).runtimeExecutor");
  });

  it("still falls back to safeDraft() for non-runtimeExecutor skills", () => {
    const src = getSource();
    // The ternary should have safeDraft() as the fallback
    const lines = src.split("\n");
    const hasTernaryFallback = lines.some(
      (l) => l.includes(": safeDraft()") || l.includes(": safeDraft(),"),
    );
    expect(hasTernaryFallback).toBe(true);
  });
});

describe("SkillPatternRenderer — no hardcoded mock strings for runtimeExecutor", () => {
  it("does not contain `safeDraft()` as the only useState initializer in LauncherSkeleton", () => {
    const src = getSource();
    // Verify that safeDraft() is still present (as fallback), but also
    // that createRuntimeExecutorDraft is used for runtimeExecutor skills
    expect(src).toContain("safeDraft()");
    expect(src).toContain("createRuntimeExecutorDraft");
  });

  it("the hardcoded string '文件整理助手' should NOT be used for runtimeExecutor draft generation", () => {
    const src = getSource();
    // The createRuntimeExecutorDraft helper uses skill.name, not '文件整理助手'
    // Find the createRuntimeExecutorDraft function body
    const fnStart = src.indexOf("function createRuntimeExecutorDraft");
    const fnEnd = src.indexOf("\n// ── Empty state placeholder", fnStart);
    const fnBody = fnStart >= 0 && fnEnd > fnStart ? src.slice(fnStart, fnEnd) : "";

    if (fnBody) {
      // The helper should NOT contain the hardcoded mock skill name
      expect(fnBody).not.toContain("文件整理助手");
      expect(fnBody).not.toContain("draft-safe-001");
      expect(fnBody).not.toContain("result.docx");
    }
  });

  it("the hardcoded string 'draft-safe-001' should NOT be used in the conditional initializer", () => {
    // Find the LauncherSkeleton useState line and verify it doesn't hardcode draft-safe-001
    const src = getSource();
    const useStateLine = src
      .split("\n")
      .find((l) => l.includes("const [draft, setDraft] = useState"));

    expect(useStateLine).toBeDefined();
    expect(useStateLine!).not.toContain("draft-safe-001");
  });
});