/**
 * DependencyInstallConfirmation — shared pure protocol for dependency install
 * confirmation requests.
 *
 * This module defines types and pure helpers for the Dependency Install
 * Confirmation phase, which requests user approval for dependency installation
 * candidates without installing anything.
 *
 * IMPORTANT: This module is PURE — NO Node APIs, NO filesystem, NO Node process, NO IPC.
 * It can be safely imported in renderer, preload, and main.
 *
 * Core rule:
 * Install Confirmation requests approval.
 * It does NOT install.
 *
 * States:
 * - "not_required" — No install candidates exist
 * - "review_required" — Install candidates exist, need review
 * - "ready_for_confirmation" — Ready for user confirmation
 * - "confirmed" — User has confirmed installation intent
 * - "blocked" — Blocking dependencies cannot be installed
 *
 * Risk levels:
 * - "safe" — No risk
 * - "review" — Needs review
 * - "sensitive" — Sensitive operation
 * - "blocked" — Cannot proceed
 *
 * Targets:
 * - "python" — Python package
 * - "node" — Node.js package
 * - "system" — System package
 * - "unknown" — Unknown target
 *
 * Package managers:
 * - "pip" — Python pip
 * - "npm" — Node.js npm
 * - "uv" — Python uv
 * - "poetry" — Python poetry
 * - "unknown" — Unknown manager
 */

// ── State type ────────────────────────────────────────────────────────────

export type DependencyInstallConfirmationState =
  | "not_required"
  | "review_required"
  | "ready_for_confirmation"
  | "confirmed"
  | "blocked";

// ── Risk level type ───────────────────────────────────────────────────────

export type DependencyInstallConfirmationRiskLevel =
  | "safe"
  | "review"
  | "sensitive"
  | "blocked";

// ── Target type ───────────────────────────────────────────────────────────

export type DependencyInstallTarget =
  | "python"
  | "node"
  | "system"
  | "unknown";

// ── Package manager type ──────────────────────────────────────────────────

export type DependencyInstallPackageManager =
  | "pip"
  | "npm"
  | "uv"
  | "poetry"
  | "unknown";

// ── Confirmation item ─────────────────────────────────────────────────────

/**
 * A single dependency install confirmation item.
 * Each item represents one package or dependency that needs user approval.
 */
export interface DependencyInstallConfirmationItem {
  /** Unique identifier for this item */
  id: string;
  /** Human-readable label (e.g. "Python 依赖: pandas") */
  label: string;
  /** Installation target */
  target: DependencyInstallTarget;
  /** Package manager to use */
  packageManager: DependencyInstallPackageManager;
  /** Package name, if applicable */
  packageName?: string;
  /** Version specification, if applicable (e.g. ">=1.5.0") */
  versionSpec?: string;
  /** Reason this dependency is needed */
  reason: string;
  /** Whether this dependency is required */
  required: boolean;
  /** Risk level for this specific item */
  riskLevel: DependencyInstallConfirmationRiskLevel;
  /** Whether the user can continue without installing this dependency */
  canContinueWithoutInstall: boolean;
  /** Whether the user has confirmed this item */
  confirmed: boolean;
}

// ── Confirmation payload ──────────────────────────────────────────────────

/**
 * The complete dependency install confirmation payload for a Skill.
 *
 * This payload requests user approval for dependency installation.
 * It does NOT perform any installation.
 * The `readOnly: true` field guarantees that no mutation occurred.
 */
export interface DependencyInstallConfirmation {
  /** Unique identifier for this confirmation */
  id: string;
  /** ID of the Skill */
  skillId: string;
  /** Human-readable name of the Skill */
  skillName: string;
  /** ID of the source RequirementReview, if available */
  sourceRequirementReviewId?: string;
  /** Current state of this confirmation */
  state: DependencyInstallConfirmationState;
  /** Overall risk level */
  riskLevel: DependencyInstallConfirmationRiskLevel;
  /** Short one-line summary */
  summary: string;
  /** Individual install candidate items */
  items: DependencyInstallConfirmationItem[];
  /** Whether explicit user confirmation is required */
  requiresExplicitConfirmation: boolean;
  /** Whether the user has confirmed */
  confirmedByUser: boolean;
  /** Whether this payload is read-only (always true in this phase) */
  readOnly: boolean;
  /** ISO timestamp when the confirmation was generated */
  generatedAt?: string;
}

// ── Pure helper: create empty confirmation ────────────────────────────────

/**
 * Create an empty DependencyInstallConfirmation with no items.
 *
 * Pure function — no side effects.
 */
export function createEmptyDependencyInstallConfirmation(
  id: string = "",
  skillId: string = "",
  skillName: string = "",
): DependencyInstallConfirmation {
  return {
    id,
    skillId,
    skillName,
    state: "not_required",
    riskLevel: "safe",
    summary: "",
    items: [],
    requiresExplicitConfirmation: false,
    confirmedByUser: false,
    readOnly: true,
  };
}

// ── Pure helper: create from requirement review ────────────────────────────

import type { RuntimeRequirementReview } from "./runtimeRequirementReview";

/**
 * Derive DependencyInstallConfirmationRiskLevel from requirement items.
 * Pure helper.
 */
function deriveRiskLevelFromRequirements(
  items: readonly { riskLevel?: string; status?: string }[],
): DependencyInstallConfirmationRiskLevel {
  if (items.some((i) => i.riskLevel === "blocked" || i.status === "blocked")) {
    return "blocked";
  }
  if (items.some((i) => i.riskLevel === "sensitive")) {
    return "sensitive";
  }
  if (items.some((i) => i.riskLevel === "review")) {
    return "review";
  }
  return "safe";
}

/**
 * Map requirement category/risk to install target.
 * Pure helper.
 */
function mapTargetFromCategory(
  category: string,
): DependencyInstallTarget {
  if (category === "python") return "python";
  if (category === "node") return "node";
  if (category === "dependency") return "python"; // Default for dependency
  return "unknown";
}

/**
 * Map package manager hint from requirement context.
 * Pure helper.
 */
function mapPackageManager(
  category: string,
  label: string,
): DependencyInstallPackageManager {
  if (category === "python") return "pip";
  if (category === "node") return "npm";
  // Heuristic: check label
  const lower = label.toLowerCase();
  if (lower.includes("pip") || lower.includes("python")) return "pip";
  if (lower.includes("npm") || lower.includes("node")) return "npm";
  if (lower.includes("uv")) return "uv";
  if (lower.includes("poetry")) return "poetry";
  return "unknown";
}

/**
 * Map requirement riskLevel to install riskLevel.
 * Pure helper.
 */
function mapRiskLevel(
  requirementRiskLevel: string,
  status: string,
): DependencyInstallConfirmationRiskLevel {
  if (requirementRiskLevel === "blocked" || status === "blocked") return "blocked";
  if (requirementRiskLevel === "sensitive") return "sensitive";
  if (requirementRiskLevel === "review" || requirementRiskLevel === "warning") return "review";
  return "safe";
}

/**
 * Create a DependencyInstallConfirmation from a RuntimeRequirementReview.
 *
 * Conversion rules:
 * - Only requirement items with installCandidate === true become items
 * - If no install candidates exist, state is "not_required"
 * - Missing dependency/python install candidates require explicit confirmation
 * - Blocked requirement review creates blocked confirmation
 * - confirmedByUser must default false
 * - readOnly must remain true
 *
 * Pure function — no side effects.
 */
export function createDependencyInstallConfirmationFromRequirementReview(
  review: RuntimeRequirementReview,
  confirmationId?: string,
): DependencyInstallConfirmation {
  // Filter to install candidate items only
  const installItems = review.items.filter((item) => item.installCandidate === true);

  // If no install candidates, return not_required
  if (installItems.length === 0) {
    return {
      id: confirmationId ?? `${review.id}-install-conf`,
      skillId: review.skillId,
      skillName: review.skillName,
      sourceRequirementReviewId: review.id,
      state: "not_required",
      riskLevel: "safe",
      summary: "没有需要安装的依赖",
      items: [],
      requiresExplicitConfirmation: false,
      confirmedByUser: false,
      readOnly: true,
    };
  }

  // Check if review is blocked
  const reviewBlocked = review.status === "blocked" || review.items.some((i) => i.status === "blocked");

  // Map items
  const items: DependencyInstallConfirmationItem[] = installItems.map((item) => ({
    id: `install-${item.id}`,
    label: item.label,
    target: mapTargetFromCategory(item.category),
    packageManager: mapPackageManager(item.category, item.label),
    packageName: item.label, // Use label as package name fallback
    reason: item.detail ?? item.summary,
    required: item.severity === "blocking" || item.status === "blocked" || item.status === "missing",
    riskLevel: mapRiskLevel(item.severity, item.status),
    canContinueWithoutInstall: item.canContinue,
    confirmed: false,
  }));

  // Determine state
  const state: DependencyInstallConfirmationState =
    reviewBlocked ? "blocked"
    : "review_required";

  // Determine overall risk level
  const riskLevel = reviewBlocked ? "blocked" : deriveRiskLevelFromRequirements(items);

  // Determine if explicit confirmation is required
  const requiresExplicitConfirmation = items.some(
    (item) => item.target === "python" || item.target === "node" || item.required,
  );

  // Build summary
  const pythonCount = items.filter((i) => i.target === "python" || i.target === "node").length;
  const totalCount = items.length;
  const summary = reviewBlocked
    ? `存在阻塞性依赖缺失`
    : `${totalCount} 个依赖候选项需要确认${pythonCount > 0 ? `（含 ${pythonCount} 个 Python/Node 环境依赖）` : ""}`;

  return {
    id: confirmationId ?? `${review.id}-install-conf`,
    skillId: review.skillId,
    skillName: review.skillName,
    sourceRequirementReviewId: review.id,
    state,
    riskLevel,
    summary,
    items,
    requiresExplicitConfirmation,
    confirmedByUser: false,
    readOnly: true,
  };
}

// ── Pure helper: check for blocking confirmation ──────────────────────────

/**
 * Check whether the dependency install confirmation has any blocking state.
 * Returns true if state is "blocked".
 *
 * Pure function — no side effects.
 */
export function hasBlockingDependencyInstallConfirmation(
  payload: DependencyInstallConfirmation,
): boolean {
  return payload.state === "blocked" || payload.items.some((item) => item.riskLevel === "blocked");
}

// ── Pure helper: check if confirmation can proceed ────────────────────────

/**
 * Check whether the dependency install confirmation can be confirmed.
 * Returns true if state is review_required or ready_for_confirmation.
 *
 * Pure function — no side effects.
 */
export function canConfirmDependencyInstall(
  payload: DependencyInstallConfirmation,
): boolean {
  if (payload.state === "blocked") return false;
  if (payload.state === "confirmed") return false;
  if (payload.state === "not_required") return false;
  return true;
}

// ── Pure helper: get state label ──────────────────────────────────────────

/**
 * Get a human-readable label for an install confirmation state.
 *
 * Pure function — no side effects.
 */
export function getDependencyInstallConfirmationStateLabel(
  state: DependencyInstallConfirmationState,
): string {
  const labelMap: Record<DependencyInstallConfirmationState, string> = {
    not_required: "无需安装",
    review_required: "需要审查",
    ready_for_confirmation: "就绪确认",
    confirmed: "已确认",
    blocked: "已阻塞",
  };
  return labelMap[state] ?? "未知";
}

// ── Pure helper: get target label ─────────────────────────────────────────

/**
 * Get a human-readable label for an install target.
 *
 * Pure function — no side effects.
 */
export function getDependencyInstallTargetLabel(
  target: DependencyInstallTarget,
): string {
  const labelMap: Record<DependencyInstallTarget, string> = {
    python: "Python",
    node: "Node.js",
    system: "系统",
    unknown: "未知",
  };
  return labelMap[target] ?? "未知";
}