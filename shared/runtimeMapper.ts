/**
 * Runtime Mapper v0
 *
 * Deterministic protocol compiler layer.
 * Compiles a normalized SafeTaskSpec into a frozen RuntimePlan.
 *
 * This is a pure shared module with no dependencies on:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 * - AI modules
 *
 * Core requirement:
 * Runtime Mapper is a deterministic protocol compiler.
 * It is NOT:
 * - a validator replacement
 * - a runtime executor
 * - an AI layer
 * - a smart planner
 *
 * Responsibilities:
 * - Compile normalized SafeTaskSpec into RuntimePlan
 * - Derive runtime checkpoints
 * - Enforce executable-plan invariants
 * - Reject ambiguous plans
 * - Deep freeze runtime intent
 *
 * Determinism guarantees:
 * - No timestamps, randomness, or environment state is embedded
 * - planId and normalizedSpecHash are derived from spec content + mapper version
 * - Identical input → identical output (byte-for-byte reproducible)
 */

import {
  type SafeTaskSpec,
  type SafeTaskOutputMode,
} from "./safeTaskSpec";
import {
  type RuntimePlan,
  type RuntimePlanError,
  type RuntimePlanResult,
  deepFreeze,
} from "./runtimePlan";
import {
  RUNTIME_MAPPER_VERSION,
  hashSpecContent,
  deriveCheckpointsFromRiskType,
  deriveRepairPolicy,
  DEFAULT_PERMISSION_BOUNDARY,
} from "./runtimeMapperDefaults";

// ── Error Helpers ─────────────────────────────────────────────────────────

function rejection(code: string, message: string): RuntimePlanResult {
  return {
    ok: false,
    errors: [{ code, message }],
  };
}

// ── Invariant Checks ──────────────────────────────────────────────────────

/**
 * Check that the SafeTaskSpec is ready for compilation into a RuntimePlan.
 *
 * Returns null if the spec is acceptable, or a rejection result if not.
 */
function checkCompilePreconditions(spec: SafeTaskSpec): RuntimePlanError[] | null {
  const errors: RuntimePlanError[] = [];

  // 1. Reject if missingInfo has items
  if (spec.missingInfo && spec.missingInfo.length > 0) {
    for (const item of spec.missingInfo) {
      errors.push({
        code: "MISSING_INFO",
        message: `Cannot compile plan: missing information required: ${item}`,
      });
    }
  }

  // 2. Reject unknown risk type
  if (spec.riskType === "unknown") {
    errors.push({
      code: "UNKNOWN_RISK",
      message: "Cannot compile plan: riskType is unknown — task risk cannot be assessed",
    });
  }

  // 3. Reject unknown category
  if (spec.category === "unknown") {
    errors.push({
      code: "UNKNOWN_CATEGORY",
      message: "Cannot compile plan: category is unknown — task category has not been specified",
    });
  }

  // 4. Check overwrite policy consistency
  //    overwrite_modify risk must have allowOverwrite=true and requiresConfirmation=true
  if (spec.riskType === "overwrite_modify") {
    if (!spec.outputPolicy.allowOverwrite) {
      errors.push({
        code: "INVALID_OVERWRITE",
        message: "Cannot compile plan: overwrite_modify risk requires allowOverwrite to be true",
      });
    }
    if (!spec.requiresConfirmation) {
      errors.push({
        code: "INVALID_OVERWRITE",
        message: "Cannot compile plan: overwrite_modify risk requires requiresConfirmation to be true",
      });
    }
  }

  // 5. Output mode requiring targetPath when missing
  //    new_file, new_folder, modify_existing, rename_or_move all require targetPath
  const modesRequiringTargetPath: SafeTaskOutputMode[] = [
    "new_file",
    "new_folder",
    "modify_existing",
    "rename_or_move",
  ];
  if (
    spec.outputPolicy.mode !== "none" &&
    modesRequiringTargetPath.includes(spec.outputPolicy.mode) &&
    (!spec.outputPolicy.targetPath || spec.outputPolicy.targetPath.trim().length === 0)
  ) {
    errors.push({
      code: "MISSING_TARGET_PATH",
      message: `Cannot compile plan: output mode "${spec.outputPolicy.mode}" requires a non-empty targetPath`,
    });
  }

  // 6. Unsafe runtime combinations
  //    delete risk with preview_only execution mode is unsafe
  if (spec.riskType === "delete" && spec.executionMode === "preview_only") {
    errors.push({
      code: "UNSAFE_COMBINATION",
      message: "Cannot compile plan: delete risk with preview_only execution mode is unsafe",
    });
  }

  //    dependency_install with preview_only is unsafe
  if (spec.riskType === "dependency_install" && spec.executionMode === "preview_only") {
    errors.push({
      code: "UNSAFE_COMBINATION",
      message: "Cannot compile plan: dependency_install risk with preview_only execution mode is unsafe",
    });
  }

  //    overwrite_modify with none output mode is contradictory
  if (spec.riskType === "overwrite_modify" && spec.outputPolicy.mode === "none") {
    errors.push({
      code: "UNSAFE_COMBINATION",
      message: "Cannot compile plan: overwrite_modify risk with none output mode is contradictory",
    });
  }

  return errors.length > 0 ? errors : null;
}

// ── Deterministic Plan Identity ───────────────────────────────────────────

/**
 * Build the content hash input from a SafeTaskSpec.
 *
 * Only includes fields that are part of the normalized spec —
 * no timestamps, randomness, or environment state.
 */
function buildSpecContentDigest(spec: SafeTaskSpec): Record<string, unknown> {
  return {
    id: spec.id,
    userGoal: spec.userGoal,
    category: spec.category,
    riskType: spec.riskType,
    inputScope: {
      files: [...spec.inputScope.files].sort(),
      folders: [...spec.inputScope.folders].sort(),
      text: spec.inputScope.text ?? null,
    },
    outputPolicy: {
      mode: spec.outputPolicy.mode,
      targetPath: spec.outputPolicy.targetPath ?? null,
      allowOverwrite: spec.outputPolicy.allowOverwrite,
    },
    allowedActions: [...spec.allowedActions].sort(),
    forbiddenActions: [...spec.forbiddenActions].sort(),
    executionMode: spec.executionMode,
    requiresPreview: spec.requiresPreview,
    requiresConfirmation: spec.requiresConfirmation,
    auditRequired: spec.auditRequired,
    missingInfo: [...spec.missingInfo].sort(),
  };
}

/**
 * Derive a deterministic planId from spec content + mapper version.
 *
 * planId = hash(content) + "@" + version
 * This ensures identical input + version → identical planId.
 */
function derivePlanId(contentDigest: Record<string, unknown>): string {
  const digest = hashSpecContent(contentDigest);
  return `${digest}@${RUNTIME_MAPPER_VERSION}`;
}

/**
 * Derive a deterministic normalizedSpecHash from spec content.
 */
function deriveNormalizedSpecHash(contentDigest: Record<string, unknown>): string {
  return hashSpecContent(contentDigest);
}

// ── Main Mapper ───────────────────────────────────────────────────────────

/**
 * Compile a normalized SafeTaskSpec into a frozen RuntimePlan.
 *
 * @param spec - A normalized SafeTaskSpec (output of SafeTaskSpecNormalizer)
 * @returns RuntimePlanResult: either a deeply frozen RuntimePlan or compilation errors
 */
export function mapSafeTaskSpecToRuntimePlan(
  spec: SafeTaskSpec
): RuntimePlanResult {
  // ── Step 1: Check compile preconditions ───────────────────────────────
  const preconditionErrors = checkCompilePreconditions(spec);
  if (preconditionErrors) {
    return { ok: false, errors: preconditionErrors };
  }

  // ── Step 2: Compute deterministic identity ──────────────────────────
  const contentDigest = buildSpecContentDigest(spec);
  const planId = derivePlanId(contentDigest);
  const normalizedSpecHash = deriveNormalizedSpecHash(contentDigest);

  // ── Step 3: Derive runtime checkpoints ───────────────────────────────
  const checkpoints = deriveCheckpointsFromRiskType(spec.riskType);

  // ── Step 4: Build permission boundary ────────────────────────────────
  const permissions = {
    ...DEFAULT_PERMISSION_BOUNDARY,
    allowOverwrite: spec.outputPolicy.allowOverwrite,
    allowedActions: [...spec.allowedActions],
    forbiddenActions: [...spec.forbiddenActions],
    requiresConfirmation: spec.requiresConfirmation,
    requiresPreview: spec.requiresPreview,
  };

  // ── Step 5: Derive repair policy (v0: always abort) ────────────────
  const repairPolicy = deriveRepairPolicy();

  // ── Step 6: Assemble and deep freeze RuntimePlan ────────────────────
  const plan: RuntimePlan = {
    // Deterministic identity
    planId,
    normalizedSpecHash,

    // Source identity
    specId: spec.id,
    userGoal: spec.userGoal,

    // Compile-time classification
    category: spec.category,
    riskType: spec.riskType,

    // Input scope (promoted for standalone execution)
    inputFiles: [...spec.inputScope.files],
    inputFolders: [...spec.inputScope.folders],
    inputText: spec.inputScope.text,

    // Execution mode & output
    executionMode: spec.executionMode,
    outputMode: spec.outputPolicy.mode,
    targetPath: spec.outputPolicy.targetPath,

    // Runtime constraints
    checkpoints: checkpoints.map((cp) => ({ ...cp })),
    permissions,
    repairPolicy,
    auditRequired: spec.auditRequired,

    // Version
    mapperVersion: RUNTIME_MAPPER_VERSION,
  };

  return { ok: true, plan: deepFreeze(plan) };
}