/**
 * RuntimeExecutionCandidate — shared Runtime Execution Candidate protocol
 *
 * Determines whether a reviewed Runtime Request Draft is theoretically eligible
 * to proceed toward Runtime gating, while still NOT introducing real Runtime
 * execution authority.
 *
 * This is a pure protocol module:
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * RuntimeExecutionCandidate is NOT Runtime execution.
 * It is a gated Runtime eligibility protocol only.
 */

// ── Candidate states ────────────────────────────────────────────────────────

/**
 * RuntimeExecutionCandidateState — the current lifecycle state of a candidate.
 *
 * - "candidate":              Initial candidate state, not yet reviewed
 * - "review_required":        Candidate needs further review before gating
 * - "ready_for_runtime_gate": All checks passed, ready for Runtime gating
 * - "blocked":                Candidate has issues preventing gating
 */
export type RuntimeExecutionCandidateState =
  | "candidate"
  | "review_required"
  | "ready_for_runtime_gate"
  | "blocked";

// ── Risk levels ─────────────────────────────────────────────────────────────

/**
 * RuntimeExecutionCandidateRiskLevel — indicates the risk level of a candidate.
 *
 * - "safe":       No risk, read-only or trivial operation
 * - "review":     May require user review, low risk
 * - "sensitive":  Involves file operations or potentially impactful actions
 * - "high_risk":  High-impact operations requiring explicit user consent
 */
export type RuntimeExecutionCandidateRiskLevel =
  | "safe"
  | "review"
  | "sensitive"
  | "high_risk";

// ── Gate categories ─────────────────────────────────────────────────────────

/**
 * RuntimeExecutionGateCategory — the category a gate belongs to.
 *
 * - "environment":       Environment readiness checks
 * - "permissions":       Permission/authority checks
 * - "outputs":           Output destination checks
 * - "runtime_readiness": Runtime infrastructure readiness
 * - "capability_review": Capability eligibility review
 */
export type RuntimeExecutionGateCategory =
  | "environment"
  | "permissions"
  | "outputs"
  | "runtime_readiness"
  | "capability_review";

// ── Gate statuses ───────────────────────────────────────────────────────────

/**
 * RuntimeExecutionGateStatus — the status of a gate.
 *
 * - "ready":   Gate is satisfied, no issues
 * - "review":  Gate needs user review
 * - "blocked": Gate is blocking progression
 * - "unknown": Gate status not yet determined
 */
export type RuntimeExecutionGateStatus =
  | "ready"
  | "review"
  | "blocked"
  | "unknown";

// ── Gate ────────────────────────────────────────────────────────────────────

/**
 * RuntimeExecutionGate — a single gate that must be passed for Runtime eligibility.
 *
 * Represents a checkpoint that determines whether the candidate can proceed.
 */
export interface RuntimeExecutionGate {
  /** Unique identifier for this gate */
  id: string;
  /** Human-readable label (e.g. "环境校验", "权限确认") */
  label: string;
  /** The category this gate belongs to */
  category: RuntimeExecutionGateCategory;
  /** Current gate status */
  status: RuntimeExecutionGateStatus;
  /** Whether this gate is required for eligibility */
  required: boolean;
  /** Whether this gate blocks progression when not passed */
  blocking: boolean;
  /** Optional extended description of the gate */
  summary?: string;
}

// ── Capability ──────────────────────────────────────────────────────────────

/**
 * RuntimeExecutionCapabilityLabel — labels for capabilities.
 *
 * - "output_generation":   Can generate output files
 * - "export_candidate":    Can export results
 * - "runtime_candidate":   Is a candidate for Runtime execution
 * - "preview_only":        Preview-only mode, no execution
 * - "read_only":           Read-only mode
 */
export type RuntimeExecutionCapabilityLabel =
  | "output_generation"
  | "export_candidate"
  | "runtime_candidate"
  | "preview_only"
  | "read_only";

/**
 * RuntimeExecutionCapability — a single capability of the candidate.
 *
 * Describes what the candidate is capable of in terms of Runtime eligibility.
 */
export interface RuntimeExecutionCapability {
  /** Unique identifier for this capability */
  id: string;
  /** Human-readable label */
  label: string;
  /** Whether this capability is enabled */
  enabled: boolean;
  /** The risk level associated with this capability */
  riskLevel: RuntimeExecutionCandidateRiskLevel;
  /** Optional description of the capability */
  description?: string;
}

// ── Candidate ───────────────────────────────────────────────────────────────

/**
 * RuntimeExecutionCandidate — the complete Runtime Execution Candidate data structure.
 *
 * Represents a reviewed and confirmed Runtime Request Draft that has been assessed
 * for Runtime eligibility. This is NOT execution data — it is a protocol artifact
 * that describes theoretical eligibility for Runtime gating.
 */
export interface RuntimeExecutionCandidate {
  /** Unique identifier for this candidate */
  id: string;
  /** The request draft ID this candidate originates from */
  requestDraftId: string;
  /** The skill ID this candidate originates from */
  skillId: string;
  /** The skill name for display */
  skillName: string;
  /** The Runtime pattern (e.g. "file_pipeline", "hybrid", "launcher") */
  pattern: string;
  /** Current candidate lifecycle state */
  state: RuntimeExecutionCandidateState;
  /** Risk level determined for this candidate */
  riskLevel: RuntimeExecutionCandidateRiskLevel;
  /** Short human-readable summary of what this candidate represents */
  summary: string;
  /** Gates that must be passed for Runtime eligibility */
  gates: RuntimeExecutionGate[];
  /** Capabilities this candidate has */
  capabilities: RuntimeExecutionCapability[];
  /** Whether this candidate requires Runtime gating */
  requiresRuntimeGate: boolean;
  /** Optional reason for blocked state */
  blockedReason?: string;
  /** Whether the confirmation step has been completed */
  confirmationCompleted: boolean;
  /** Whether the environment validation step has been completed */
  environmentValidated: boolean;
  /** Whether this candidate is read-only (cannot proceed to Runtime gating) */
  readOnly: boolean;
  /** ISO timestamp when this candidate was generated */
  generatedAt?: string;
}

// ── Pure helper functions ───────────────────────────────────────────────────

/**
 * createEmptyRuntimeExecutionCandidate — creates an empty candidate with default values.
 *
 * Useful as a starting point before populating with assessed data.
 *
 * Pure function — operates only on provided data.
 *
 * @param skillId - The skill ID this candidate originates from
 * @param skillName - The skill name for display
 * @param pattern - The Runtime pattern
 * @returns A new RuntimeExecutionCandidate with empty/default values
 */
export function createEmptyRuntimeExecutionCandidate(
  skillId: string = "",
  skillName: string = "",
  pattern: string = "interactive",
): RuntimeExecutionCandidate {
  return {
    id: "",
    requestDraftId: "",
    skillId,
    skillName,
    pattern,
    state: "candidate",
    riskLevel: "safe",
    summary: "",
    gates: [],
    capabilities: [],
    requiresRuntimeGate: false,
    confirmationCompleted: false,
    environmentValidated: false,
    readOnly: false,
  };
}

/**
 * createMockRuntimeExecutionCandidate — creates a mock candidate for
 * development/testing/demo purposes.
 *
 * This is NOT a real candidate. It is a placeholder for UI development.
 *
 * Pure function — operates only on provided data.
 *
 * @param overrides - Optional partial overrides
 * @returns A new RuntimeExecutionCandidate with mock data
 */
export function createMockRuntimeExecutionCandidate(
  overrides?: Partial<RuntimeExecutionCandidate>,
): RuntimeExecutionCandidate {
  const base: RuntimeExecutionCandidate = {
    id: "candidate-mock-001",
    requestDraftId: "draft-mock-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "candidate",
    riskLevel: "safe",
    summary: "已审查的 Runtime 候选：可进入 Runtime 门控阶段",
    gates: [
      {
        id: "gate-env",
        label: "环境校验",
        category: "environment",
        status: "ready",
        required: true,
        blocking: true,
        summary: "环境检测已完成，所有检查项通过",
      },
      {
        id: "gate-permissions",
        label: "权限确认",
        category: "permissions",
        status: "ready",
        required: true,
        blocking: true,
        summary: "权限已确认，操作在授权范围内",
      },
      {
        id: "gate-outputs",
        label: "输出校验",
        category: "outputs",
        status: "ready",
        required: true,
        blocking: true,
        summary: "输出目标已验证，路径有效",
      },
      {
        id: "gate-readiness",
        label: "Runtime 就绪",
        category: "runtime_readiness",
        status: "review",
        required: true,
        blocking: false,
        summary: "Runtime 基础设施就绪，待门控确认",
      },
    ],
    capabilities: [
      {
        id: "cap-output",
        label: "output_generation",
        enabled: true,
        riskLevel: "safe",
        description: "可生成输出文件",
      },
      {
        id: "cap-export",
        label: "export_candidate",
        enabled: true,
        riskLevel: "safe",
        description: "可导出结果",
      },
      {
        id: "cap-runtime",
        label: "runtime_candidate",
        enabled: true,
        riskLevel: "review",
        description: "可进入 Runtime 门控",
      },
    ],
    requiresRuntimeGate: true,
    confirmationCompleted: true,
    environmentValidated: true,
    readOnly: false,
    generatedAt: "2026-05-26T06:00:00.000Z",
  };

  return { ...base, ...overrides };
}

/**
 * hasBlockingRuntimeExecutionGate — checks whether any gate is both
 * blocking and not in "ready" status.
 *
 * Pure function — operates only on provided data.
 *
 * @param candidate - The candidate to check
 * @returns true if any blocking gate is not ready
 */
export function hasBlockingRuntimeExecutionGate(
  candidate: RuntimeExecutionCandidate,
): boolean {
  return candidate.gates.some(
    (gate) => gate.blocking && gate.status !== "ready",
  );
}

/**
 * canRuntimeExecutionCandidateProceed — checks whether the candidate
 * can proceed to Runtime gating.
 *
 * Returns true when:
 * - state is not "blocked"
 * - no blocking gates are unsatisfied
 * - confirmation is completed
 * - environment is validated
 * - candidate is not read-only
 *
 * Pure function — operates only on provided data.
 *
 * @param candidate - The candidate to check
 * @returns true if the candidate can proceed to Runtime gating
 */
export function canRuntimeExecutionCandidateProceed(
  candidate: RuntimeExecutionCandidate,
): boolean {
  if (candidate.state === "blocked") return false;
  if (candidate.state === "review_required") return false;
  if (candidate.readOnly) return false;
  if (!candidate.confirmationCompleted) return false;
  if (hasBlockingRuntimeExecutionGate(candidate)) return false;
  return true;
}

/**
 * getRuntimeExecutionCandidateStateLabel — returns a human-readable label for
 * a candidate state value.
 *
 * Pure function — operates only on provided data.
 *
 * @param state - The candidate state
 * @returns A human-readable state label string
 */
export function getRuntimeExecutionCandidateStateLabel(
  state: RuntimeExecutionCandidateState,
): string {
  switch (state) {
    case "candidate":
      return "候选阶段";
    case "review_required":
      return "需审查";
    case "ready_for_runtime_gate":
      return "就绪";
    case "blocked":
      return "已阻塞";
  }
}

/**
 * getRuntimeExecutionCandidateRiskLabel — returns a human-readable label for
 * a candidate risk level value.
 *
 * Pure function — operates only on provided data.
 *
 * @param riskLevel - The risk level
 * @returns A human-readable risk label string
 */
export function getRuntimeExecutionCandidateRiskLabel(
  riskLevel: RuntimeExecutionCandidateRiskLevel,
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
 * getGateCategoryLabel — returns a human-readable label for a
 * gate category value.
 *
 * Pure function — operates only on provided data.
 *
 * @param category - The gate category
 * @returns A human-readable category label string
 */
export function getGateCategoryLabel(
  category: RuntimeExecutionGateCategory,
): string {
  switch (category) {
    case "environment":
      return "环境";
    case "permissions":
      return "权限";
    case "outputs":
      return "输出";
    case "runtime_readiness":
      return "Runtime 就绪";
    case "capability_review":
      return "能力审查";
  }
}

/**
 * getGateStatusLabel — returns a human-readable label for a
 * gate status value.
 *
 * Pure function — operates only on provided data.
 *
 * @param status - The gate status
 * @returns A human-readable status label string
 */
export function getGateStatusLabel(status: RuntimeExecutionGateStatus): string {
  switch (status) {
    case "ready":
      return "就绪";
    case "review":
      return "需审查";
    case "blocked":
      return "阻塞";
    case "unknown":
      return "未知";
  }
}

/**
 * getCapabilityLabelDisplay — returns a human-readable label for a
 * capability label value.
 *
 * Pure function — operates only on provided data.
 *
 * @param label - The capability label
 * @returns A human-readable label string
 */
export function getCapabilityLabelDisplay(
  label: RuntimeExecutionCapabilityLabel,
): string {
  switch (label) {
    case "output_generation":
      return "输出生成";
    case "export_candidate":
      return "导出候选";
    case "runtime_candidate":
      return "Runtime 候选";
    case "preview_only":
      return "仅预览";
    case "read_only":
      return "只读";
  }
}

/**
 * getGateCounts — returns counts of gates by status.
 *
 * Pure function — operates only on provided data.
 *
 * @param gates - The gates to count
 * @returns An object with counts for each status
 */
export function getGateCounts(
  gates: RuntimeExecutionGate[],
): Record<RuntimeExecutionGateStatus, number> {
  const counts: Record<RuntimeExecutionGateStatus, number> = {
    ready: 0,
    review: 0,
    blocked: 0,
    unknown: 0,
  };
  for (const gate of gates) {
    counts[gate.status]++;
  }
  return counts;
}

/**
 * getEnabledCapabilityCount — returns the count of enabled capabilities.
 *
 * Pure function — operates only on provided data.
 *
 * @param capabilities - The capabilities to count
 * @returns The number of enabled capabilities
 */
export function getEnabledCapabilityCount(
  capabilities: RuntimeExecutionCapability[],
): number {
  return capabilities.filter((cap) => cap.enabled).length;
}