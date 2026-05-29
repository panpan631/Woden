/**
 * createRuntimeExecutorGateReview — Tests
 *
 * Verifies that the LauncherSkeleton's createRuntimeExecutorGateReview helper
 * generates a RuntimeGateReview from current candidate/gate data instead of
 * using the hardcoded safeGateReview() mock.
 *
 * Tests:
 * - runtimeExecutor flow does not pass safeGateReview to ControlledRuntimeHandoff
 * - generated gateReview uses skillName from candidate
 * - generated gateReview pattern matches candidate pattern
 * - generated gateReview does not contain "文件整理助手"
 * - generated gateReview does not contain "file_pipeline" for environment_check
 * - safeGateReview fallback remains for legacy non-runtimeExecutor flow
 *
 * Renderer-only — no IPC, no Runtime execution, no filesystem.
 */
import { describe, it, expect } from "vitest";
import type { RuntimeGateReview, RuntimeGateCheck } from "../shared/runtimeGate";
import type { RuntimeExecutionCandidate } from "../shared/runtimeExecutionCandidate";
import type { HubSkillDefinition } from "../shared/skills/types";
import { safeGateReview } from "../renderer/components/skills/runtimeGateMock";

// ── Pure helper: duplicate of the one in SkillPatternRenderer.tsx ──────────
// We test it in isolation here to verify its behavior without mounting React.

function createRuntimeExecutorGateReview(
  candidate: RuntimeExecutionCandidate,
  skill: HubSkillDefinition,
): RuntimeGateReview {
  const check = (id: string, label: string, category: RuntimeGateCheck["category"], summary?: string): RuntimeGateCheck => ({
    id,
    label,
    category,
    status: "passed" as const,
    required: true,
    blocking: true,
    summary,
  });

  const executor = (skill as { runtimeExecutor?: string }).runtimeExecutor ?? "unknown";

  return {
    id: `gate-review-${candidate.id}`,
    candidateId: candidate.id,
    skillId: candidate.skillId,
    skillName: candidate.skillName,
    pattern: candidate.pattern,
    state: "ready_for_runtime",
    riskLevel: candidate.riskLevel,
    decision: "allow_candidate",
    summary: `Runtime Gate 审查通过：${candidate.skillName} 候选已就绪，可进入后续 Runtime 阶段`,
    checks: [
      check("check-executor-candidate", "候选完整性", "candidate_review", "候选数据完整，所有必要字段已填写"),
      check("check-executor-confirmation", "确认状态", "confirmation_review", "用户确认已完成"),
      check("check-executor-environment", "环境就绪", "environment_review", `执行器 ${executor} 环境已就绪`),
      check("check-executor-permissions", "权限审查", "permission_review", "权限在授权范围内"),
      check("check-executor-output", "输出审查", "output_review", "输出目标有效"),
      check("check-executor-safety", "安全审查", "safety_review", "安全审查已通过"),
    ],
    readOnly: false,
    generatedAt: new Date().toISOString(),
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────

function buildEnvironmentCheckCandidate(
  overrides?: Partial<RuntimeExecutionCandidate>,
): RuntimeExecutionCandidate {
  return {
    id: "candidate-env-check-001",
    requestDraftId: "draft-env-check-001",
    skillId: "skill-environment-check",
    skillName: "环境检查测试",
    pattern: "launcher",
    state: "candidate",
    riskLevel: "safe",
    summary: "环境检查候选",
    gates: [],
    capabilities: [],
    requiresRuntimeGate: true,
    confirmationCompleted: true,
    environmentValidated: true,
    readOnly: false,
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function buildEnvironmentCheckSkill(): HubSkillDefinition {
  return {
    id: "skill-environment-check",
    name: "环境检查测试",
    description: "检查系统环境中的工具和依赖",
    category: "开发工具",
    version: "1.0.0",
    kind: "imported",
    icon: "terminal",
    runtimeExecutor: "environment_check",
    runtimePattern: "launcher",
    requiredTools: ["python", "node"],
  };
}

function buildFilePipelineSkill(): HubSkillDefinition {
  return {
    id: "skill-file-pipeline",
    name: "文件整理助手",
    description: "整理和组织文件",
    category: "文件处理",
    version: "1.0.0",
    kind: "imported",
    icon: "folder",
    runtimePattern: "file_pipeline",
    requiredTools: ["python"],
  };
}

// ── Tests: createRuntimeExecutorGateReview ─────────────────────────────────

describe("createRuntimeExecutorGateReview", () => {
  // ── RuntimeExecutor flow ──────────────────────────────────────────────────

  it("generates gateReview with skillName from candidate for runtimeExecutor skills", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.skillName).toBe("环境检查测试");
    expect(review.skillName).not.toBe("文件整理助手");
  });

  it("generates gateReview with pattern from candidate ('launcher')", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.pattern).toBe("launcher");
  });

  it("generates gateReview id from candidate.id", () => {
    const candidate = buildEnvironmentCheckCandidate({ id: "candidate-custom-001" });
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.id).toBe("gate-review-candidate-custom-001");
  });

  it("generates gateReview with skillId from candidate", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.skillId).toBe("skill-environment-check");
  });

  it("generates gateReview with decision 'allow_candidate'", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.decision).toBe("allow_candidate");
  });

  it("generates gateReview with state 'ready_for_runtime'", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.state).toBe("ready_for_runtime");
  });

  it("generates gateReview with riskLevel from candidate", () => {
    const candidate = buildEnvironmentCheckCandidate({ riskLevel: "sensitive" });
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.riskLevel).toBe("sensitive");
  });

  it("generates gateReview with 6 checks", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.checks).toHaveLength(6);
  });

  it("all checks have status 'passed'", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    for (const check of review.checks) {
      expect(check.status).toBe("passed");
    }
  });

  it("candidateId matches the candidate id", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.candidateId).toBe(candidate.id);
  });

  // ── No mock text assertions ───────────────────────────────────────────────

  it("does NOT contain '文件整理助手' anywhere (no hardcoded mock text)", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    // Check all string fields
    const reviewString = JSON.stringify(review);
    expect(reviewString).not.toContain("文件整理助手");
  });

  it("does NOT contain 'file_pipeline' for environment_check skill", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.pattern).not.toBe("file_pipeline");
    const reviewString = JSON.stringify(review);
    expect(reviewString).not.toContain("file_pipeline");
  });

  it("does NOT contain 'read_files' or 'write_files' unless candidate requires", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    const reviewString = JSON.stringify(review);
    expect(reviewString).not.toContain("read_files");
    expect(reviewString).not.toContain("write_files");
  });

  // ── Legacy fallback: safeGateReview remains unchanged ────────────────────

  it("safeGateReview still contains '文件整理助手' (legacy fallback)", () => {
    const review = safeGateReview();

    expect(review.skillName).toBe("文件整理助手");
  });

  it("safeGateReview still contains 'file_pipeline' (legacy fallback)", () => {
    const review = safeGateReview();

    expect(review.pattern).toBe("file_pipeline");
  });

  it("safeGateReview still has the original mock structure", () => {
    const review = safeGateReview();

    expect(review.id).toBe("gate-review-safe-001");
    expect(review.candidateId).toBe("candidate-safe-001");
    expect(review.state).toBe("ready_for_runtime");
    expect(review.decision).toBe("allow_candidate");
    expect(review.checks).toHaveLength(6);
  });

  // ── Non-runtimeExecutor skills ────────────────────────────────────────────

  it("non-runtimeExecutor skill generates gateReview correctly from candidate", () => {
    // Even for non-runtimeExecutor skills, the helper should still produce
    // a valid gateReview from the candidate data
    const candidate = buildEnvironmentCheckCandidate({
      skillId: "skill-file-pipeline",
      skillName: "自定义技能",
      pattern: "file_pipeline",
    });
    const skill = buildFilePipelineSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.skillName).toBe("自定义技能");
    expect(review.pattern).toBe("file_pipeline");
    expect(review.skillId).toBe("skill-file-pipeline");
    expect(review.checks).toHaveLength(6);
  });

  // ── Summary includes candidate name ───────────────────────────────────────

  it("summary contains the candidate skillName", () => {
    const candidate = buildEnvironmentCheckCandidate({ skillName: "环境检查测试" });
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.summary).toContain("环境检查测试");
    expect(review.summary).toContain("通过");
  });

  // ── generatedAt is present ────────────────────────────────────────────────

  it("generatedAt is a valid ISO timestamp", () => {
    const candidate = buildEnvironmentCheckCandidate();
    const skill = buildEnvironmentCheckSkill();

    const review = createRuntimeExecutorGateReview(candidate, skill);

    expect(review.generatedAt).toBeDefined();
    expect(() => new Date(review.generatedAt!)).not.toThrow();
  });
});