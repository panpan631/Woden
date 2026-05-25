/**
 * RuntimeConfirmation — shared Runtime Confirmation protocol
 *
 * Standardizes Runtime confirmation into a reusable shared protocol so all
 * Runtime-related Skill patterns follow the same confirmation flow before
 * Runtime authority is ever introduced.
 *
 * This is a pure protocol module:
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * Confirmation is a protocol layer.
 * It is NOT Runtime execution.
 */

// ── Confirmation states ─────────────────────────────────────────────────────

/**
 * RuntimeConfirmationState — the current state of the confirmation flow.
 *
 * - "idle":                    No confirmation action has been initiated
 * - "review_required":         Review is needed before confirmation can proceed
 * - "ready_for_confirmation":  All requirements met, ready for user confirmation
 * - "confirmed":               User has explicitly confirmed
 * - "blocked":                 Confirmation is blocked due to unresolved requirements
 */
export type RuntimeConfirmationState =
  | "idle"
  | "review_required"
  | "ready_for_confirmation"
  | "confirmed"
  | "blocked";

// ── Risk levels ─────────────────────────────────────────────────────────────

/**
 * RuntimeConfirmationRiskLevel — indicates the risk level for the confirmation.
 *
 * - "safe":        No risk, read-only or trivial operation
 * - "review":      May require user review, low risk
 * - "sensitive":   Involves file operations or potentially impactful actions
 * - "high_risk":   High-impact operations requiring explicit user consent
 */
export type RuntimeConfirmationRiskLevel =
  | "safe"
  | "review"
  | "sensitive"
  | "high_risk";

// ── Requirement categories ──────────────────────────────────────────────────

/**
 * RuntimeConfirmationCategory — the category a confirmation requirement belongs to.
 *
 * - "preview_review":        User has reviewed the preview details
 * - "output_review":         User has reviewed expected outputs
 * - "permission_review":     User has reviewed permission/authority requirements
 * - "environment_review":    User has reviewed environment readiness
 * - "user_acknowledgement":  General user acknowledgement
 */
export type RuntimeConfirmationCategory =
  | "preview_review"
  | "output_review"
  | "permission_review"
  | "environment_review"
  | "user_acknowledgement";

// ── Requirement ─────────────────────────────────────────────────────────────

/**
 * RuntimeConfirmationRequirement — a single requirement that must be met
 * before confirmation can proceed.
 *
 * Each requirement represents a check/acknowledgement the user must satisfy.
 */
export interface RuntimeConfirmationRequirement {
  /** Unique identifier for this requirement */
  id: string;
  /** Short human-readable label (e.g. "已确认预览内容") */
  label: string;
  /** Optional extended description of this requirement */
  description?: string;
  /** Whether this requirement must be acknowledged for confirmation */
  required: boolean;
  /** Whether the user has acknowledged this requirement */
  acknowledged: boolean;
  /** Whether this requirement blocks confirmation when not acknowledged */
  blocking: boolean;
  /** The category this requirement belongs to */
  category: RuntimeConfirmationCategory;
}

// ── Payload ─────────────────────────────────────────────────────────────────

/**
 * RuntimeConfirmationPayload — the complete confirmation state payload.
 *
 * Encapsulates all confirmation-related state for a Runtime Skill operation.
 * This is a UI/preview-only protocol structure — it does NOT execute anything.
 */
export interface RuntimeConfirmationPayload {
  /** Display title for the confirmation panel */
  title: string;
  /** Optional summary providing context about what is being confirmed */
  summary?: string;
  /** Current confirmation state */
  state: RuntimeConfirmationState;
  /** Risk level for this confirmation */
  riskLevel: RuntimeConfirmationRiskLevel;
  /** Requirements that must be acknowledged for confirmation */
  requirements: RuntimeConfirmationRequirement[];
  /** Whether explicit user confirmation is required */
  requiresExplicitConfirmation: boolean;
  /** Whether this confirmation is read-only (user cannot confirm) */
  readOnly: boolean;
  /** Optional reason for blocked state */
  blockedReason?: string;
  /** Optional custom label for the confirm button (default: "确认") */
  confirmationLabel?: string;
}

// ── Pure helper functions ───────────────────────────────────────────────────

/**
 * createDefaultRuntimeConfirmationPayload — creates a default payload
 * with idle state and no requirements acknowledged.
 *
 * Pure function — operates only on provided data.
 *
 * @param overrides - Optional partial overrides
 * @returns A new RuntimeConfirmationPayload with defaults applied
 */
export function createDefaultRuntimeConfirmationPayload(
  overrides?: Partial<RuntimeConfirmationPayload>,
): RuntimeConfirmationPayload {
  const defaults: RuntimeConfirmationPayload = {
    title: "Runtime 确认",
    state: "idle",
    riskLevel: "safe",
    requirements: [],
    requiresExplicitConfirmation: true,
    readOnly: false,
  };

  return { ...defaults, ...overrides };
}

/**
 * hasBlockingConfirmationRequirement — checks whether any requirement
 * is both blocking and not acknowledged.
 *
 * Pure function — operates only on provided data.
 *
 * @param payload - The confirmation payload to check
 * @returns true if any blocking requirement is not acknowledged
 */
export function hasBlockingConfirmationRequirement(
  payload: RuntimeConfirmationPayload,
): boolean {
  return payload.requirements.some(
    (req) => req.blocking && !req.acknowledged,
  );
}

/**
 * getConfirmationProgress — calculates the confirmation progress
 * as a ratio of acknowledged requirements to total requirements.
 *
 * Pure function — operates only on provided data.
 * Returns a value between 0 and 1. Returns 1 if no requirements exist.
 *
 * @param payload - The confirmation payload to calculate progress for
 * @returns A number between 0 and 1 representing completion ratio
 */
export function getConfirmationProgress(
  payload: RuntimeConfirmationPayload,
): number {
  const total = payload.requirements.length;
  if (total === 0) return 1;
  const acknowledged = payload.requirements.filter(
    (req) => req.acknowledged,
  ).length;
  return acknowledged / total;
}

/**
 * canRuntimeConfirmationContinue — checks whether the confirmation
 * flow can proceed to the next step.
 *
 * Returns true when:
 * - state is not "blocked"
 * - no blocking requirements are unacknowledged
 * - all required requirements are acknowledged
 *
 * Pure function — operates only on provided data.
 *
 * @param payload - The confirmation payload to check
 * @returns true if confirmation can continue
 */
export function canRuntimeConfirmationContinue(
  payload: RuntimeConfirmationPayload,
): boolean {
  if (payload.state === "blocked") return false;
  if (hasBlockingConfirmationRequirement(payload)) return false;

  // All required requirements must be acknowledged
  return payload.requirements
    .filter((req) => req.required)
    .every((req) => req.acknowledged);
}

/**
 * getRuntimeConfirmationStateLabel — returns a human-readable label
 * for a confirmation state value.
 *
 * Pure function — operates only on provided data.
 *
 * @param state - The confirmation state
 * @returns A human-readable state label string
 */
export function getRuntimeConfirmationStateLabel(
  state: RuntimeConfirmationState,
): string {
  switch (state) {
    case "idle":
      return "等待确认";
    case "review_required":
      return "需要审查";
    case "ready_for_confirmation":
      return "就绪确认";
    case "confirmed":
      return "已确认";
    case "blocked":
      return "已阻塞";
  }
}

/**
 * getRuntimeConfirmationRiskLabel — returns a human-readable label
 * for a confirmation risk level.
 *
 * Pure function — operates only on provided data.
 *
 * @param riskLevel - The risk level
 * @returns A human-readable risk label string
 */
export function getRuntimeConfirmationRiskLabel(
  riskLevel: RuntimeConfirmationRiskLevel,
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
 * getCategoryLabel — returns a human-readable label for a
 * confirmation requirement category.
 *
 * Pure function — operates only on provided data.
 *
 * @param category - The requirement category
 * @returns A human-readable category label string
 */
export function getCategoryLabel(category: RuntimeConfirmationCategory): string {
  switch (category) {
    case "preview_review":
      return "预览审查";
    case "output_review":
      return "输出审查";
    case "permission_review":
      return "权限审查";
    case "environment_review":
      return "环境审查";
    case "user_acknowledgement":
      return "用户确认";
  }
}

/**
 * acknowledgeRequirement — creates a new payload with a specific
 * requirement acknowledged (or unacknowledged).
 *
 * Pure function — returns a new payload, does not mutate the original.
 *
 * @param payload - The original confirmation payload
 * @param requirementId - The ID of the requirement to toggle
 * @param acknowledged - Whether the requirement is acknowledged
 * @returns A new RuntimeConfirmationPayload with the updated requirement
 */
export function acknowledgeRequirement(
  payload: RuntimeConfirmationPayload,
  requirementId: string,
  acknowledged: boolean,
): RuntimeConfirmationPayload {
  return {
    ...payload,
    requirements: payload.requirements.map((req) =>
      req.id === requirementId ? { ...req, acknowledged } : req,
    ),
  };
}

/**
 * setConfirmationState — creates a new payload with an updated state.
 *
 * Pure function — returns a new payload, does not mutate the original.
 *
 * @param payload - The original confirmation payload
 * @param state - The new confirmation state
 * @returns A new RuntimeConfirmationPayload with the updated state
 */
export function setConfirmationState(
  payload: RuntimeConfirmationPayload,
  state: RuntimeConfirmationState,
): RuntimeConfirmationPayload {
  return { ...payload, state };
}

/**
 * getAcknowledgedCount — returns the count of acknowledged requirements.
 *
 * Pure function — operates only on provided data.
 *
 * @param payload - The confirmation payload
 * @returns The number of acknowledged requirements
 */
export function getAcknowledgedCount(
  payload: RuntimeConfirmationPayload,
): number {
  return payload.requirements.filter((req) => req.acknowledged).length;
}

/**
 * getRequiredCount — returns the count of required requirements.
 *
 * Pure function — operates only on provided data.
 *
 * @param payload - The confirmation payload
 * @returns The number of required requirements
 */
export function getRequiredCount(
  payload: RuntimeConfirmationPayload,
): number {
  return payload.requirements.filter((req) => req.required).length;
}