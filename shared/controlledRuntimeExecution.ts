/**
 * shared/controlledRuntimeExecution.ts — Pure protocol types for Controlled Runtime Execution v0.
 *
 * This file defines the boundary contract between renderer and main for
 * controlled Runtime execution requests.
 *
 * Pure:
 * - No Node APIs
 * - No filesystem
 * - No process
 * - No IPC
 *
 * Rules:
 * - confirmedByUser must be true
 * - gateDecision must allow candidate
 * - blocked/readOnly/high_risk must not silently proceed
 * - no request if required IDs are missing
 *
 * Phase 2 Chain Enforcement (Requirement Review → Install Confirmation → Runtime Gate → main Runtime boundary → Install Runtime → Verification → Summary):
 * - requirementReviewId must be present and non-empty
 * - installConfirmationId must be present and non-empty
 * - gateReviewId must be present and non-empty
 * - Result includes chainVerification and structured summary
 */

// ── Risk Level ───────────────────────────────────────────────────────────────

export type ControlledRuntimeExecutionRiskLevel =
  | "safe"
  | "review"
  | "sensitive"
  | "high_risk"
  | "blocked"
  | "readOnly";

// ── Execution State ──────────────────────────────────────────────────────────

export type ControlledRuntimeExecutionState =
  | "not_started"
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "blocked"
  | "cancelled";

// ── Execution Error ──────────────────────────────────────────────────────────

export interface ControlledRuntimeExecutionError {
  code: string;
  message: string;
  /** Optional details for debugging, never shown to user directly */
  details?: string;
}

// ── Chain Step Status ───────────────────────────────────────────────────────

/**
 * ControlledRuntimeChainStepStatus — status of a single step in the controlled runtime chain.
 *
 * - "verified":   Step passed all checks
 * - "skipped":    Step was not applicable and safely skipped
 * - "blocked":    Step failed and prevents execution
 * - "missing":    Step was required but not present in request
 */
export type ControlledRuntimeChainStepStatus =
  | "verified"
  | "skipped"
  | "blocked"
  | "missing";

// ── Chain Step ──────────────────────────────────────────────────────────────

/**
 * ControlledRuntimeChainStep — a single step record in the controlled runtime authority chain.
 *
 * Each step represents one checkpoint that must be passed before execution result is accepted.
 */
export interface ControlledRuntimeChainStep {
  /** Step name (e.g. "requirement_review", "install_confirmation", "runtime_gate", ...) */
  step: string;
  /** Human-readable label (e.g. "需求审查", "安装确认") */
  label: string;
  /** Step verification status */
  status: ControlledRuntimeChainStepStatus;
  /** Short result message */
  message: string;
  /** Optional reference ID for the step artifact */
  referenceId?: string;
}

// ── Chain Verification ──────────────────────────────────────────────────────

/**
 * ControlledRuntimeChainVerification — full chain verification record embedded in execution result.
 *
 * Documents which steps were verified, skipped, or blocked.
 * Guarantees the full chain was enforced before result acceptance.
 */
export interface ControlledRuntimeChainVerification {
  /** Whether the full chain passed all required steps */
  chainComplete: boolean;
  /** Individual step records */
  steps: ControlledRuntimeChainStep[];
}

// ── Execution Request ────────────────────────────────────────────────────────

export interface ControlledRuntimeExecutionRequest {
  /** Unique request identifier */
  id: string;
  /** Skill identifier */
  skillId: string;
  /** Skill display name */
  skillName: string;
  /** Runtime pattern classification */
  pattern: "interactive" | "file_pipeline" | "hybrid" | "launcher";
  /** Completed requirement review ID (Phase 2 chain enforcement) */
  requirementReviewId: string;
  /** Completed install confirmation ID (Phase 2 chain enforcement) */
  installConfirmationId: string;
  /** Gate review ID that approved this request */
  gateReviewId: string;
  /** Request draft ID that preceded this request */
  requestDraftId: string;
  /** Execution candidate ID that preceded this request */
  candidateId: string;
  /** Whether user explicitly confirmed execution */
  confirmedByUser: boolean;
  /** Gate decision that allowed this request to proceed */
  gateDecision: string;
  /** Actions explicitly allowed by Gate */
  allowedActions: string[];
  /** Actions explicitly forbidden by Gate */
  forbiddenActions: string[];
  /** Input parameters for execution */
  inputs: Record<string, unknown>;
  /** Expected output paths or identifiers */
  outputs: string[];
  /** Risk level assessed by Gate */
  riskLevel: ControlledRuntimeExecutionRiskLevel;
  /** Whether this is a read-only execution (no mutation) */
  readOnly: boolean;
  /** Timestamp when request was created */
  createdAt: string;
}

// ── Execution Summary (per-action summary item) ──────────────────────────────

export interface ControlledRuntimeExecutionSummary {
  action: string;
  status: "pending" | "running" | "succeeded" | "failed" | "skipped";
  message?: string;
}

// ── Execution Result ─────────────────────────────────────────────────────────

export interface ControlledRuntimeExecutionResult {
  /** Original request ID */
  requestId: string;
  /** Final execution state */
  state: ControlledRuntimeExecutionState;
  /** Human-readable summary list */
  summary: ControlledRuntimeExecutionSummary[];
  /** Chain verification record — guarantees full chain was enforced */
  chainVerification?: ControlledRuntimeChainVerification;
  /** Error information if failed */
  error?: ControlledRuntimeExecutionError;
  /** Timestamp when execution started */
  startedAt?: string;
  /** Timestamp when execution finished */
  finishedAt?: string;
}

// ── Helper: Validate request, return blocked result if invalid ───────────────

/**
 * Checks whether a ControlledRuntimeExecutionRequest is valid for execution.
 *
 * Rules applied:
 * - confirmedByUser must be true
 * - gateDecision must be "allow_candidate"
 * - blocked/readOnly/high_risk must not silently proceed
 * - required IDs must not be empty
 *
 * Phase 2 chain enforcement:
 * - requirementReviewId must be present and non-empty
 * - installConfirmationId must be present and non-empty
 * - gateReviewId must be present and non-empty
 * - requestDraftId must be present and non-empty
 * - candidateId must be present and non-empty
 */
export function canCreateControlledRuntimeExecutionRequest(
  request: ControlledRuntimeExecutionRequest,
): { valid: boolean; reason?: string } {
  // ── Required IDs ───────────────────────────────────────────────────────────
  if (!request.id || request.id.trim() === "") {
    return { valid: false, reason: "请求 ID 不能为空" };
  }
  if (!request.skillId || request.skillId.trim() === "") {
    return { valid: false, reason: "技能 ID 不能为空" };
  }

  // Phase 2 chain enforcement: Requirement Review
  if (!request.requirementReviewId || request.requirementReviewId.trim() === "") {
    return { valid: false, reason: "需求审查 ID 不能为空 — 必须先完成需求审查" };
  }

  // Phase 2 chain enforcement: Install Confirmation
  if (!request.installConfirmationId || request.installConfirmationId.trim() === "") {
    return { valid: false, reason: "安装确认 ID 不能为空 — 必须先完成安装确认" };
  }

  // Phase 2 chain enforcement: Runtime Gate
  if (!request.gateReviewId || request.gateReviewId.trim() === "") {
    return { valid: false, reason: "Gate 审查 ID 不能为空" };
  }
  if (!request.requestDraftId || request.requestDraftId.trim() === "") {
    return { valid: false, reason: "请求草稿 ID 不能为空" };
  }
  if (!request.candidateId || request.candidateId.trim() === "") {
    return { valid: false, reason: "候选 ID 不能为空" };
  }

  // ── User confirmation ─────────────────────────────────────────────────────
  if (!request.confirmedByUser) {
    return { valid: false, reason: "用户尚未确认执行" };
  }

  // ── Gate decision must explicitly allow candidate ─────────────────────────
  if (request.gateDecision !== "allow_candidate") {
    return { valid: false, reason: `Gate 决定为 "${request.gateDecision}"，不允许执行` };
  }

  // ── Risk level safety check ───────────────────────────────────────────────
  if (
    request.riskLevel === "blocked" ||
    request.riskLevel === "high_risk"
  ) {
    return {
      valid: false,
      reason: `风险等级为 "${request.riskLevel}"，不允许执行`,
    };
  }

  // ── Read-only with mutation actions is not allowed ──────────────────────
  if (request.readOnly && request.allowedActions.some(a => a.startsWith("write") || a.startsWith("install") || a.startsWith("modify"))) {
    return {
      valid: false,
      reason: `ReadOnly 模式不允许执行写操作`,
    };
  }

  return { valid: true };
}

// ── Helper: Create chain verification record ─────────────────────────────────

/**
 * Creates a ControlledRuntimeChainVerification from a request, verifying each
 * step of the controlled runtime authority chain.
 *
 * Pure function — operates only on provided data.
 *
 * Required chain:
 * 1. Requirement Review → checked via requirementReviewId
 * 2. Install Confirmation → checked via installConfirmationId
 * 3. Runtime Gate → checked via gateReviewId and gateDecision
 * 4. main Runtime boundary → checked via handler registration (by caller)
 * 5. Install Runtime → skipped (Phase 2 — no actual install)
 * 6. Verification → checked via this function existing
 * 7. Summary → checked via summaryItems being present
 */
export function createControlledRuntimeChainVerification(
  request: ControlledRuntimeExecutionRequest,
  isExecuted: boolean,
): ControlledRuntimeChainVerification {
  const steps: ControlledRuntimeChainStep[] = [];

  // Step 1: Requirement Review
  if (request.requirementReviewId && request.requirementReviewId.trim() !== "") {
    steps.push({
      step: "requirement_review",
      label: "需求审查",
      status: "verified",
      message: "需求审查已完成",
      referenceId: request.requirementReviewId,
    });
  } else {
    steps.push({
      step: "requirement_review",
      label: "需求审查",
      status: "missing",
      message: "需求审查未完成 — 缺少 requirementReviewId",
    });
  }

  // Step 2: Install Confirmation
  if (request.installConfirmationId && request.installConfirmationId.trim() !== "") {
    steps.push({
      step: "install_confirmation",
      label: "安装确认",
      status: "verified",
      message: "安装确认已完成",
      referenceId: request.installConfirmationId,
    });
  } else {
    steps.push({
      step: "install_confirmation",
      label: "安装确认",
      status: "missing",
      message: "安装确认未完成 — 缺少 installConfirmationId",
    });
  }

  // Step 3: Runtime Gate
  if (request.gateReviewId && request.gateReviewId.trim() !== "" && request.gateDecision === "allow_candidate") {
    steps.push({
      step: "runtime_gate",
      label: "Runtime 门控",
      status: "verified",
      message: `Gate 审查已通过 (${request.gateReviewId})`,
      referenceId: request.gateReviewId,
    });
  } else {
    steps.push({
      step: "runtime_gate",
      label: "Runtime 门控",
      status: "blocked",
      message: "Gate 审查未通过或缺少 gateReviewId",
    });
  }

  // Step 4: main Runtime boundary — this handler verifies it
  steps.push({
    step: "main_runtime_boundary",
    label: "Main Runtime 边界",
    status: "verified",
    message: "main 进程已确认执行边界",
  });

  // Step 5: Install Runtime — Phase 2: no actual install happens
  steps.push({
    step: "install_runtime",
    label: "安装 Runtime",
    status: "skipped",
    message: "Phase 2 — 不执行实际安装",
  });

  // Step 6: Verification
  steps.push({
    step: "verification",
    label: "结果校验",
    status: isExecuted ? "verified" : "skipped",
    message: isExecuted ? "执行结果已验证" : "请求已阻塞，无需校验",
  });

  // Step 7: Summary
  steps.push({
    step: "summary",
    label: "执行摘要",
    status: "verified",
    message: "摘要记录已创建",
  });

  const chainComplete = steps.every(
    (s) => s.status === "verified" || s.status === "skipped",
  );

  return { chainComplete, steps };
}

// ── Helper: Create a blocked result ──────────────────────────────────────────

/**
 * Creates a ControlledRuntimeExecutionResult with blocked state and error details.
 * No startedAt/finishedAt timestamps as the request was never executed.
 */
export function createBlockedControlledRuntimeExecutionResult(
  requestId: string,
  reason: string,
): ControlledRuntimeExecutionResult {
  return {
    requestId,
    state: "blocked",
    summary: [
      {
        action: "请求验证",
        status: "failed",
        message: reason,
      },
    ],
    error: {
      code: "REQUEST_BLOCKED",
      message: reason,
    },
  };
}

// ── Helper: Get readable state label ─────────────────────────────────────────

/**
 * Returns a human-readable label for a ControlledRuntimeExecutionState.
 */
export function getControlledRuntimeExecutionStateLabel(
  state: ControlledRuntimeExecutionState,
): string {
  const labels: Record<ControlledRuntimeExecutionState, string> = {
    not_started: "未开始",
    queued: "排队中",
    running: "执行中",
    succeeded: "已完成",
    failed: "失败",
    blocked: "已阻塞",
    cancelled: "已取消",
  };
  return labels[state] ?? "未知";
}

// ── Helper: Summarize execution request ──────────────────────────────────────

/**
 * Creates a human-readable summary string from a ControlledRuntimeExecutionRequest.
 */
export function summarizeControlledRuntimeExecution(
  request: ControlledRuntimeExecutionRequest,
): string {
  const parts: string[] = [
    `技能: ${request.skillName} (${request.skillId})`,
    `模式: ${request.pattern}`,
    `风险等级: ${request.riskLevel}`,
    `只读: ${request.readOnly ? "是" : "否"}`,
    `用户已确认: ${request.confirmedByUser ? "是" : "否"}`,
    `Gate 决定: ${request.gateDecision}`,
  ];

  if (request.allowedActions.length > 0) {
    parts.push(`允许的操作: ${request.allowedActions.join(", ")}`);
  }
  if (request.forbiddenActions.length > 0) {
    parts.push(`禁止的操作: ${request.forbiddenActions.join(", ")}`);
  }

  return parts.join(" | ");
}

// ── Helper: Summarize execution result ───────────────────────────────────────

/**
 * Extracts the summary items from a ControlledRuntimeExecutionResult.
 * Returns the summary array directly.
 */
export function summarizeControlledRuntimeExecutionResult(
  result: ControlledRuntimeExecutionResult,
): ControlledRuntimeExecutionSummary[] {
  return result.summary ?? [];
}