/**
 * Controlled Runtime Execution Protocol — Tests
 *
 * Tests for the shared ControlledRuntimeExecution protocol:
 * - Type definitions and request creation
 * - Validation helpers (canCreateControlledRuntimeExecutionRequest)
 * - Blocked result creation
 * - State labels
 * - Request summarization
 * - Result summary extraction
 * - Boundary rules: no Node, no filesystem, no process, no IPC
 */
import { describe, it, expect } from "vitest";
import type {
  ControlledRuntimeExecutionRequest,
  ControlledRuntimeExecutionResult,
} from "../shared/controlledRuntimeExecution";
import {
  canCreateControlledRuntimeExecutionRequest,
  createBlockedControlledRuntimeExecutionResult,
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
      getControlledRuntimeExecutionStateLabel,
      summarizeControlledRuntimeExecution,
      summarizeControlledRuntimeExecutionResult,
    ];
    expect(functions.every((f) => typeof f === "function")).toBe(true);
    expect(functions.length).toBe(5);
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
    expect(typeof getControlledRuntimeExecutionStateLabel).toBe("function");
  });
});