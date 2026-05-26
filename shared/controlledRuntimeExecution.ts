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