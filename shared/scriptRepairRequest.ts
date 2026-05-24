/**
 * Script Repair Request v0
 *
 * Defines the deterministic repair request shape for the future auto-debug loop.
 *
 * This is a pure, dependency-light helper module. It does not import:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 *
 * Usage:
 *   const request = createScriptRepairRequest({ originalScript, language, errorClassification });
 *   if (request) { /* forward to future repair pipeline *\/ }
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
import { getAutoRepairEligibility } from "./scriptAutoRepairEligibility";

// ── Types ──────────────────────────────────────────────────────────────────

/**
 * Scope of the repair operation.
 *
 * Maps 1-to-1 from the classified error type to a deterministic repair scope.
 * Future repair pipelines use this to decide which repair strategies to apply.
 */
export type ScriptRepairScope =
  | "syntax_only"
  | "dependency_only"
  | "import_only"
  | "path_only";

/**
 * Complete repair request for a failed script execution.
 *
 * All fields are deterministic and derived from pure classification/eligibility logic.
 * No AI calls, no retry logic, no script mutation — this is purely a spec.
 */
export interface ScriptRepairRequest {
  /** The original script source text, exactly as it was before execution */
  originalScript: string;

  /** The runtime language of the script */
  language: "python" | "powershell" | "bat";

  /** The classified error information from scriptErrorClassifier */
  errorClassification: ScriptErrorClassification;

  /** The repair scope derived from the error type */
  repairScope: ScriptRepairScope;

  /** Immutable list of forbidden changes the repair pipeline must never break */
  forbiddenChanges: string[];

  /** Maximum number of repair attempts (always 2 by spec) */
  maxAttempts: 2;
}

// ── Scope Mapping ──────────────────────────────────────────────────────────

/**
 * Map a classified error type to the corresponding repair scope.
 *
 * Only error types eligible for auto-repair are mapped. All other types
 * return undefined (which will cause createScriptRepairRequest to return null).
 */
function mapErrorTypeToRepairScope(
  errorType: ScriptErrorClassification["type"],
): ScriptRepairScope | undefined {
  switch (errorType) {
    case "syntax_error":
      return "syntax_only";
    case "module_not_found":
      return "dependency_only";
    case "import_error":
      return "import_only";
    case "path_error":
      return "path_only";
    // These error types are NOT eligible for auto-repair → no scope
    case "file_not_found":
    case "permission_error":
    case "unknown_error":
      return undefined;
  }
}

// ── Forbidden Changes Factory ──────────────────────────────────────────────

/**
 * Build the immutable forbiddenChanges array.
 *
 * These rules must never be violated by any future repair pipeline.
 * Defined once here rather than inline to make the list auditable.
 */
function buildForbiddenChanges(): string[] {
  return [
    "Do not add delete operations.",
    "Do not add overwrite operations.",
    "Do not change the user's original intent.",
    "Do not add network access.",
    "Do not bypass permission checks.",
    "Do not execute the script.",
  ];
}

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * Create a ScriptRepairRequest for a classified script error.
 *
 * Steps:
 * 1. Check eligibility via getAutoRepairEligibility()
 * 2. If not eligible, return null
 * 3. Map error type to repair scope
 * 4. Apply static forbiddenChanges and maxAttempts
 * 5. Return the fully populated request
 *
 * @param params - Input parameters (originalScript, language, errorClassification)
 * @returns A ScriptRepairRequest if eligible, or null if not
 */
export function createScriptRepairRequest(params: {
  originalScript: string;
  language: "python" | "powershell" | "bat";
  errorClassification: ScriptErrorClassification;
}): ScriptRepairRequest | null {
  // Step 1: Check eligibility
  const { eligible } = getAutoRepairEligibility(params.errorClassification);
  if (!eligible) {
    return null;
  }

  // Step 2: Map error type to repair scope
  const scope = mapErrorTypeToRepairScope(params.errorClassification.type);
  if (!scope) {
    // Defensive: if somehow eligible but unmapped, treat as ineligible
    return null;
  }

  // Step 3: Build the request with static constraints
  const request: ScriptRepairRequest = {
    originalScript: params.originalScript,
    language: params.language,
    errorClassification: params.errorClassification,
    repairScope: scope,
    forbiddenChanges: buildForbiddenChanges(),
    maxAttempts: 2,
  };

  return request;
}