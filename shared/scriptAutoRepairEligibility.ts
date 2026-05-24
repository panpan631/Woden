/**
 * Script Auto-Repair Eligibility v0
 *
 * Deterministic eligibility layer that decides whether a classified script error
 * is allowed to enter the future auto-repair pipeline.
 *
 * This is a pure, dependency-light helper module. It does not import:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 *
 * Usage:
 *   const { eligible, reason } = getAutoRepairEligibility(classification);
 *   if (eligible) { /* allow into repair pipeline *\/ }
 *
 * Constraints (enforced):
 *   - Does NOT implement auto-repair
 *   - Does NOT call AI
 *   - Does NOT modify scripts
 *   - Does NOT retry execution
 *   - Does NOT modify execution lifecycle
 *   - Does NOT modify IPC / preload / database / provider / vault / Skill contracts
 */

import type { ScriptErrorClassification } from "./scriptErrorClassifier";

// ── Public API ─────────────────────────────────────────────────────────────────

/**
 * Quick boolean check: is this error eligible for auto-repair?
 *
 * Eligible error types:
 *   - syntax_error      → can be fixed by editing script source
 *   - module_not_found  → can install missing Python module
 *   - import_error      → can fix import path or install module
 *   - path_error        → can correct file/workspace path
 *
 * Not eligible:
 *   - file_not_found    → user must ensure file exists
 *   - permission_error  → requires OS-level permission changes
 *   - unknown_error     → not safe to auto-repair
 *
 * Note: runtime_error, timeout_error, memory_error, and network_error are
 * not yet classified by the current ScriptErrorType union and are not handled.
 * If new types are added in the future, this function must be updated.
 *
 * @param classification - Structured error classification from classifyScriptError()
 * @returns true if the error is eligible for auto-repair
 */
export function isAutoRepairEligible(classification: ScriptErrorClassification): boolean {
  return getAutoRepairEligibility(classification).eligible;
}

/**
 * Full eligibility check with a human-readable reason string.
 *
 * The reason explains why the error is or is not eligible for auto-repair,
 * useful for logging, UI display, or audit trails.
 *
 * @param classification - Structured error classification from classifyScriptError()
 * @returns An object with:
 *   - eligible: boolean — whether the error can enter the auto-repair pipeline
 *   - reason: string   — deterministic explanation of the decision
 */
export function getAutoRepairEligibility(
  classification: ScriptErrorClassification,
): { eligible: boolean; reason: string } {
  switch (classification.type) {
    // ── Eligible types ────────────────────────────────────────────────
    case "syntax_error":
      return {
        eligible: true,
        reason: "Syntax errors can be repaired by editing generated script text.",
      };

    case "module_not_found":
      return {
        eligible: true,
        reason: "Missing modules can be repaired by installing the required Python package.",
      };

    case "import_error":
      return {
        eligible: true,
        reason: "Import errors can be repaired by installing the required module or fixing the import statement.",
      };

    case "path_error":
      return {
        eligible: true,
        reason: "Path errors can be repaired by correcting the file or workspace path.",
      };

    // ── Not eligible types ────────────────────────────────────────────
    case "file_not_found":
      return {
        eligible: false,
        reason: "File not found errors require the user to ensure the target file exists; auto-repair cannot guarantee a correct file path.",
      };

    case "permission_error":
      return {
        eligible: false,
        reason: "Permission errors require user/system permission changes and must not be auto-repaired.",
      };

    case "unknown_error":
      return {
        eligible: false,
        reason: "Unknown errors are not safe to auto-repair.",
      };

    // ── Exhaustive guard (should never happen unless ScriptErrorType grows) ──
    default: {
      // Exhaustiveness check: if ScriptErrorType gains a new variant and this
      // switch is not updated, TypeScript will flag the `never` assignment.
      const _exhaustive: never = classification.type;
      return {
        eligible: false,
        reason: `Unrecognized error type "${_exhaustive}" is not safe to auto-repair.`,
      };
    }
  }
}