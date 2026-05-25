/**
 * RuntimePreviewPayload — shared Runtime Preview data protocol
 *
 * Standardizes Runtime Preview data into a reusable shared payload structure
 * so all Runtime-related Skill patterns use the same preview protocol.
 *
 * This is a pure protocol module:
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * This is NOT Runtime execution data.
 * It is a renderer/shared preview protocol only.
 */

// ── Risk levels ─────────────────────────────────────────────────────────────

/**
 * RuntimePreviewRiskLevel — indicates the risk level of a preview.
 *
 * - "safe":      No risk, read-only preview
 * - "review":    May require user review, but low risk
 * - "sensitive": Involves file operations or potentially impactful actions
 * - "unknown":   Risk not yet determined (default preview state)
 */
export type RuntimePreviewRiskLevel =
  | "safe"
  | "review"
  | "sensitive"
  | "unknown";

// ── Status values ───────────────────────────────────────────────────────────

/**
 * RuntimePreviewStatus — the current state of a preview payload.
 *
 * - "preview":              Initial preview state, not yet confirmed
 * - "pending_confirmation": User has reviewed, awaiting explicit confirmation
 * - "ready":                Confirmed and ready for execution
 * - "blocked":              Preview contains blocking issues
 */
export type RuntimePreviewStatus =
  | "preview"
  | "pending_confirmation"
  | "ready"
  | "blocked";

// ── Item types ──────────────────────────────────────────────────────────────

/**
 * RuntimePreviewItemType — allowed types for preview items.
 *
 * - "text":    Plain text description
 * - "path":    File or folder path
 * - "file":    Specific file reference
 * - "action":  An action that will be performed
 * - "warning": A warning or caution
 * - "status":  A status indicator
 */
export type RuntimePreviewItemType =
  | "text"
  | "path"
  | "file"
  | "action"
  | "warning"
  | "status";

// ── Item ────────────────────────────────────────────────────────────────────

/**
 * RuntimePreviewItem — a single preview item within a section.
 *
 * Each item represents a distinct piece of information shown to the user
 * during the preview phase.
 */
export interface RuntimePreviewItem {
  /** Unique identifier for this item */
  id: string;
  /** Short human-readable label */
  label: string;
  /** The value/content to display */
  value: string;
  /** The type of this item, which affects rendering */
  type: RuntimePreviewItemType;
  /** Whether this item should be visually highlighted */
  highlighted?: boolean;
  /** Optional warning message associated with this item */
  warning?: string;
}

// ── Section ─────────────────────────────────────────────────────────────────

/**
 * RuntimePreviewSection — a named group of preview items.
 *
 * Sections allow logical grouping of related preview information.
 */
export interface RuntimePreviewSection {
  /** Unique identifier for this section */
  id: string;
  /** Human-readable section title */
  title: string;
  /** Optional summary text describing the section */
  summary?: string;
  /** Items in this section */
  items: RuntimePreviewItem[];
}

// ── Payload ─────────────────────────────────────────────────────────────────

/**
 * RuntimePreviewPayload — the complete Runtime Preview data structure.
 *
 * Standardizes how preview data is structured across all Runtime patterns.
 * This is a UI/preview-only structure — it does NOT contain execution data.
 */
export interface RuntimePreviewPayload {
  /** Display title for the preview */
  title: string;
  /** Optional description providing context */
  description?: string;
  /** The Runtime pattern this preview belongs to (e.g. "file_pipeline") */
  pattern: string;
  /** Current preview status */
  status: RuntimePreviewStatus;
  /** Risk level determined for this preview */
  riskLevel: RuntimePreviewRiskLevel;
  /** Sections of preview items grouped logically */
  sections: RuntimePreviewSection[];
  /** Whether environment validation data is available (optional) */
  environmentValidation?: boolean;
  /** Optional list of estimated output descriptions */
  estimatedOutputs?: string[];
  /** Whether explicit user confirmation is required before proceeding */
  requiresConfirmation: boolean;
  /** Whether this preview is read-only (user cannot confirm/execute) */
  readOnly: boolean;
  /** ISO timestamp when this preview was generated (optional) */
  generatedAt?: string;
}

// ── Helper functions (pure, no side effects) ────────────────────────────────

/**
 * createEmptyRuntimePreviewPayload — creates an empty payload with default values.
 *
 * Useful as a starting point before populating with real preview data.
 *
 * Pure function — operates only on provided data.
 */
export function createEmptyRuntimePreviewPayload(
  title?: string,
  pattern?: string,
): RuntimePreviewPayload {
  return {
    title: title ?? "Runtime 预览",
    pattern: pattern ?? "interactive",
    status: "preview",
    riskLevel: "unknown",
    sections: [],
    requiresConfirmation: false,
    readOnly: false,
  };
}

/**
 * createMockRuntimePreviewPayload — creates a generic mock payload for
 * development/testing/demo purposes.
 *
 * This is NOT real preview data. It is a placeholder for UI development.
 *
 * Pure function — operates only on provided data.
 */
export function createMockRuntimePreviewPayload(
  overrides?: Partial<RuntimePreviewPayload>,
): RuntimePreviewPayload {
  const base: RuntimePreviewPayload = {
    title: "结果预览",
    pattern: "file_pipeline",
    status: "preview",
    riskLevel: "safe",
    sections: [
      {
        id: "section-input",
        title: "输入预览",
        summary: "已选择的输入内容",
        items: [
          {
            id: "item-folder",
            label: "目标文件夹",
            value: "/example/documents/",
            type: "path",
          },
          {
            id: "item-files",
            label: "检测文件",
            value: "8 个 .txt 文件",
            type: "file",
          },
        ],
      },
      {
        id: "section-output",
        title: "输出预览",
        summary: "预计产生的输出",
        items: [
          {
            id: "item-output",
            label: "输出文件",
            value: "merged_output.txt",
            type: "file",
          },
          {
            id: "item-method",
            label: "执行方式",
            value: "Python Script",
            type: "text",
          },
        ],
      },
    ],
    estimatedOutputs: ["merged_output.txt"],
    requiresConfirmation: true,
    readOnly: false,
  };

  return { ...base, ...overrides };
}

/**
 * hasSensitiveRuntimePreviewRisk — checks whether the payload has a
 * risk level that requires special attention.
 *
 * Returns true for "sensitive" or "review" risk levels.
 *
 * Pure function — operates only on provided data.
 *
 * @param payload - The preview payload to check
 * @returns true if risk level is sensitive or review
 */
export function hasSensitiveRuntimePreviewRisk(
  payload: RuntimePreviewPayload,
): boolean {
  return payload.riskLevel === "sensitive" || payload.riskLevel === "review";
}

/**
 * getRuntimePreviewStatusLabel — returns a human-readable label for
 * a preview status value.
 *
 * Pure function — operates only on provided data.
 *
 * @param status - The preview status
 * @returns A human-readable status label string
 */
export function getRuntimePreviewStatusLabel(
  status: RuntimePreviewStatus,
): string {
  switch (status) {
    case "preview":
      return "预览内容";
    case "pending_confirmation":
      return "待确认";
    case "ready":
      return "就绪";
    case "blocked":
      return "已阻塞";
  }
}

/**
 * getRuntimePreviewRiskLabel — returns a human-readable label for
 * a risk level value.
 *
 * Pure function — operates only on provided data.
 *
 * @param riskLevel - The risk level
 * @returns A human-readable risk label string
 */
export function getRuntimePreviewRiskLabel(
  riskLevel: RuntimePreviewRiskLevel,
): string {
  switch (riskLevel) {
    case "safe":
      return "安全";
    case "review":
      return "需审查";
    case "sensitive":
      return "敏感";
    case "unknown":
      return "未知";
  }
}

/**
 * hasBlockingPreviewStatus — checks whether the payload has a
 * blocked status that prevents proceeding.
 *
 * Pure function — operates only on provided data.
 *
 * @param payload - The preview payload to check
 * @returns true if status is "blocked"
 */
export function hasBlockingPreviewStatus(
  payload: RuntimePreviewPayload,
): boolean {
  return payload.status === "blocked";
}

/**
 * getEstimatedOutputsSummary — produces a concise summary string
 * of estimated outputs.
 *
 * Pure function — operates only on provided data.
 *
 * @param estimatedOutputs - Array of estimated output descriptions
 * @returns A comma-separated summary string
 */
export function getEstimatedOutputsSummary(
  estimatedOutputs?: string[],
): string {
  if (!estimatedOutputs || estimatedOutputs.length === 0) {
    return "暂无输出预览";
  }
  return estimatedOutputs.join("，");
}