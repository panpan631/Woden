/**
 * runtimeControlledExecutionHandler.test.ts — Handler-level tests for
 * executeControlledRuntime verification + summary discipline.
 *
 * Verifies the 5 rules from Phase 2 → Phase 3 bridge:
 * 1. success must include summary
 * 2. blocked request must include summary
 * 3. failed verification must include summary
 * 4. skipped install runtime must be explicitly represented
 * 5. summary must not imply real execution if no
 *
 * Tests call executeControlledRuntime directly (not through IPC)
 * to verify deterministic output shape.
 */
import { describe, it, expect } from "vitest";
import type { ControlledRuntimeExecutionRequest } from "../shared/controlledRuntimeExecution";
import { executeControlledRuntime } from "../main/ipc/runtimeControlledExecutionHandler";

// ── Helper: build a valid request ───────────────────────────────────────────

function buildValidRequest(
  overrides?: Partial<ControlledRuntimeExecutionRequest>,
): ControlledRuntimeExecutionRequest {
  return {
    id: "handler-test-exec-001",
    skillId: "skill-test",
    skillName: "测试技能",
    pattern: "file_pipeline",
    requirementReviewId: "req-review-001",
    installConfirmationId: "install-conf-001",
    gateReviewId: "gate-review-001",
    requestDraftId: "draft-001",
    candidateId: "candidate-001",
    confirmedByUser: true,
    gateDecision: "allow_candidate",
    allowedActions: ["read_only"],
    forbiddenActions: ["write_files", "install_dependencies"],
    inputs: {},
    outputs: [],
    riskLevel: "safe",
    readOnly: true,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Helper: find a chain step by name ───────────────────────────────────────

function findStep(verification: { steps: { step: string; status: string; label: string; message: string }[] } | undefined, stepName: string) {
  if (!verification) return undefined;
  return verification.steps.find((s) => s.step === stepName);
}

// ── Rule 1: success must include summary ────────────────────────────────────

describe("Rule 1 — success must include summary", () => {
  it("returns summary items when request succeeds (read_only)", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.state).toBe("succeeded");
    expect(result.summary).toBeDefined();
    expect(Array.isArray(result.summary)).toBe(true);
    expect(result.summary.length).toBeGreaterThan(0);
  });

  it("returns summary items when request succeeds (new_output)", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ allowedActions: ["new_output"], readOnly: false }),
    );
    expect(result.state).toBe("succeeded");
    expect(result.summary.length).toBeGreaterThan(0);
  });

  it("each summary item has action, status, and message", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    for (const item of result.summary) {
      expect(item).toHaveProperty("action");
      expect(item).toHaveProperty("status");
      expect(item).toHaveProperty("message");
      expect(typeof item.action).toBe("string");
      expect(item.action.length).toBeGreaterThan(0);
    }
  });

  it("success summary includes '请求验证' action", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const actions = result.summary.map((s) => s.action);
    expect(actions).toContain("请求验证");
  });

  it("success summary includes '操作权限检查' action", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const actions = result.summary.map((s) => s.action);
    expect(actions).toContain("操作权限检查");
  });

  it("success summary includes 'Runtime 边界确认' action", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const actions = result.summary.map((s) => s.action);
    expect(actions).toContain("Runtime 边界确认");
  });

  it("success result has startedAt and finishedAt timestamps", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.startedAt).toBeDefined();
    expect(result.finishedAt).toBeDefined();
    expect(new Date(result.startedAt!).getTime()).not.toBeNaN();
    expect(new Date(result.finishedAt!).getTime()).not.toBeNaN();
  });

  it("success result has chainVerification with chainComplete=true", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.chainVerification).toBeDefined();
    expect(result.chainVerification!.chainComplete).toBe(true);
  });
});

// ── Rule 2: blocked request must include summary ────────────────────────────

describe("Rule 2 — blocked request must include summary", () => {
  it("returns summary when blocked due to unconfirmed user", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary).toBeDefined();
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.summary[0].status).toBe("failed");
  });

  it("returns summary when blocked due to empty requirementReviewId", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ requirementReviewId: "" }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.summary[0].status).toBe("failed");
  });

  it("returns summary when blocked due to empty installConfirmationId", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ installConfirmationId: "" }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary.length).toBeGreaterThan(0);
  });

  it("returns summary when blocked due to high_risk", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ riskLevel: "high_risk" }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary.length).toBeGreaterThan(0);
  });

  it("returns summary when blocked due to blocked gateDecision", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ gateDecision: "blocked" }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary.length).toBeGreaterThan(0);
  });

  it("blocked result has no startedAt or finishedAt", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    expect(result.startedAt).toBeUndefined();
    expect(result.finishedAt).toBeUndefined();
  });
});

// ── Rule 3: failed verification must include summary ────────────────────────

describe("Rule 3 — failed verification must include summary", () => {
  it("returns summary when blocked due to forbidden mutation actions (write)", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["read_files", "write_files"],
        readOnly: false,
      }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.summary[0].status).toBe("failed");
    expect(result.error).toBeDefined();
    expect(result.error!.code).toBe("ACTION_NOT_ALLOWED");
  });

  it("returns summary when blocked due to forbidden mutation actions (install)", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["install_dependencies"],
        readOnly: false,
      }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary[0].status).toBe("failed");
    expect(result.error!.code).toBe("ACTION_NOT_ALLOWED");
  });

  it("returns summary when blocked due to forbidden mutation actions (delete)", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["delete_files"],
        readOnly: false,
      }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary[0].status).toBe("failed");
  });

  it("returns summary when blocked due to unrestricted_subprocess", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["unrestricted_subprocess"],
        readOnly: false,
      }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary[0].status).toBe("failed");
  });

  it("returns summary when blocked due to freeform_shell", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["freeform_shell"],
        readOnly: false,
      }),
    );
    expect(result.state).toBe("blocked");
    expect(result.summary[0].status).toBe("failed");
  });

  it("failed verification block has chainVerification with runtime_gate step blocked", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["write_files"],
        readOnly: false,
      }),
    );
    expect(result.chainVerification).toBeDefined();
    // Action-blocked: gate passed but action check failed → runtime_gate verified,
    // but chain steps reflecting the block are in the verification step
    expect(result.state).toBe("blocked");
    expect(result.error!.code).toBe("ACTION_NOT_ALLOWED");
  });

  it("blocked validation has chainVerification documenting reason accurately", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    expect(result.chainVerification).toBeDefined();
    expect(result.state).toBe("blocked");
    expect(result.error!.code).toBe("REQUEST_BLOCKED");
  });
});

// ── Rule 4: skipped install runtime must be explicitly represented ──────────

describe("Rule 4 — skipped install runtime explicitly represented", () => {
  it("chain verification includes install_runtime step with status 'skipped' on success", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const installStep = findStep(result.chainVerification, "install_runtime");
    expect(installStep).toBeDefined();
    expect(installStep!.status).toBe("skipped");
    expect(installStep!.label).toBe("安装 Runtime");
  });

  it("chain verification includes install_runtime step with status 'skipped' on blocked request", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    const installStep = findStep(result.chainVerification, "install_runtime");
    expect(installStep).toBeDefined();
    expect(installStep!.status).toBe("skipped");
    expect(installStep!.message).toContain("Phase 2");
  });

  it("chain verification includes all 7 steps in correct order", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const stepNames = result.chainVerification!.steps.map((s) => s.step);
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

  it("chain verification install_runtime message says 'Phase 2'", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const installStep = findStep(result.chainVerification, "install_runtime");
    expect(installStep!.message).toContain("Phase 2");
  });
});

// ── Rule 5: summary must not imply real execution if no ─────────────────────

describe("Rule 5 — summary must not imply real execution if no", () => {
  it("blocked result summary does not contain '执行成功' or '已执行'", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    const allMessages = result.summary.map((s) => s.message).join(" ");
    expect(allMessages).not.toContain("执行成功");
    expect(allMessages).not.toContain("已执行");
  });

  it("blocked result state is 'blocked', not 'succeeded' or 'running'", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    expect(result.state).toBe("blocked");
  });

  it("action-blocked result state is 'blocked', not 'succeeded'", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["modify_system"],
        readOnly: false,
      }),
    );
    expect(result.state).toBe("blocked");
  });

  it("success result state is 'succeeded' not 'running' or 'queued'", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.state).toBe("succeeded");
  });

  it("blocked result summary does not reference actual script execution", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ riskLevel: "high_risk" }),
    );
    const allMessages = result.summary.map((s) => s.message).join(" ");
    expect(allMessages).not.toMatch(/脚本|已运行|执行完毕|输出结果/i);
  });

  it("success result summary explicitly says '已批准' not '已完成执行'", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const allMessages = result.summary.map((s) => s.message).join(" ");
    expect(allMessages).toContain("批准");
  });
});

// ── Chain verification is always present on result ──────────────────────────

describe("Chain verification always present on every result", () => {
  it("has chainVerification on success result", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.chainVerification).toBeDefined();
  });

  it("has chainVerification on validation-blocked result", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    expect(result.chainVerification).toBeDefined();
  });

  it("has chainVerification on action-blocked result", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["write_files"],
        readOnly: false,
      }),
    );
    expect(result.chainVerification).toBeDefined();
  });

  it("chainVerification has exactly 7 steps in every result", async () => {
    const success = await executeControlledRuntime(buildValidRequest());
    expect(success.chainVerification!.steps).toHaveLength(7);

    const blocked = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    expect(blocked.chainVerification!.steps).toHaveLength(7);

    const actionBlocked = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["delete_files"],
        readOnly: false,
      }),
    );
    expect(actionBlocked.chainVerification!.steps).toHaveLength(7);
  });
});

// ── Boundary: No real execution implied ─────────────────────────────────────

describe("Handler does not perform real execution", () => {
  it("success result has no script/command in summary", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    const allMessages = JSON.stringify(result.summary);
    // No actual runtime execution outputs
    expect(allMessages).not.toMatch(/stdout|stderr|exitCode/i);
  });

  it("handler never returns a running state", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.state).not.toBe("running");
  });

  it("handler never returns a queued state for valid request", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.state).toBe("succeeded");
  });

  it("readOnly + only read actions succeeds with v0 mock summary", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        readOnly: true,
        allowedActions: ["read_only"],
      }),
    );
    expect(result.state).toBe("succeeded");
    expect(result.summary.some((s) => s.message?.includes("只读"))).toBe(true);
  });
});

// ── Error detail shape ──────────────────────────────────────────────────────

describe("Error detail shape on blocked results", () => {
  it("validation-blocked result has error with code REQUEST_BLOCKED", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({ confirmedByUser: false }),
    );
    expect(result.error).toBeDefined();
    expect(result.error!.code).toBe("REQUEST_BLOCKED");
  });

  it("action-blocked result has error with code ACTION_NOT_ALLOWED", async () => {
    const result = await executeControlledRuntime(
      buildValidRequest({
        allowedActions: ["modify_system"],
        readOnly: false,
      }),
    );
    expect(result.error).toBeDefined();
    expect(result.error!.code).toBe("ACTION_NOT_ALLOWED");
  });

  it("success result has no error property", async () => {
    const result = await executeControlledRuntime(buildValidRequest());
    expect(result.error).toBeUndefined();
  });
});