/**
 * RuntimeEnvironmentPrecheck — shared pure protocol for read-only environment precheck.
 *
 * This module defines the types, request/result shapes, and pure helper functions
 * for the Runtime Environment Precheck phase.
 *
 * IMPORTANT: This module is PURE — NO Node APIs, NO filesystem, NO process, NO IPC.
 * It can be safely imported in renderer, preload, and main.
 *
 * Categories:
 * - "node" — Node.js availability and version
 * - "python" — Python availability and version
 * - "dependencies" — Basic dependency availability (safe checks only)
 * - "sandbox" — Sandbox support status
 * - "filesystem" — Filesystem permission status
 * - "permissions" — OS permission/security status
 *
 * Statuses:
 * - "ready" — Check passed, resource is available
 * - "warning" — Check passed with caveats (e.g. old version)
 * - "blocked" — Check failed, required resource unavailable
 * - "unknown" — Check not performed or not applicable
 */

// ── Status type ────────────────────────────────────────────────────────────

export type RuntimeEnvironmentPrecheckStatus =
  | "ready"
  | "warning"
  | "blocked"
  | "unknown";

// ── Category type ──────────────────────────────────────────────────────────

export type RuntimeEnvironmentPrecheckCategory =
  | "node"
  | "python"
  | "dependencies"
  | "sandbox"
  | "filesystem"
  | "permissions";

// ── Precheck item ───────────────────────────────────────────────────────────

/**
 * A single environment precheck item.
 * Each item represents one check (e.g. Node version, Python availability).
 */
export interface RuntimeEnvironmentPrecheckItem {
  /** Unique identifier for this check item (e.g. "node-version", "python-version") */
  id: string;
  /** Category this item belongs to */
  category: RuntimeEnvironmentPrecheckCategory;
  /** Human-readable label (e.g. "Node.js 版本") */
  label: string;
  /** Status of this check */
  status: RuntimeEnvironmentPrecheckStatus;
  /** One-line summary (e.g. "Node.js v18.17.0 已就绪") */
  summary: string;
  /** Optional detailed message (e.g. "推荐使用 v18.x 或更高版本") */
  detail?: string;
  /** Whether this check is required for the Skill to run */
  required: boolean;
  /** Whether execution can continue even if this check fails */
  canContinue: boolean;
}

// ── Precheck request ───────────────────────────────────────────────────────

/**
 * A request to perform a read-only environment precheck.
 * The request is created by the renderer and sent to main via preload IPC.
 */
export interface RuntimeEnvironmentPrecheckRequest {
  /** Unique request identifier */
  id: string;
  /** ID of the Skill being checked */
  skillId: string;
  /** Human-readable name of the Skill */
  skillName: string;
  /** Runtime pattern of the Skill being checked */
  pattern: string;
  /** ISO timestamp when the request was created */
  requestedAt: string;
  /** Specific checks to perform. If empty, main decides based on pattern. */
  checks: RuntimeEnvironmentPrecheckCategory[];
}

// ── Precheck result ────────────────────────────────────────────────────────

/**
 * The result of a read-only environment precheck.
 * This is ALWAYS read-only — no mutation occurred during the check.
 *
 * The `readOnly: true` field guarantees that no filesystem or system mutation
 * happened during the precheck.
 */
export interface RuntimeEnvironmentPrecheckResult {
  /** Request ID this result corresponds to */
  requestId: string;
  /** Overall precheck status (aggregated from items) */
  status: RuntimeEnvironmentPrecheckStatus;
  /** Individual check items */
  items: RuntimeEnvironmentPrecheckItem[];
  /** One-line summary of the overall result */
  summary: string;
  /** ISO timestamp when the check was performed */
  checkedAt: string;
  /** Guarantee: this was a read-only operation */
  readOnly: true;
}

// ── Pure helper: create unknown result ─────────────────────────────────────

/**
 * Create a RuntimeEnvironmentPrecheckResult with all checks in "unknown" status.
 * Used when precheck was not performed (e.g. before user clicks check).
 *
 * Pure function — no side effects.
 */
export function createUnknownRuntimeEnvironmentPrecheckResult(
  requestId: string = "unknown",
  skillId: string = "",
  skillName: string = "",
): RuntimeEnvironmentPrecheckResult {
  const categories: RuntimeEnvironmentPrecheckCategory[] = [
    "node",
    "python",
    "dependencies",
    "sandbox",
    "filesystem",
    "permissions",
  ];

  const items: RuntimeEnvironmentPrecheckItem[] = categories.map((cat) => ({
    id: `${cat}-check`,
    category: cat,
    label: getDefaultLabelForCategory(cat),
    status: "unknown",
    summary: "未检测",
    required: cat === "node" || cat === "python",
    canContinue: true,
  }));

  return {
    requestId,
    status: "unknown",
    items,
    summary: "未检测 — 点击「检查环境状态」执行只读预检",
    checkedAt: new Date().toISOString(),
    readOnly: true,
  };
}

/**
 * Get the default Chinese label for a precheck category.
 * Pure helper.
 */
function getDefaultLabelForCategory(
  category: RuntimeEnvironmentPrecheckCategory,
): string {
  const labelMap: Record<RuntimeEnvironmentPrecheckCategory, string> = {
    node: "Node.js",
    python: "Python",
    dependencies: "依赖",
    sandbox: "沙箱",
    filesystem: "文件系统",
    permissions: "权限",
  };
  return labelMap[category] ?? category;
}

// ── Pure helper: check for blocking issues ─────────────────────────────────

/**
 * Check whether the precheck result has any blocking issues.
 * Returns true if any required item is "blocked".
 *
 * Pure function — no side effects.
 */
export function hasBlockingRuntimeEnvironmentPrecheckIssue(
  result: RuntimeEnvironmentPrecheckResult,
): boolean {
  return result.items.some(
    (item) => item.required && item.status === "blocked",
  );
}

// ── Pure helper: convert precheck result to validation ─────────────────────

import type { RuntimeEnvironmentValidation } from "./runtimeEnvironmentValidation";
import { getRuntimeEnvironmentValidationSummary } from "./runtimeEnvironmentValidation";

/**
 * Convert a RuntimeEnvironmentPrecheckResult into a RuntimeEnvironmentValidation
 * that can be consumed by the existing RuntimeEnvironmentValidationPanel UI.
 *
 * This is the bridge between the precheck protocol and the existing panel.
 *
 * Pure function — no side effects.
 */
export function convertPrecheckResultToRuntimeEnvironmentValidation(
  precheckResult: RuntimeEnvironmentPrecheckResult,
): RuntimeEnvironmentValidation {
  const items = precheckResult.items.map((item) => ({
    id: item.id,
    category: item.category,
    label: item.label,
    status: item.status,
    summary: item.summary,
    detail: item.detail,
    required: item.required,
    canContinue: item.canContinue,
  }));

  return {
    overallStatus: precheckResult.status,
    overallSummary: precheckResult.summary,
    items,
    checkedAt: precheckResult.checkedAt,
  };
}

// ── Pure helper: get human-readable precheck summary ───────────────────────

/**
 * Get a human-readable summary of the precheck result status.
 * Pure function — no side effects.
 */
export function getRuntimeEnvironmentPrecheckSummary(
  result: RuntimeEnvironmentPrecheckResult,
): string {
  const readyCount = result.items.filter((i) => i.status === "ready").length;
  const warningCount = result.items.filter((i) => i.status === "warning").length;
  const blockedCount = result.items.filter((i) => i.status === "blocked").length;
  const unknownCount = result.items.filter((i) => i.status === "unknown").length;
  const total = result.items.length;

  const parts: string[] = [];
  if (readyCount > 0) parts.push(`${readyCount} 项就绪`);
  if (warningCount > 0) parts.push(`${warningCount} 项需注意`);
  if (blockedCount > 0) parts.push(`${blockedCount} 项阻塞`);
  if (unknownCount > 0) parts.push(`${unknownCount} 项未检测`);

  if (parts.length === 0) return `共 ${total} 项`;

  return `${parts.join("，")} / 共 ${total} 项`;
}

/**
 * Ensure runtimeEnvironmentValidation is imported for type-only usage.
 * This is a type-only re-export for convenience.
 */
export type { RuntimeEnvironmentValidation } from "./runtimeEnvironmentValidation";