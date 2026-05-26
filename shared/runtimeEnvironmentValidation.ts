/**
 * RuntimeEnvironmentValidation — shared protocol types and pure helpers
 *
 * This module defines the shape of environment validation data used
 * for UI/preview purposes only. It is a pure protocol layer:
 *
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * Status values represent preview state, NOT actual environment state.
 * Real validation happens at Runtime execution time.
 */

// ── Status types ────────────────────────────────────────────────────────────

/**
 * RuntimeEnvironmentValidationStatus — preview status for each validation item.
 *
 * - "ready":   Environment appears ready for this category
 * - "warning": Potential concern, but execution may proceed
 * - "blocked": Environment issue that would prevent execution
 * - "unknown": Current state not detected yet (default preview state)
 */
export type RuntimeEnvironmentValidationStatus = "ready" | "warning" | "blocked" | "unknown";

/**
 * RuntimeEnvironmentValidationItem — a single environment check item.
 */
export interface RuntimeEnvironmentValidationItem {
  /** Unique identifier for this validation item (e.g. "python", "dependencies") */
  id: string;
  /** Human-readable label (e.g. "Python 环境", "依赖检查") */
  label: string;
  /** Category group this item belongs to */
  category: RuntimeEnvironmentValidationCategory;
  /** Current preview status */
  status: RuntimeEnvironmentValidationStatus;
  /** Short one-line summary of the status */
  summary: string;
  /** Optional detailed description */
  detail?: string;
  /** Whether this item is required for execution */
  required: boolean;
  /** Whether execution can continue even if this item is not ready */
  canContinue: boolean;
}

/**
 * RuntimeEnvironmentValidationCategory — the group a validation item belongs to.
 */
export type RuntimeEnvironmentValidationCategory =
  | "node"
  | "python"
  | "dependencies"
  | "sandbox"
  | "filesystem"
  | "permissions";

/**
 * RuntimeEnvironmentValidation — the complete environment validation snapshot.
 *
 * This is a UI/preview-only structure. Real environment detection
 * happens at Runtime execution time.
 */
export interface RuntimeEnvironmentValidation {
  /** Overall status derived from individual items */
  overallStatus: RuntimeEnvironmentValidationStatus;
  /** List of individual environment check items */
  items: RuntimeEnvironmentValidationItem[];
  /** Optional summary text describing overall environment state */
  overallSummary: string;
  /** ISO timestamp when the check was performed (undefined if not checked) */
  checkedAt?: string;
}

// ── Helper functions (pure, no side effects) ────────────────────────────────

/**
 * createUnknownRuntimeEnvironmentValidation — creates a validation snapshot
 * where all items have "unknown" status.
 *
 * This is the default preview state before any real validation occurs.
 * It explicitly indicates that the environment has NOT been checked.
 *
 * Pure function — operates only on provided data.
 */
export function createUnknownRuntimeEnvironmentValidation(
  customSummary?: string,
): RuntimeEnvironmentValidation {
  const items: RuntimeEnvironmentValidationItem[] = [
    {
      id: "python",
      label: "Python 环境",
      category: "python",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验 Python 环境可用性",
      required: true,
      canContinue: false,
    },
    {
      id: "dependencies",
      label: "依赖检查",
      category: "dependencies",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验依赖完整性",
      required: true,
      canContinue: false,
    },
    {
      id: "sandbox",
      label: "沙箱状态",
      category: "sandbox",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验沙箱环境",
      required: true,
      canContinue: true,
    },
    {
      id: "filesystem",
      label: "文件系统",
      category: "filesystem",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验文件系统权限",
      required: false,
      canContinue: true,
    },
    {
      id: "permissions",
      label: "权限",
      category: "permissions",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验必要权限",
      required: false,
      canContinue: true,
    },
  ];

  return {
    overallStatus: "unknown",
    items,
    overallSummary: customSummary ?? "环境预览 — 当前未执行实际检测，需在 Runtime 执行前确认",
  };
}

/**
 * hasBlockingRuntimeEnvironmentIssue — checks whether any validation item
 * has a "blocked" status that prevents execution.
 *
 * Pure function — operates only on provided data.
 *
 * @param validation - The validation snapshot to check
 * @returns true if any item has status "blocked"
 */
export function hasBlockingRuntimeEnvironmentIssue(
  validation: RuntimeEnvironmentValidation,
): boolean {
  return validation.items.some((item) => item.status === "blocked");
}

/**
 * getRuntimeEnvironmentValidationSummary — produces a concise text summary
 * of the environment validation state.
 *
 * Pure function — operates only on provided data.
 *
 * @param validation - The validation snapshot to summarize
 * @returns A short summary string suitable for display
 */
export function getRuntimeEnvironmentValidationSummary(
  validation: RuntimeEnvironmentValidation,
): string {
  const total = validation.items.length;
  const readyCount = validation.items.filter((i) => i.status === "ready").length;
  const warningCount = validation.items.filter((i) => i.status === "warning").length;
  const blockedCount = validation.items.filter((i) => i.status === "blocked").length;
  const unknownCount = validation.items.filter((i) => i.status === "unknown").length;

  const parts: string[] = [];
  if (readyCount > 0) parts.push(`${readyCount} 项就绪`);
  if (warningCount > 0) parts.push(`${warningCount} 项需注意`);
  if (blockedCount > 0) parts.push(`${blockedCount} 项阻塞`);
  if (unknownCount > 0) parts.push(`${unknownCount} 项未检测`);

  const summary = parts.length > 0 ? parts.join("，") : "全部未检测";

  if (validation.overallStatus === "blocked") {
    return `环境检查未通过 — ${summary}`;
  }
  if (validation.overallStatus === "warning") {
    return `环境存在需要注意的问题 — ${summary}`;
  }
  if (validation.overallStatus === "ready") {
    return `环境就绪 — ${summary}`;
  }
  return `环境预览 — ${summary}`;
}

/**
 * Derive overall status from individual items.
 *
 * Pure function — operates only on provided data.
 * Priority: blocked > warning > unknown > ready
 */
export function deriveOverallStatus(
  items: RuntimeEnvironmentValidationItem[],
): RuntimeEnvironmentValidationStatus {
  if (items.some((i) => i.status === "blocked")) return "blocked";
  if (items.some((i) => i.status === "warning")) return "warning";
  if (items.some((i) => i.status === "unknown")) return "unknown";
  return "ready";
}