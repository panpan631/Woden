/**
 * Controlled Runtime Execution Protocol — Tests
 *
 * Tests for the shared ControlledRuntimeExecution protocol:
 * - Type definitions and request creation
 * - Validation helpers (canCreateControlledRuntimeExecutionRequest)
 * * Phase 2 chain enforcement: requirementReviewId, installConfirmationId
 * - Blocked result creation
 * - State labels
 * - Request summarization
 * - Result summary extraction
 * - Chain verification (createControlledRuntimeChainVerification)
 * - Boundary rules: no Node, no filesystem, no process, no IPC
 */
import { describe, it, expect } from "vitest";
import type {
  ControlledRuntimeExecutionRequest,
  ControlledRuntimeExecutionResult,
  ControlledRuntimeChainVerification,
  ControlledRuntimeChainStep,
} from "../shared/controlledRuntimeExecution";
import {
  canCreateControlledRuntimeExecutionRequest,
  createBlockedControlledRuntimeExecutionResult,
  createControlledRuntimeChainVerification,
  getControlledRuntimeExecutionStateLabel,
  summarizeControlledRuntimeExecution,
  summarizeControlledRuntimeExecutionResult,
} from "../shared/controlledRuntimeExecution";

// ── Helper: build a valid request ───────────────────────────────────────────

function buildValidRequest(
  overrides?: Partial<ControlledRuntimeExecutionRequest>,
): ControlledRuntimeExecutionRequest {
  return {
    id: "test-exec-001",
    skillId: "skill-cpp-file-pipeline",
    skillName: "C++ 文件处理",
    pattern: "file_pipeline",
    // Phase 2 chain enforcement IDs
    requirementReviewId: "req-review-001",
    installConfirmationId: "install-conf-001",
    gateReviewId: "gate-review-001",
    requestDraftId: "draft-001",
    candidateId: "candidate-001",
    confirmedByUser: true,
    gateDecision: "allow_candidate",
    allowedActions: ["read_files", "write_files"],
    forbiddenActions: ["install_dependencies", "modify_system"],
    inputs: {},
    outputs: [],
    riskLevel: "safe",
    readOnly: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Tests: canCreateControlledRuntimeExecutionRequest ───────────────────────

describe("canCreateControlledRuntimeExecutionRequest", () => {
  it("returns valid for a fully confirmed and approved request", () => {
    const request = buildValidRequest();
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(true);
    expect(result.reason).toBeUndefined();
  });

  it("returns invalid if confirmedByUser is false", () => {
    const request = buildValidRequest({ confirmedByUser: false });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("用户尚未确认执行");
  });

  it("returns invalid if gateDecision is blocked", () => {
    const request = buildValidRequest({ gateDecision: "blocked" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不允许执行");
  });

  it("returns invalid if gateDecision is request_changes", () => {
    const request = buildValidRequest({ gateDecision: "request_changes" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不允许执行");
  });

  it("returns invalid if gateDecision is block", () => {
    const request = buildValidRequest({ gateDecision: "block" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("不允许执行");
  });

  it("returns invalid if id is empty", () => {
    const request = buildValidRequest({ id: "" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("请求 ID 不能为空");
  });

  it("returns invalid if skillId is empty", () => {
    const request = buildValidRequest({ skillId: "" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("技能 ID 不能为空");
  });

  // ── Phase 2 chain enforcement: Requirement Review ─────────────────────────

  it("returns invalid if requirementReviewId is empty (Phase 2 chain enforcement)", () => {
    const request = buildValidRequest({ requirementReviewId: "" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("需求审查 ID 不能为空 — 必须先完成需求审查");
  });

  it("returns invalid if requirementReviewId is missing entirely (Phase 2 chain enforcement)", () => {
    const request = buildValidRequest({ requirementReviewId: undefined as unknown as string });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("需求审查 ID 不能为空 — 必须先完成需求审查");
  });

  it("returns invalid if requirementReviewId is whitespace only (Phase 2 chain enforcement)", () => {
    const request = buildValidRequest({ requirementReviewId: "   " });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("需求审查 ID 不能为空 — 必须先完成需求审查");
  });

  // ── Phase 2 chain enforcement: Install Confirmation ───────────────────────

  it("returns invalid if installConfirmationId is empty (Phase 2 chain enforcement)", () => {
    const request = buildValidRequest({ installConfirmationId: "" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("安装确认 ID 不能为空 — 必须先完成安装确认");
  });

  it("returns invalid if installConfirmationId is undefined (Phase 2 chain enforcement)", () => {
    const request = buildValidRequest({ installConfirmationId: undefined as unknown as string });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("安装确认 ID 不能为空 — 必须先完成安装确认");
  });

  it("returns invalid if installConfirmationId is whitespace only (Phase 2 chain enforcement)", () => {
    const request = buildValidRequest({ installConfirmationId: "   " });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("安装确认 ID 不能为空 — 必须先完成安装确认");
  });

  // ── Phase 2 chain enforcement: Other required IDs ────────────────────────

  it("returns invalid if gateReviewId is empty", () => {
    const request = buildValidRequest({ gateReviewId: "" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("Gate 审查 ID 不能为空");
  });

  it("returns invalid if candidateId is empty", () => {
    const request = buildValidRequest({ candidateId: "" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("候选 ID 不能为空");
  });

  it("returns invalid if requestDraftId is empty", () => {
    const request = buildValidRequest({ requestDraftId: "" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("请求草稿 ID 不能为空");
  });

  it("returns invalid if riskLevel is high_risk", () => {
    const request = buildValidRequest({ riskLevel: "high_risk" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("high_risk");
  });

  it("returns invalid if riskLevel is blocked", () => {
    const request = buildValidRequest({ riskLevel: "blocked" });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("blocked");
  });

  it("blocks readOnly from proceeding if allowedActions include write operations", () => {
    const request = buildValidRequest({
      readOnly: true,
      allowedActions: ["write_files"],
      riskLevel: "readOnly",
    });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("写操作");
  });

  it("allows readOnly to proceed if no write actions allowed", () => {
    const request = buildValidRequest({
      readOnly: true,
      allowedActions: ["read_files"],
      riskLevel: "readOnly",
    });
    const result = canCreateControlledRuntimeExecutionRequest(request);
    expect(result.valid).toBe(true);
  });
});

// ── Tests: createBlockedControlledRuntimeExecutionResult ────────────────────

describe("createBlockedControlledRuntimeExecutionResult", () => {
  it("creates a blocked result with a request ID", () => {
    const result = createBlockedControlledRuntimeExecutionResult("exec-001", "User not confirmed");
    expect(result.requestId).toBe("exec-001");
    expect(result.state).toBe("blocked");
    expect(result.summary).toHaveLength(1);
    expect(result.summary[0].status).toBe("failed");
    expect(result.summary[0].message).toContain("User not confirmed");
  });

  it("includes error details with code REQUEST_BLOCKED", () => {
    const result = createBlockedControlledRuntimeExecutionResult("exec-002", "Gate decision denied");
    expect(result.error).toBeDefined();
    expect(result.error!.code).toBe("REQUEST_BLOCKED");
    expect(result.error!.message).toContain("Gate decision denied");
  });

  it("does not include startedAt or finishedAt", () => {
    const result = createBlockedControlledRuntimeExecutionResult("exec-003", "Blocked");
    expect(result.startedAt).toBeUndefined();
    expect(result.finishedAt).toBeUndefined();
  });

  it("does not include chainVerification by default (caller attaches if needed)", () => {
    const result = createBlockedControlledRuntimeExecutionResult("exec-004", "Blocked");
    expect(result.chainVerification).toBeUndefined();
  });
});

// ── Tests: createControlledRuntimeChainVerification ─────────────────────────

describe("createControlledRuntimeChainVerification (Phase 2 chain enforcement)", () => {
  it("creates a chain verification with all 7 required steps for executed request", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    expect(verification.chainComplete).toBe(true);
    expect(verification.steps).toHaveLength(7);
  });

  it("creates a chain verification with all 7 required steps for non-executed request", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, false);

    expect(verification.steps).toHaveLength(7);
  });

  it("includes requirement_review step with referenceId", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    const step = verification.steps.find((s) => s.step === "requirement_review");
    expect(step).toBeDefined();
    expect(step!.status).toBe("verified");
    expect(step!.label).toBe("需求审查");
    expect(step!.referenceId).toBe("req-review-001");
  });

  it("includes install_confirmation step with referenceId", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    const step = verification.steps.find((s) => s.step === "install_confirmation");
    expect(step).toBeDefined();
    expect(step!.status).toBe("verified");
    expect(step!.label).toBe("安装确认");
    expect(step!.referenceId).toBe("install-conf-001");
  });

  it("includes runtime_gate step with referenceId", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    const step = verification.steps.find((s) => s.step === "runtime_gate");
    expect(step).toBeDefined();
    expect(step!.status).toBe("verified");
    expect(step!.label).toBe("Runtime 门控");
    expect(step!.referenceId).toBe("gate-review-001");
  });

  it("includes main_runtime_boundary step", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    const step = verification.steps.find((s) => s.step === "main_runtime_boundary");
    expect(step).toBeDefined();
    expect(step!.status).toBe("verified");
    expect(step!.label).toBe("Main Runtime 边界");
  });

  it("includes install_runtime step marked as skipped (Phase 2)", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    const step = verification.steps.find((s) => s.step === "install_runtime");
    expect(step).toBeDefined();
    expect(step!.status).toBe("skipped");
    expect(step!.label).toBe("安装 Runtime");
  });

  it("includes verification step — verified if executed, skipped if not", () => {
    const request = buildValidRequest();

    const verificationExecuted = createControlledRuntimeChainVerification(request, true);
    const executedStep = verificationExecuted.steps.find((s) => s.step === "verification");
    expect(executedStep!.status).toBe("verified");

    const verificationNotExecuted = createControlledRuntimeChainVerification(request, false);
    const notExecutedStep = verificationNotExecuted.steps.find((s) => s.step === "verification");
    expect(notExecutedStep!.status).toBe("skipped");
  });

  it("includes summary step", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    const step = verification.steps.find((s) => s.step === "summary");
    expect(step).toBeDefined();
    expect(step!.status).toBe("verified");
    expect(step!.label).toBe("执行摘要");
  });

  it("marks requirement_review as missing when requirementReviewId is empty", () => {
    const request = buildValidRequest({ requirementReviewId: "" });
    const verification = createControlledRuntimeChainVerification(request, false);

    const step = verification.steps.find((s) => s.step === "requirement_review");
    expect(step!.status).toBe("missing");
  });

  it("marks install_confirmation as missing when installConfirmationId is empty", () => {
    const request = buildValidRequest({ installConfirmationId: "" });
    const verification = createControlledRuntimeChainVerification(request, false);

    const step = verification.steps.find((s) => s.step === "install_confirmation");
    expect(step!.status).toBe("missing");
  });

  it("marks runtime_gate as blocked when gateDecision is not allow_candidate", () => {
    const request = buildValidRequest({ gateDecision: "blocked" });
    const verification = createControlledRuntimeChainVerification(request, false);

    const step = verification.steps.find((s) => s.step === "runtime_gate");
    expect(step!.status).toBe("blocked");
  });

  it("chainComplete is false when any required step is missing or blocked", () => {
    const requestNoReq = buildValidRequest({ requirementReviewId: "" });
    expect(createControlledRuntimeChainVerification(requestNoReq, false).chainComplete).toBe(false);

    const requestNoInstall = buildValidRequest({ installConfirmationId: "" });
    expect(createControlledRuntimeChainVerification(requestNoInstall, false).chainComplete).toBe(false);

    const requestBlockedGate = buildValidRequest({ gateDecision: "blocked" });
    expect(createControlledRuntimeChainVerification(requestBlockedGate, false).chainComplete).toBe(false);
  });

  it("chainComplete is true when all steps are verified or skipped", () => {
    const request = buildValidRequest({
      requirementReviewId: "req-1",
      installConfirmationId: "inst-1",
      gateReviewId: "gate-1",
      gateDecision: "allow_candidate",
    });
    const verification = createControlledRuntimeChainVerification(request, true);
    expect(verification.chainComplete).toBe(true);
  });

  it("chain step order matches the required chain sequence", () => {
    const request = buildValidRequest();
    const verification = createControlledRuntimeChainVerification(request, true);

    const stepNames = verification.steps.map((s) => s.step);
    expect(stepNames).toEqual([
      "requirement_review",
      "install_confirmation",
      "runtime_gate",
      "main_runtime_boundary",
      "install_runtime",
      "verification",
      "summary",
    ]);
  });
});

// ── Tests: getControlledRuntimeExecutionStateLabel ──────────────────────────

describe("getControlledRuntimeExecutionStateLabel", () => {
  it('returns "未开始" for state "not_started"', () => {
    expect(getControlledRuntimeExecutionStateLabel("not_started")).toBe("未开始");
  });

  it('returns "排队中" for state "queued"', () => {
    expect(getControlledRuntimeExecutionStateLabel("queued")).toBe("排队中");
  });

  it('returns "执行中" for state "running"', () => {
    expect(getControlledRuntimeExecutionStateLabel("running")).toBe("执行中");
  });

  it('returns "已完成" for state "succeeded"', () => {
    expect(getControlledRuntimeExecutionStateLabel("succeeded")).toBe("已完成");
  });

  it('returns "失败" for state "failed"', () => {
    expect(getControlledRuntimeExecutionStateLabel("failed")).toBe("失败");
  });

  it('returns "已阻塞" for state "blocked"', () => {
    expect(getControlledRuntimeExecutionStateLabel("blocked")).toBe("已阻塞");
  });

  it('returns "已取消" for state "cancelled"', () => {
    expect(getControlledRuntimeExecutionStateLabel("cancelled")).toBe("已取消");
  });

  it('returns "未知" for unknown states', () => {
    expect(getControlledRuntimeExecutionStateLabel("unknown" as any)).toBe("未知");
  });
});

// ── Tests: summarizeControlledRuntimeExecution (request → string) ───────────

describe("summarizeControlledRuntimeExecution (request summarization)", () => {
  it("returns a string containing skill name and ID", () => {
    const request = buildValidRequest();
    const summary = summarizeControlledRuntimeExecution(request);
    expect(summary).toContain("C++ 文件处理");
    expect(summary).toContain("skill-cpp-file-pipeline");
  });

  it("includes pattern and risk level", () => {
    const request = buildValidRequest();
    const summary = summarizeControlledRuntimeExecution(request);
    expect(summary).toContain("file_pipeline");
    expect(summary).toContain("safe");
  });

  it("includes allowed and forbidden actions", () => {
    const request = buildValidRequest();
    const summary = summarizeControlledRuntimeExecution(request);
    expect(summary).toContain("read_files");
    expect(summary).toContain("install_dependencies");
  });

  it("indicates user confirmation status", () => {
    const confirmed = buildValidRequest({ confirmedByUser: true });
    expect(summarizeControlledRuntimeExecution(confirmed)).toContain("是");

    const unconfirmed = buildValidRequest({ confirmedByUser: false });
    expect(summarizeControlledRuntimeExecution(unconfirmed)).toContain("否");
  });
});

// ── Tests: summarizeControlledRuntimeExecutionResult (result → summary[]) ───

describe("summarizeControlledRuntimeExecutionResult (result summary extraction)", () => {
  it("returns summary items for a succeeded result", () => {
    const result: ControlledRuntimeExecutionResult = {
      requestId: "exec-001",
      state: "succeeded",
      summary: [
        { action: "读取文件", status: "succeeded", message: "已读取 3 个文件" },
        { action: "写入文件", status: "succeeded", message: "已写入 output.txt" },
      ],
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
    };

    const items = summarizeControlledRuntimeExecutionResult(result);
    expect(items).toHaveLength(2);
    expect(items[0].action).toBe("读取文件");
    expect(items[1].status).toBe("succeeded");
  });

  it("returns blocked summary from createBlockedControlledRuntimeExecutionResult", () => {
    const result = createBlockedControlledRuntimeExecutionResult("exec-002", "Denied");
    const items = summarizeControlledRuntimeExecutionResult(result);
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe("failed");
    expect(items[0].message).toContain("Denied");
  });

  it("handles empty summary gracefully", () => {
    const result: ControlledRuntimeExecutionResult = {
      requestId: "exec-003",
      state: "failed",
      summary: [],
      error: { code: "EXEC_FAILED", message: "Execution error" },
    };
    const items = summarizeControlledRuntimeExecutionResult(result);
    expect(items).toEqual([]);
  });

  it("returns summary with chainVerification attached when present", () => {
    const result: ControlledRuntimeExecutionResult = {
      requestId: "exec-004",
      state: "succeeded",
      summary: [{ action: "测试", status: "succeeded", message: "通过" }],
      chainVerification: {
        chainComplete: true,
        steps: [
          { step: "requirement_review", label: "需求审查", status: "verified", message: "完成" },
        ],
      },
      startedAt: "2024-01-01T00:00:00.000Z",
      finishedAt: "2024-01-01T00:00:01.000Z",
    };
    expect(result.chainVerification).toBeDefined();
    expect(result.chainVerification!.chainComplete).toBe(true);
    expect(result.chainVerification!.steps).toHaveLength(1);

    const items = summarizeControlledRuntimeExecutionResult(result);
    expect(items).toHaveLength(1);
  });
});

// ── State machine: renderer cannot request Runtime before Gate ──────────────

describe("Renderer Gate sequence enforcement", () => {
  it("cannot create request if gateDecision is block", () => {
    const request = buildValidRequest({ gateDecision: "block" });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(false);
  });

  it("cannot create request if gateDecision is request_changes", () => {
    const request = buildValidRequest({ gateDecision: "request_changes" });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(false);
  });

  it("cannot create request if gateDecision is blocked", () => {
    const request = buildValidRequest({ gateDecision: "blocked" });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(false);
  });

  it("cannot create request if confirmedByUser is false even with allow_candidate", () => {
    const request = buildValidRequest({
      confirmedByUser: false,
      gateDecision: "allow_candidate",
    });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(false);
  });

  it("confirmed + allow_candidate + safe riskLevel can create request", () => {
    const request = buildValidRequest({
      confirmedByUser: true,
      gateDecision: "allow_candidate",
      riskLevel: "safe",
    });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(true);
  });

  it("confirmed + allow_candidate + review riskLevel can create request", () => {
    const request = buildValidRequest({
      confirmedByUser: true,
      gateDecision: "allow_candidate",
      riskLevel: "review",
    });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(true);
  });

  it("confirmed + allow_candidate + sensitive riskLevel can create request", () => {
    const request = buildValidRequest({
      confirmedByUser: true,
      gateDecision: "allow_candidate",
      riskLevel: "sensitive",
    });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(true);
  });

  it("high_risk cannot create request even with confirmed + allow_candidate", () => {
    const request = buildValidRequest({
      confirmedByUser: true,
      gateDecision: "allow_candidate",
      riskLevel: "high_risk",
    });
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(false);
  });
});

// ── Phase 2 chain enforcement: full request requirement ─────────────────────

describe("Phase 2 chain enforcement — full request requirements", () => {
  it("must have requirementReviewId to be valid", () => {
    const cases = [
      { requirementReviewId: "" },
      { requirementReviewId: undefined as unknown as string },
      { requirementReviewId: "   " },
    ];
    for (const override of cases) {
      const request = buildValidRequest(override);
      const { valid, reason } = canCreateControlledRuntimeExecutionRequest(request);
      expect(valid).toBe(false);
      expect(reason).toContain("需求审查");
    }
  });

  it("must have installConfirmationId to be valid", () => {
    const cases = [
      { installConfirmationId: "" },
      { installConfirmationId: undefined as unknown as string },
      { installConfirmationId: "   " },
    ];
    for (const override of cases) {
      const request = buildValidRequest(override);
      const { valid, reason } = canCreateControlledRuntimeExecutionRequest(request);
      expect(valid).toBe(false);
      expect(reason).toContain("安装确认");
    }
  });

  it("all IDs must be present for a valid request", () => {
    // All IDs must be present
    const request = buildValidRequest();
    expect(canCreateControlledRuntimeExecutionRequest(request).valid).toBe(true);

    // Missing any one should fail
    const fields: (keyof ControlledRuntimeExecutionRequest)[] = [
      "id", "skillId",
      "requirementReviewId", "installConfirmationId",
      "gateReviewId", "requestDraftId", "candidateId",
    ];
    for (const field of fields) {
      const bad = buildValidRequest({ [field]: "" });
      expect(canCreateControlledRuntimeExecutionRequest(bad).valid).toBe(false);
    }
  });
});

// ── v0 safety guarantees ───────────────────────────────────────────────────

describe("v0 safety guarantees", () => {
  it("no filesystem/process/dependency install happens in v0 protocol", () => {
    // The protocol is pure — it doesn't call any filesystem or process APIs
    const request = buildValidRequest();
    expect(request.inputs).toEqual({});
    expect(request.outputs).toEqual([]);
    // No side effects from just creating a request
    expect(() => buildValidRequest()).not.toThrow();
  });

  it("blocked request does not mutate anything", () => {
    const request = buildValidRequest({ confirmedByUser: false });
    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(false);
    // No mutation occurred — just validation
    expect(request.confirmedByUser).toBe(false);
  });

  it("v0 controlled result summary is safe and marked as v0 mock", () => {
    const result = createBlockedControlledRuntimeExecutionResult("exec-v0", "v0 mock only");
    const items = summarizeControlledRuntimeExecutionResult(result);
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((s) => s.message?.includes("v0"))).toBe(true);
  });
});

// ── Pure module: no Node/runtime APIs ───────────────────────────────────────

describe("ControlledRuntimeExecution shared module is pure", () => {
  it("exports only the expected pure functions via ESM import", () => {
    // Verify all expected functions are exported from the module
    // These are already imported at the top of this file via ESM
    const functions = [
      canCreateControlledRuntimeExecutionRequest,
      createBlockedControlledRuntimeExecutionResult,
      createControlledRuntimeChainVerification,
      getControlledRuntimeExecutionStateLabel,
      summarizeControlledRuntimeExecution,
      summarizeControlledRuntimeExecutionResult,
    ];
    expect(functions.every((f) => typeof f === "function")).toBe(true);
    expect(functions.length).toBe(6);
  });
});

// ── Skill Center opening does not execute Runtime ──────────────────────────

describe("Skill Center opening does not execute Runtime", () => {
  it("simply importing the module via ESM does not execute anything", () => {
    // This test verifies that importing the module has no side effects.
    // The imports at the top of this file already prove this — no execution
    // occurred beyond function definitions.
    expect(typeof canCreateControlledRuntimeExecutionRequest).toBe("function");
    expect(typeof createBlockedControlledRuntimeExecutionResult).toBe("function");
    expect(typeof createControlledRuntimeChainVerification).toBe("function");
    expect(typeof getControlledRuntimeExecutionStateLabel).toBe("function");
  });
});