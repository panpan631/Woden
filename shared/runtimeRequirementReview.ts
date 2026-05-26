/**
 * RuntimeRequirementReview — shared pure protocol for read-only requirement review
 * and dependency guidance.
 *
 * This module defines types and pure helpers for the Requirement Review phase,
 * which explains missing or uncertain runtime capabilities after the Environment
 * Precheck, without installing anything.
 *
 * IMPORTANT: This module is PURE — NO Node APIs, NO filesystem, NO process, NO IPC.
 * It can be safely imported in renderer, preload, and main.
 *
 * Core rule:
 * Requirement Review explains missing capabilities.
 * It does NOT fix or install anything.
 *
 * Categories:
 * - "python" — Python runtime availability
 * - "node" — Node.js runtime availability
 * - "dependency" — Dependency availability
 * - "sandbox" — Sandbox support
 * - "filesystem" — Filesystem access
 * - "permission" — OS permissions
 * - "unknown" — Uncategorized / unknown
 *
 * Statuses:
 * - "satisfied" — Capability is available
 * - "missing" — Capability is missing
 * - "warning" — Capability has concerns
 * - "unknown" — Capability not yet checked
 * - "blocked" — Capability is blocked / unavailable
 *
 * Severities:
 * - "info" — Informational, no action needed
 * - "warning" — Should be addressed but may not block
 * - "blocking" — Must be resolved before proceeding
 *
 * Action kinds:
 * - "guidance" — General guidance / explanation
 * - "documentation" — Reference to documentation
 * - "user_action_required" — User must take manual action
 * - "future_install_candidate" — May be installed in a future phase
 */

// ── Status type ────────────────────────────────────────────────────────────

export type RuntimeRequirementStatus =
  | "satisfied"
  | "missing"
  | "warning"
  | "unknown"
  | "blocked";

// ── Category type ──────────────────────────────────────────────────────────

export type RuntimeRequirementCategory =
  | "python"
  | "node"
  | "dependency"
  | "sandbox"
  | "filesystem"
  | "permission"
  | "unknown";

// ── Severity type ──────────────────────────────────────────────────────────

export type RuntimeRequirementSeverity =
  | "info"
  | "warning"
  | "blocking";

// ── Action kind type ────────────────────────────────────────────────────────

export type RuntimeRequirementActionKind =
  | "guidance"
  | "documentation"
  | "user_action_required"
  | "future_install_candidate";

// ── Requirement item ───────────────────────────────────────────────────────

/**
 * A single requirement review item.
 * Each item represents one capability check result with guidance.
 */
export interface RuntimeRequirementItem {
  /** Unique identifier for this requirement item */
  id: string;
  /** Category this item belongs to */
  category: RuntimeRequirementCategory;
  /** Human-readable label (e.g. "Python 环境", "依赖检查") */
  label: string;
  /** Status of this requirement */
  status: RuntimeRequirementStatus;
  /** Severity level */
  severity: RuntimeRequirementSeverity;
  /** One-line summary (e.g. "Python 3.8+ 未安装") */
  summary: string;
  /** Optional detailed explanation */
  detail?: string;
  /** Suggested action text for the user */
  suggestedAction?: string;
  /** Kind of action suggested */
  actionKind: RuntimeRequirementActionKind;
  /** Whether the user can continue despite this item */
  canContinue: boolean;
  /** Whether this is a candidate for future installation (true only for dependency/python missing) */
  installCandidate: boolean;
}

// ── Requirement review ──────────────────────────────────────────────────────

/**
 * The complete requirement review for a Skill.
 *
 * This is ALWAYS read-only — no mutation occurred during the review.
 * The `readOnly: true` field guarantees that no filesystem or system mutation
 * happened during the review process.
 */
export interface RuntimeRequirementReview {
  /** Unique identifier for this review */
  id: string;
  /** ID of the Skill being reviewed */
  skillId: string;
  /** Human-readable name of the Skill */
  skillName: string;
  /** ID of the source precheck result, if available */
  sourcePrecheckId?: string;
  /** Overall status (aggregated from items) */
  status: RuntimeRequirementStatus;
  /** Short one-line summary */
  summary: string;
  /** Individual requirement items */
  items: RuntimeRequirementItem[];
  /** ISO timestamp when the review was generated */
  generatedAt?: string;
  /** Guarantee: this is a read-only operation — no install/filesystem mutation */
  readOnly: true;
}

// ── Pure helper: create empty review ───────────────────────────────────────

/**
 * Create an empty RuntimeRequirementReview with no items.
 *
 * Pure function — no side effects.
 */
export function createEmptyRuntimeRequirementReview(
  id: string = "",
  skillId: string = "",
  skillName: string = "",
): RuntimeRequirementReview {
  return {
    id,
    skillId,
    skillName,
    status: "unknown",
    summary: "当前未执行需求审查",
    items: [],
    readOnly: true,
  };
}

// ── Pure helper: create from precheck result ────────────────────────────────

import type { RuntimeEnvironmentPrecheckResult } from "./runtimeEnvironmentPrecheck";

/**
 * Derive RuntimeRequirementSeverity from a precheck status and item properties.
 * Pure helper.
 */
function deriveSeverity(
  status: string,
  required: boolean,
  canContinue: boolean,
): RuntimeRequirementSeverity {
  if (status === "blocked" && required) return "blocking";
  if (status === "blocked" && !required) return "warning";
  if (status === "warning") return "warning";
  if (status === "unknown") return required ? "warning" : "info";
  return "info";
}

/**
 * Derive RuntimeRequirementActionKind from category and status.
 * Pure helper.
 */
function deriveActionKind(
  category: string,
  status: string,
): RuntimeRequirementActionKind {
  if (status === "ready" || status === "satisfied") return "guidance";
  if (status === "unknown") return "guidance";
  if (status === "blocked" || status === "missing") {
    if (category === "python" || category === "dependency" || category === "node") {
      return "user_action_required";
    }
    return "user_action_required";
  }
  if (status === "warning") return "documentation";
  return "guidance";
}

/**
 * Determine if an item should be marked as installCandidate.
 * Only dependency/python/node missing/blocked cases may be marked.
 * Pure helper.
 */
function isInstallCandidate(
  category: string,
  status: string,
): boolean {
  if (status !== "blocked" && status !== "missing") return false;
  return category === "dependency" || category === "python" || category === "node";
}

/**
 * Get suggested action text based on category and status.
 * Pure helper.
 */
function getSuggestedAction(
  category: string,
  status: string,
  label: string,
): string | undefined {
  if (status === "ready" || status === "satisfied") return undefined;
  if (status === "unknown") return "需要进一步确认";
  if (status === "blocked" || status === "missing") {
    if (category === "python") return `需安装 Python 3.8+ 环境`;
    if (category === "node") return `需安装 Node.js 18+ 环境`;
    if (category === "dependency") return `需安装缺失依赖`;
    return `需手动配置 ${label}`;
  }
  if (status === "warning") {
    return "建议关注相关配置";
  }
  return undefined;
}

/**
 * Map precheck category to requirement category.
 * Pure helper.
 */
function mapCategory(cat: string): RuntimeRequirementCategory {
  const categoryMap: Record<string, RuntimeRequirementCategory> = {
    node: "node",
    python: "python",
    dependencies: "dependency",
    sandbox: "sandbox",
    filesystem: "filesystem",
    permissions: "permission",
  };
  return categoryMap[cat] ?? "unknown";
}

/**
 * Create a RuntimeRequirementReview from a RuntimeEnvironmentPrecheckResult.
 *
 * Conversion rules:
 * - ready precheck items → satisfied requirements
 * - warning items → warning requirements
 * - blocked items → blocking requirements
 * - unknown items → unknown guidance items
 * - installCandidate may be true only for dependency/python missing cases
 * - readOnly must remain true
 *
 * Pure function — no side effects.
 */
export function createRequirementReviewFromPrecheck(
  precheck: RuntimeEnvironmentPrecheckResult,
  reviewId?: string,
): RuntimeRequirementReview {
  const items: RuntimeRequirementItem[] = precheck.items.map((item) => {
    // Map precheck status to requirement status
    const status: RuntimeRequirementStatus =
      item.status === "ready" ? "satisfied"
      : item.status === "warning" ? "warning"
      : item.status === "blocked" ? "blocked"
      : "unknown";

    const category = mapCategory(item.category);
    const severity = deriveSeverity(item.status, item.required, item.canContinue);
    const actionKind = deriveActionKind(item.category, item.status);
    const installCandidate = isInstallCandidate(item.category, item.status);
    const suggestedAction = getSuggestedAction(item.category, item.status, item.label);

    return {
      id: `req-${item.id}`,
      category,
      label: item.label,
      status,
      severity,
      summary: item.summary,
      detail: item.detail,
      suggestedAction,
      actionKind,
      canContinue: item.canContinue,
      installCandidate,
    };
  });

  // Derive overall status
  const overallStatus: RuntimeRequirementStatus =
    items.some((i) => i.status === "blocked") ? "blocked"
    : items.some((i) => i.status === "missing") ? "missing"
    : items.some((i) => i.status === "warning") ? "warning"
    : items.some((i) => i.status === "unknown") ? "unknown"
    : "satisfied";

  // Generate summary
  const satisfiedCount = items.filter((i) => i.status === "satisfied").length;
  const blockedCount = items.filter((i) => i.status === "blocked").length;
  const missingCount = items.filter((i) => i.status === "missing").length;
  const warningCount = items.filter((i) => i.status === "warning").length;
  const unknownCount = items.filter((i) => i.status === "unknown").length;

  const parts: string[] = [];
  if (blockedCount > 0) parts.push(`${blockedCount} 项缺失阻塞`);
  if (missingCount > 0) parts.push(`${missingCount} 项缺失`);
  if (warningCount > 0) parts.push(`${warningCount} 项需注意`);
  if (unknownCount > 0) parts.push(`${unknownCount} 项未检测`);
  if (satisfiedCount > 0) parts.push(`${satisfiedCount} 项已满足`);

  const summary = parts.length > 0 ? parts.join("，") : "未执行审查";
  const fullSummary = overallStatus === "blocked"
    ? `需求审查未通过 — ${summary}`
    : overallStatus === "warning"
      ? `需求需关注 — ${summary}`
      : overallStatus === "satisfied"
        ? `需求已满足 — ${summary}`
        : `需求审查 — ${summary}`;

  return {
    id: reviewId ?? `review-${precheck.requestId}`,
    skillId: "",  // Not available on precheck result directly
    skillName: "",
    sourcePrecheckId: precheck.requestId,
    status: overallStatus,
    summary: fullSummary,
    items,
    generatedAt: new Date().toISOString(),
    readOnly: true,
  };
}

// ── Pure helper: check for blocking requirements ───────────────────────────

/**
 * Check whether the requirement review has any blocking items.
 * Returns true if any item has status "blocked" or severity "blocking".
 *
 * Pure function — no side effects.
 */
export function hasBlockingRuntimeRequirement(
  review: RuntimeRequirementReview,
): boolean {
  return review.items.some(
    (item) => item.status === "blocked" || item.severity === "blocking",
  );
}

// ── Pure helper: get summary text ──────────────────────────────────────────

/**
 * Get a human-readable summary of the requirement review.
 *
 * Pure function — no side effects.
 */
export function getRuntimeRequirementReviewSummary(
  review: RuntimeRequirementReview,
): string {
  return review.summary;
}

// ── Pure helper: get status label ──────────────────────────────────────────

/**
 * Get a human-readable label for a requirement status.
 *
 * Pure function — no side effects.
 */
export function getRuntimeRequirementStatusLabel(
  status: RuntimeRequirementStatus,
): string {
  const labelMap: Record<RuntimeRequirementStatus, string> = {
    satisfied: "已满足",
    missing: "缺失",
    warning: "需注意",
    unknown: "未检测",
    blocked: "已阻塞",
  };
  return labelMap[status] ?? "未知";
}

// ── Pure helper: get severity label ────────────────────────────────────────

/**
 * Get a human-readable label for a requirement severity.
 *
 * Pure function — no side effects.
 */
export function getRuntimeRequirementSeverityLabel(
  severity: RuntimeRequirementSeverity,
): string {
  const labelMap: Record<RuntimeRequirementSeverity, string> = {
    info: "提示",
    warning: "警告",
    blocking: "阻塞",
  };
  return labelMap[severity] ?? "未知";
}

// ── Pure helper: get category label ────────────────────────────────────────

/**
 * Get a human-readable label for a requirement category.
 *
 * Pure function — no side effects.
 */
export function getRuntimeRequirementCategoryLabel(
  category: RuntimeRequirementCategory,
): string {
  const labelMap: Record<RuntimeRequirementCategory, string> = {
    python: "Python 环境",
    node: "Node.js 环境",
    dependency: "依赖",
    sandbox: "沙箱",
    filesystem: "文件系统",
    permission: "权限",
    unknown: "其他",
  };
  return labelMap[category] ?? "未知";
}

// ── Pure helper: get action kind label ─────────────────────────────────────

/**
 * Get a human-readable label for an action kind.
 *
 * Pure function — no side effects.
 */
export function getRuntimeRequirementActionKindLabel(
  actionKind: RuntimeRequirementActionKind,
): string {
  const labelMap: Record<RuntimeRequirementActionKind, string> = {
    guidance: "说明",
    documentation: "参考文档",
    user_action_required: "需手动操作",
    future_install_candidate: "可能需要后续安装",
  };
  return labelMap[actionKind] ?? "未知";
}