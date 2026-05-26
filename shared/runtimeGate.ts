/**
 * RuntimeGate — shared Runtime Gate protocol
 *
 * Determines whether a Runtime Execution Candidate may proceed toward future
 * Runtime execution authority, while still NOT introducing real Runtime
 * execution.
 *
 * This is the last review protocol before future Runtime authority.
 *
 * This is a pure protocol module:
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * RuntimeGate is NOT Runtime execution.
 * It is the last review protocol before future Runtime authority.
 */

// ── Gate states ─────────────────────────────────────────────────────────────

/**
 * RuntimeGateState — the current lifecycle state of a gate review.
 *
 * - "not_ready":           Gate review not yet initiated
 * - "review_required":     Gate review needed before proceeding
 * - "ready_for_runtime":   All checks passed, ready for Runtime authority
 * - "blocked":             Gate review has issues blocking progression
 */
export type RuntimeGateState =
  | "not_ready"
  | "review_required"
  | "ready_for_runtime"
  | "blocked";

// ── Risk levels ─────────────────────────────────────────────────────────────

/**
 * RuntimeGateRiskLevel — indicates the risk level of a gate review.
 *
 * - "safe":       No risk, read-only or trivial operation
 * - "review":     May require user review, low risk
 * - "sensitive":  Involves file operations or potentially impactful actions
 * - "high_risk":  High-impact operations requiring explicit user consent
 */
export type RuntimeGateRiskLevel =
  | "safe"
  | "review"
  | "sensitive"
  | "high_risk";

// ── Decisions ───────────────────────────────────────────────────────────────

/**
 * RuntimeGateDecision — the decision outcome of a gate review.
 *
 * - "allow_candidate":  Candidate is allowed to proceed toward Runtime
 * - "needs_review":     Candidate needs further review before decision
 * - "blocked":          Candidate is blocked from proceeding
 * - "preview_only":     Candidate is limited to preview only, no Runtime authority
 */
export type RuntimeGateDecision =
  | "allow_candidate"
  | "needs_review"
  | "blocked"
  | "preview_only";

// ── Check statuses ──────────────────────────────────────────────────────────

/**
 * RuntimeGateCheckStatus — the status of an individual gate check.
 *
 * - "passed":   Check passed successfully
 * - "review":   Check needs user review
 * - "blocked":  Check is blocking progression
 * - "unknown":  Check status not yet determined
 */
export type RuntimeGateCheckStatus =
  | "passed"
  | "review"
  | "blocked"
  | "unknown";

// ── Check categories ────────────────────────────────────────────────────────

/**
 * RuntimeGateCheckCategory — the category a gate check belongs to.
 *
 * - "candidate_review":     Review of the execution candidate
 * - "confirmation_review":  Review of the confirmation state
 * - "environment_review":   Review of environment readiness
 * - "permission_review":    Review of permissions/authority
 * - "output_review":        Review of output destinations
 * - "safety_review":        Overall safety review
 */
export type RuntimeGateCheckCategory =
  | "candidate_review"
  | "confirmation_review"
  | "environment_review"
  | "permission_review"
  | "output_review"
  | "safety_review";

// ── Check ───────────────────────────────────────────────────────────────────

/**
 * RuntimeGateCheck — a single check within a gate review.
 *
 * Represents a checkpoint that must be evaluated for the gate decision.
 */
export interface RuntimeGateCheck {
  /** Unique identifier for this check */
  id: string;
  /** Human-readable label (e.g. "候选完整性", "确认状态") */
  label: string;
  /** The category this check belongs to */
  category: RuntimeGateCheckCategory;
  /** Current check status */
  status: RuntimeGateCheckStatus;
  /** Whether this check is required for passing */
  required: boolean;
  /** Whether this check blocks progression when not passed */
  blocking: boolean;
  /** Optional extended description of the check */
  summary?: string;
}

// ── Review ──────────────────────────────────────────────────────────────────

/**
 * RuntimeGateReview — the complete Runtime Gate review data structure.
 *
 * Represents the final review protocol before Runtime authority is granted.
 * This is NOT execution data — it is a protocol artifact that describes
 * theoretical eligibility for future Runtime execution.
 */
export interface RuntimeGateReview {
  /** Unique identifier for this review */
  id: string;
  /** The execution candidate ID this review originates from */
  candidateId: string;
  /** The skill ID this review originates from */
  skillId: string;
  /** The skill name for display */
  skillName: string;
  /** The Runtime pattern (e.g. "file_pipeline", "hybrid", "launcher") */
  pattern: string;
  /** Current gate review lifecycle state */
  state: RuntimeGateState;
  /** Risk level determined for this review */
  riskLevel: RuntimeGateRiskLevel;
  /** Decision outcome of the gate review */
  decision: RuntimeGateDecision;
  /** Individual checks that make up this review */
  checks: RuntimeGateCheck[];
  /** Short human-readable summary of the review */
  summary: string;
  /** Optional reason for blocked state */
  blockedReason?: string;
  /** Whether this review is read-only (no Runtime authority) */
  readOnly: boolean;
  /** ISO timestamp when this review was generated */
  generatedAt?: string;
}

// ── Pure helper functions ───────────────────────────────────────────────────

/**
 * createEmptyRuntimeGateReview — creates an empty gate review with default values.
 *
 * Useful as a starting point before populating with assessed data.
 *
 * Pure function — operates only on provided data.
 *
 * @param skillId - The skill ID this review originates from
 * @param skillName - The skill name for display
 * @param pattern - The Runtime pattern
 * @returns A new RuntimeGateReview with empty/default values
 */
export function createEmptyRuntimeGateReview(
  skillId: string = "",
  skillName: string = "",
  pattern: string = "interactive",
): RuntimeGateReview {
  return {
    id: "",
    candidateId: "",
    skillId,
    skillName,
    pattern,
    state: "not_ready",
    riskLevel: "safe",
    decision: "needs_review",
    checks: [],
    summary: "",
    readOnly: false,
  };
}

/**
 * createMockRuntimeGateReview — creates a mock gate review for
 * development/testing/demo purposes.
 *
 * This is NOT a real review. It is a placeholder for UI development.
 *
 * Pure function — operates only on provided data.
 *
 * @param overrides - Optional partial overrides
 * @returns A new RuntimeGateReview with mock data
 */
export function createMockRuntimeGateReview(
  overrides?: Partial<RuntimeGateReview>,
): RuntimeGateReview {
  const base: RuntimeGateReview = {
    id: "gate-review-mock-001",
    candidateId: "candidate-mock-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "review_required",
    riskLevel: "safe",
    decision: "needs_review",
    summary: "Runtime Gate 审查：候选已就绪，待最终确认",
    checks: [
      {
        id: "check-candidate",
        label: "候选完整性",
        category: "candidate_review",
        status: "passed",
        required: true,
        blocking: true,
        summary: "候选数据完整，所有必要字段已填写",
      },
      {
        id: "check-confirmation",
        label: "确认状态",
        category: "confirmation_review",
        status: "passed",
        required: true,
        blocking: true,
        summary: "用户确认已完成",
      },
      {
        id: "check-environment",
        label: "环境就绪",
        category: "environment_review",
        status: "passed",
        required: true,
        blocking: true,
        summary: "环境检测已通过",
      },
      {
        id: "check-permissions",
        label: "权限审查",
        category: "permission_review",
        status: "passed",
        required: true,
        blocking: true,
        summary: "权限在授权范围内",
      },
      {
        id: "check-output",
        label: "输出审查",
        category: "output_review",
        status: "passed",
        required: true,
        blocking: true,
        summary: "输出目标有效",
      },
      {
        id: "check-safety",
        label: "安全审查",
        category: "safety_review",
        status: "review",
        required: true,
        blocking: false,
        summary: "安全审查待用户确认",
      },
    ],
    readOnly: false,
    generatedAt: "2026-05-26T06:00:00.000Z",
  };

  return { ...base, ...overrides };
}

/**
 * hasBlockingRuntimeGateCheck — checks whether any check is both
 * blocking and not in "passed" status.
 *
 * Pure function — operates only on provided data.
 *
 * @param review - The review to check
 * @returns true if any blocking check is not passed
 */
export function hasBlockingRuntimeGateCheck(
  review: RuntimeGateReview,
): boolean {
  return review.checks.some(
    (check) => check.blocking && check.status !== "passed",
  );
}

/**
 * canRuntimeGateProceed — checks whether the review result allows
 * proceeding toward Runtime authority.
 *
 * Returns true when:
 * - state is "ready_for_runtime"
 * - decision is "allow_candidate"
 * - no blocking checks are unsatisfied
 * - review is not read-only
 *
 * Pure function — operates only on provided data.
 *
 * @param review - The review to check
 * @returns true if the candidate can proceed toward Runtime authority
 */
export function canRuntimeGateProceed(
  review: RuntimeGateReview,
): boolean {
  if (review.state === "blocked") return false;
  if (review.state === "not_ready") return false;
  if (review.decision === "blocked") return false;
  if (review.readOnly) return false;
  if (hasBlockingRuntimeGateCheck(review)) return false;
  return true;
}

/**
 * getRuntimeGateStateLabel — returns a human-readable label for
 * a gate state value.
 *
 * Pure function — operates only on provided data.
 *
 * @param state - The gate state
 * @returns A human-readable state label string
 */
export function getRuntimeGateStateLabel(state: RuntimeGateState): string {
  switch (state) {
    case "not_ready":
      return "未就绪";
    case "review_required":
      return "需审查";
    case "ready_for_runtime":
      return "就绪";
    case "blocked":
      return "已阻塞";
  }
}

/**
 * getRuntimeGateDecisionLabel — returns a human-readable label for
 * a gate decision value.
 *
 * Pure function — operates only on provided data.
 *
 * @param decision - The gate decision
 * @returns A human-readable decision label string
 */
export function getRuntimeGateDecisionLabel(
  decision: RuntimeGateDecision,
): string {
  switch (decision) {
    case "allow_candidate":
      return "允许进入";
    case "needs_review":
      return "需审查";
    case "blocked":
      return "已阻止";
    case "preview_only":
      return "仅限预览";
  }
}

/**
 * getRuntimeGateRiskLabel — returns a human-readable label for
 * a gate risk level value.
 *
 * Pure function — operates only on provided data.
 *
 * @param riskLevel - The risk level
 * @returns A human-readable risk label string
 */
export function getRuntimeGateRiskLabel(
  riskLevel: RuntimeGateRiskLevel,
): string {
  switch (riskLevel) {
    case "safe":
      return "安全";
    case "review":
      return "需审查";
    case "sensitive":
      return "敏感";
    case "high_risk":
      return "高风险";
  }
}

/**
 * getGateCheckCategoryLabel — returns a human-readable label for
 * a check category value.
 *
 * Pure function — operates only on provided data.
 *
 * @param category - The check category
 * @returns A human-readable category label string
 */
export function getGateCheckCategoryLabel(
  category: RuntimeGateCheckCategory,
): string {
  switch (category) {
    case "candidate_review":
      return "候选审查";
    case "confirmation_review":
      return "确认审查";
    case "environment_review":
      return "环境审查";
    case "permission_review":
      return "权限审查";
    case "output_review":
      return "输出审查";
    case "safety_review":
      return "安全审查";
  }
}

/**
 * getGateCheckStatusLabel — returns a human-readable label for
 * a check status value.
 *
 * Pure function — operates only on provided data.
 *
 * @param status - The check status
 * @returns A human-readable status label string
 */
export function getGateCheckStatusLabel(
  status: RuntimeGateCheckStatus,
): string {
  switch (status) {
    case "passed":
      return "通过";
    case "review":
      return "需审查";
    case "blocked":
      return "阻塞";
    case "unknown":
      return "未知";
  }
}

/**
 * getRuntimeGateCheckCounts — returns counts of checks by status.
 *
 * Pure function — operates only on provided data.
 *
 * @param checks - The checks to count
 * @returns An object with counts for each status
 */
export function getRuntimeGateCheckCounts(
  checks: RuntimeGateCheck[],
): Record<RuntimeGateCheckStatus, number> {
  const counts: Record<RuntimeGateCheckStatus, number> = {
    passed: 0,
    review: 0,
    blocked: 0,
    unknown: 0,
  };
  for (const check of checks) {
    counts[check.status]++;
  }
  return counts;
}