/**
 * SafeTaskSpec Core Schema v0
 *
 * Pure shared types, constants, and helper functions for defining
 * single-task safety specifications in Woden Runtime.
 *
 * This module is dependency-light and does not import:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 * - AI modules
 *
 * Usage:
 *   const spec = createSafeTaskSpec({ id: "task-1", userGoal: "Read file X" });
 *   const { valid, issues } = validateSafeTaskSpec(spec);
 */

// ── Types ──────────────────────────────────────────────────────────────────

export type SafeTaskCategory =
  | "file"
  | "document"
  | "spreadsheet"
  | "script"
  | "business"
  | "unknown";

export type SafeTaskRiskType =
  | "read_only"
  | "new_output"
  | "rename_move"
  | "overwrite_modify"
  | "delete"
  | "dependency_install"
  | "unknown";

export type SafeTaskExecutionMode =
  | "preview_only"
  | "dry_run_first"
  | "confirm_before_execute";

export type SafeTaskOutputMode =
  | "none"
  | "new_file"
  | "new_folder"
  | "modify_existing"
  | "rename_or_move";

// ── Interfaces ─────────────────────────────────────────────────────────────

export interface SafeTaskSpec {
  id: string;
  userGoal: string;
  category: SafeTaskCategory;
  riskType: SafeTaskRiskType;
  inputScope: {
    files: string[];
    folders: string[];
    text?: string;
  };
  outputPolicy: {
    mode: SafeTaskOutputMode;
    targetPath?: string;
    allowOverwrite: boolean;
  };
  allowedActions: string[];
  forbiddenActions: string[];
  executionMode: SafeTaskExecutionMode;
  requiresPreview: boolean;
  requiresConfirmation: boolean;
  auditRequired: boolean;
  missingInfo: string[];
}

// ── Constants ───────────────────────────────────────────────────────────────

export const DEFAULT_FORBIDDEN_ACTIONS: readonly string[] = [
  "delete",
  "overwrite_without_confirmation",
  "network_access",
  "permission_bypass",
  "hidden_background_execution",
] as const;

// ── Creation Helpers ────────────────────────────────────────────────────────

export interface CreateSafeTaskSpecParams {
  id: string;
  userGoal: string;
  category?: SafeTaskCategory;
  riskType?: SafeTaskRiskType;
  files?: string[];
  folders?: string[];
  text?: string;
  outputMode?: SafeTaskOutputMode;
  targetPath?: string;
  allowedActions?: string[];
  forbiddenActions?: string[];
  missingInfo?: string[];
}

/**
 * Derive execution mode from risk type.
 *
 * Rules:
 * - read_only            → "dry_run_first"
 * - new_output           → "dry_run_first"
 * - rename_move          → "preview_only"
 * - overwrite_modify     → "confirm_before_execute"
 * - delete               → "confirm_before_execute"
 * - dependency_install   → "confirm_before_execute"
 * - unknown              → "preview_only"
 */
function deriveExecutionMode(riskType: SafeTaskRiskType): SafeTaskExecutionMode {
  switch (riskType) {
    case "read_only":
    case "new_output":
      return "dry_run_first";
    case "rename_move":
    case "unknown":
      return "preview_only";
    case "overwrite_modify":
    case "delete":
    case "dependency_install":
      return "confirm_before_execute";
  }
}

/**
 * Determine whether a preview is required based on risk type.
 *
 * Rules:
 * - read_only and unknown → false
 * - all others            → true
 */
function requiresPreview(riskType: SafeTaskRiskType): boolean {
  switch (riskType) {
    case "read_only":
    case "unknown":
      return false;
    case "new_output":
    case "rename_move":
    case "overwrite_modify":
    case "delete":
    case "dependency_install":
      return true;
  }
}

/**
 * Determine whether confirmation is required based on risk type.
 *
 * Rules:
 * - read_only → false
 * - all others → true
 */
function requiresConfirmation(riskType: SafeTaskRiskType): boolean {
  return riskType !== "read_only";
}

/**
 * Create a SafeTaskSpec with sensible defaults.
 *
 * This function:
 * - Applies DEFAULT_FORBIDDEN_ACTIONS merged with any user-supplied forbidden actions
 * - Deduplicates forbidden actions
 * - Copies input arrays to prevent caller mutation
 * - Derives executionMode, requiresPreview, requiresConfirmation, auditRequired
 *
 * @param params - Partial spec inputs; defaults are applied for missing fields
 * @returns A fully populated SafeTaskSpec
 */
export function createSafeTaskSpec(params: CreateSafeTaskSpecParams): SafeTaskSpec {
  const category = params.category ?? "unknown";
  const riskType = params.riskType ?? "unknown";

  // Merge and deduplicate forbidden actions
  const extraForbidden = params.forbiddenActions ?? [];
  const forbiddenSet = new Set<string>([...DEFAULT_FORBIDDEN_ACTIONS, ...extraForbidden]);
  const forbiddenActions = Array.from(forbiddenSet);

  return {
    id: params.id,
    userGoal: params.userGoal,
    category,
    riskType,
    inputScope: {
      files: [...(params.files ?? [])],
      folders: [...(params.folders ?? [])],
      text: params.text,
    },
    outputPolicy: {
      mode: params.outputMode ?? "none",
      targetPath: params.targetPath,
      allowOverwrite: false,
    },
    allowedActions: [...(params.allowedActions ?? [])],
    forbiddenActions,
    executionMode: deriveExecutionMode(riskType),
    requiresPreview: requiresPreview(riskType),
    requiresConfirmation: requiresConfirmation(riskType),
    auditRequired: true,
    missingInfo: [...(params.missingInfo ?? [])],
  };
}

// ── Validation ──────────────────────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean;
  issues: string[];
}

/**
 * Validate a SafeTaskSpec and return a list of issues.
 *
 * Rules:
 * - id must not be empty
 * - userGoal must not be empty
 * - If riskType is "unknown", an issue is added
 * - If category is "unknown", an issue is added
 * - If missingInfo has items, each item is reported as an issue
 * - overwrite_modify requires allowOverwrite true and requiresConfirmation true
 * - delete always requiresConfirmation true
 * - inputScope files/folders can be empty in v0 (no validation failure for that)
 *
 * @param spec - The SafeTaskSpec to validate
 * @returns An object with a `valid` flag and an `issues` array
 */
export function validateSafeTaskSpec(spec: SafeTaskSpec): ValidationResult {
  const issues: string[] = [];

  // ── Required fields ─────────────────────────────────────────────────
  if (!spec.id || spec.id.trim().length === 0) {
    issues.push("id must not be empty");
  }

  if (!spec.userGoal || spec.userGoal.trim().length === 0) {
    issues.push("userGoal must not be empty");
  }

  // ── Unknown fields warnings ─────────────────────────────────────────
  if (spec.riskType === "unknown") {
    issues.push("riskType is unknown — task risk cannot be assessed");
  }

  if (spec.category === "unknown") {
    issues.push("category is unknown — task category has not been specified");
  }

  // ── Missing info ────────────────────────────────────────────────────
  if (spec.missingInfo && spec.missingInfo.length > 0) {
    for (const item of spec.missingInfo) {
      issues.push(`missing information: ${item}`);
    }
  }

  // ── overwrite_modify specific rules ────────────────────────────────
  if (spec.riskType === "overwrite_modify") {
    if (!spec.outputPolicy.allowOverwrite) {
      issues.push(
        "overwrite_modify risk requires allowOverwrite to be true"
      );
    }
    if (!spec.requiresConfirmation) {
      issues.push(
        "overwrite_modify risk requires requiresConfirmation to be true"
      );
    }
  }

  // ── delete specific rules ──────────────────────────────────────────
  if (spec.riskType === "delete" && !spec.requiresConfirmation) {
    issues.push("delete risk requires requiresConfirmation to be true");
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}