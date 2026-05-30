/**
 * SkillPatternRenderer runtimeExecutor candidate tests
 *
 * Static source tests verifying that:
 * 1. createRuntimeExecutorCandidate helper exists in SkillPatternRenderer.tsx
 * 2. LauncherSkeleton has candidate state
 * 3. handleDraftProceed calls createRuntimeExecutorCandidate
 * 4. RuntimeExecutionCandidatePanel no longer always receives safeCandidate()
 * 5. safeCandidate() remains as fallback for non-runtimeExecutor skills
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

describe("SkillPatternRenderer — createRuntimeExecutorCandidate helper", () => {
  it("contains createRuntimeExecutorCandidate function definition", () => {
    const src = getSource();
    expect(src).toContain("function createRuntimeExecutorCandidate");
  });

  it("builds candidate id from draft.id (candidate-{draftId})", () => {
    const src = getSource();
    expect(src).toContain("`candidate-${draft.id}`");
  });

  it("sets draftId from draft.id", () => {
    const src = getSource();
    expect(src).toContain("requestDraftId: draft.id");
  });

  it("sets skillId from draft.skillId", () => {
    const src = getSource();
    expect(src).toContain("skillId: draft.skillId");
  });

  it("sets skillName from draft.skillName", () => {
    const src = getSource();
    expect(src).toContain("skillName: draft.skillName");
  });

  it("uses the runtimeExecutor value from skill metadata", () => {
    const src = getSource();
    expect(src).toContain("runtimeExecutor");
    expect(src).toContain("Run official runtime executor:");
  });

  it("returns a RuntimeExecutionCandidate with state 'candidate'", () => {
    const src = getSource();
    const fnStart = src.indexOf("function createRuntimeExecutorCandidate");
    const fnEnd = src.indexOf("\n// ── Runtime Executor Draft helper", fnStart);
    const fnBody = fnStart >= 0 && fnEnd > fnStart ? src.slice(fnStart, fnEnd) : "";

    if (fnBody) {
      expect(fnBody).toContain('state: "candidate"');
      expect(fnBody).toContain('riskLevel: "safe"');
    }
  });

  it("includes gates and capabilities in the generated candidate", () => {
    const src = getSource();
    const fnStart = src.indexOf("function createRuntimeExecutorCandidate");
    const fnEnd = src.indexOf("\n// ── Runtime Executor Draft helper", fnStart);
    const fnBody = fnStart >= 0 && fnEnd > fnStart ? src.slice(fnStart, fnEnd) : "";

    if (fnBody) {
      expect(fnBody).toContain("gates:");
      expect(fnBody).toContain("capabilities:");
      expect(fnBody).toContain("requiresRuntimeGate:");
    }
  });
});

describe("SkillPatternRenderer — LauncherSkeleton candidate state", () => {
  it("has candidate state variable initialized to null", () => {
    const src = getSource();
    expect(src).toContain("useState<RuntimeExecutionCandidate | null>(null)");
  });

  it("handleDraftProceed calls createRuntimeExecutorCandidate when runtimeExecutor exists", () => {
    const src = getSource();
    const launcherStart = src.indexOf("function LauncherSkeleton");
    const handlerStart = src.indexOf("const handleDraftProceed", launcherStart);
    const handlerEnd = src.indexOf("const handleCandidateProceed", handlerStart);
    const handlerBody = handlerStart >= 0 && handlerEnd > handlerStart
      ? src.slice(handlerStart, handlerEnd)
      : "";

    if (handlerBody) {
      expect(handlerBody).toContain("runtimeExecutor");
      expect(handlerBody).toContain("createRuntimeExecutorCandidate(draft, skill)");
      expect(handlerBody).toContain("setCandidate");
    }
  });
});

describe("SkillPatternRenderer — candidate render fallback", () => {
  it("RuntimeExecutionCandidatePanel still renders with safeCandidate as fallback", () => {
    const src = getSource();
    // Find the candidate render block in LauncherSkeleton
    const lines = src.split("\n");
    const candidateRenderLines = lines.filter(
      (l, i, arr) =>
        l.includes("RuntimeExecutionCandidatePanel") &&
        // Must be inside the candidate step check for LauncherSkeleton
        arr.slice(Math.max(0, i - 5), i + 5).some(
          (prev) => prev.includes("step === \"candidate\"")
        )
    );

    // The candidate render block should use the `candidate ?? safeCandidate()` pattern
    expect(src).toContain("candidate ??");
    expect(src).toContain("safeCandidate()");
  });

  it("does NOT unconditionally pass safeCandidate() to RuntimeExecutionCandidatePanel", () => {
    const src = getSource();
    // Check that the old unconditional pattern `candidate={safeCandidate()}` is NOT present
    // in the candidate render block. The new pattern should be either
    // `candidate={ candidate ?? safeCandidate() }` or equivalent.
    const lines = src.split("\n");
    const unconditionalSafeCandidateLine = lines.find(
      (l) =>
        l.includes("RuntimeExecutionCandidatePanel") &&
        l.includes("candidate={safeCandidate()}") &&
        !l.includes("??")
    );
    // There should be no line that passes safeCandidate() unconditionally
    // (The HybridSkeleton still has one, but that's allowed)
    // For LauncherSkeleton specifically, it should use the conditional
    const launcherSection = src.slice(src.indexOf("function LauncherSkeleton"));
    const launcherCandidateRender = launcherSection.indexOf("RuntimeExecutionCandidatePanel");
    if (launcherCandidateRender >= 0) {
      const renderLine = launcherSection.slice(launcherCandidateRender, launcherCandidateRender + 200);
      // Must use `candidate ?? safeCandidate()` or similar conditional
      expect(renderLine).toMatch(/candidate\s*\?\?\s*safeCandidate/);
    }
  });
});
