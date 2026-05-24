/**
 * SkillDraft Runtime Preparation v0
 *
 * Pure shared validation and normalization layer for preparing
 * SkillDraft-derived SafeTaskSpec objects for Runtime consumption.
 *
 * This is a deterministic protocol layer — NOT an execution layer.
 *
 * Responsibilities:
 * - Pre-mapping validation: ensure draft is runtime-safe before mapping
 * - Post-mapping validation: ensure SafeTaskSpec is boundary-clean
 * - Non-executable assertion: ensure draft never carries execution payloads
 * - Runtime consumption invariants: approvalState, requiresConfirmation,
 *   requiresPreview, forbiddenActions, authority boundary consistency
 * - Normalization helpers: stable, deterministic, no environment state
 *
 * Ownership: shared/ only
 * Not allowed in: renderer/, main/, scripts/, database/
 *
 * Determinism guarantees:
 * - No timestamps, randomness, or environment state
 * - Identical input → identical output
 * - No input mutation
 */

import type { SkillDraft } from "./skillDraft";
import type { SafeTaskSpec } from "./safeTaskSpec";

// ── Validation Result Types ──────────────────────────────────────────────────

export interface RuntimePreparationResult {
  valid: boolean;
  issues: string[];
  /** If valid, the context is ready for the next step. */
  ready: boolean;
}

export interface NonExecutableAssertionResult {
  /** True if the draft is confirmed non-executable. */
  isNonExecutable: boolean;
  /** List of any fields that suggest executable payload. */
  executableIndicators: string[];
}

// ── Pre-Mapping Validation ───────────────────────────────────────────────────

/**
 * Validate a SkillDraft before it enters the mapping layer.
 *
 * Checks:
 * - id, userGoal are non-empty
 * - riskType is known (not "unknown")
 * - reviewStatus is not "rejected"
 * - approvalState is "approved" (ready for runtime consumption)
 * - isReadOnly is consistent with riskType
 * - authorityBoundary is valid
 *
 * NOTE: approvalState "approved" means the draft has been reviewed.
 * It does NOT grant execution authority — only the RuntimePlan does.
 *
 * @param draft - The SkillDraft to validate
 * @returns A RuntimePreparationResult with validation status
 */
export function validateDraftForRuntimeMapping(
  draft: SkillDraft
): RuntimePreparationResult {
  const issues: string[] = [];

  // ── Structural checks ────────────────────────────────────────────────
  if (!draft.id || draft.id.trim().length === 0) {
    issues.push("draft id must not be empty");
  }

  if (
    !draft.sourceIntentUserGoal ||
    draft.sourceIntentUserGoal.trim().length === 0
  ) {
    issues.push("draft sourceIntentUserGoal must not be empty");
  }

  // ── Risk check ───────────────────────────────────────────────────────
  if (draft.riskType === "unknown") {
    issues.push(
      "draft riskType is unknown — cannot proceed to runtime mapping"
    );
  }

  // ── Review status check ──────────────────────────────────────────────
  if (draft.reviewStatus === "rejected") {
    issues.push(
      "draft reviewStatus is 'rejected' — cannot proceed to runtime mapping"
    );
  }

  // ── Approval state check ─────────────────────────────────────────────
  // approvalState does NOT imply execution permission.
  // It only indicates the draft has been reviewed and is ready for the
  // next stage (SafeTaskSpec → RuntimePlan via the runtime mapper).
  if (draft.approvalState !== "approved") {
    if (draft.approvalState === "rejected") {
      issues.push(
        "draft approvalState is 'rejected' — cannot proceed to runtime mapping"
      );
    } else if (draft.approvalState === "changes_requested") {
      issues.push(
        "draft approvalState is 'changes_requested' — needs clarification before runtime mapping"
      );
    } else {
      issues.push(
        "draft approvalState is 'pending_review' — must be 'approved' before runtime mapping"
      );
    }
  }

  // ── requiresUserConfirmation consistency ─────────────────────────────
  // read_only tasks should not require user confirmation
  if (draft.riskType === "read_only" && draft.requiresUserConfirmation) {
    issues.push(
      "read_only draft should not require user confirmation"
    );
  }

  // ── authorityBoundary must be valid ──────────────────────────────────
  const validBoundaries: readonly string[] = [
    "local_read_only",
    "local_modify",
    "external_network",
    "dependency_install",
    "shell_system_access",
  ] as const;

  if (!validBoundaries.includes(draft.authorityBoundary)) {
    issues.push(
      `draft authorityBoundary '${draft.authorityBoundary}' is not a valid boundary`
    );
  }

  // ── Consistency: dependency_install boundary matches riskType ─────────
  if (
    draft.authorityBoundary === "dependency_install" &&
    draft.riskType !== "dependency_install"
  ) {
    issues.push(
      "draft authorityBoundary is 'dependency_install' but riskType is not"
    );
  }

  // ── Consistency: network boundary matches riskType ───────────────────
  if (
    draft.authorityBoundary === "external_network" &&
    draft.riskType !== "network_lookup"
  ) {
    issues.push(
      "draft authorityBoundary is 'external_network' but riskType is not 'network_lookup'"
    );
  }

  // ── Consistency: local_read_only boundary matches isReadOnly ─────────
  if (draft.authorityBoundary === "local_read_only" && !draft.isReadOnly) {
    issues.push(
      "draft authorityBoundary is 'local_read_only' but isReadOnly is false"
    );
  }

  return {
    valid: issues.length === 0,
    issues,
    ready: issues.length === 0,
  };
}

// ── Post-Mapping Boundary Validation ─────────────────────────────────────────

/**
 * Validate a SafeTaskSpec derived from a SkillDraft.
 *
 * Ensures the spec:
 * - Does NOT contain RuntimePlan fields (planId, normalizedSpecHash, etc.)
 * - Does NOT imply execution authority beyond its boundary
 * - Has consistent permission flags
 * - Has valid authority boundary mapping
 *
 * @param spec - The SafeTaskSpec to validate
 * @returns A RuntimePreparationResult with validation status
 */
export function validateSafeTaskSpecBoundary(
  spec: SafeTaskSpec
): RuntimePreparationResult {
  const issues: string[] = [];

  // ── Structural checks ────────────────────────────────────────────────
  if (!spec.id || spec.id.trim().length === 0) {
    issues.push("spec id must not be empty");
  }

  if (!spec.userGoal || spec.userGoal.trim().length === 0) {
    issues.push("spec userGoal must not be empty");
  }

  // ── RuntimePlan field absence check ─────────────────────────────────
  // SafeTaskSpec should NOT contain RuntimePlan-only fields:
  // planId, normalizedSpecHash, checkpoints, permissions, repairPolicy,
  // mapperVersion, inputFiles (SafeTaskSpec uses inputScope)

  // We cannot check for missing fields on an object type, but we CAN
  // verify that the spec doesn't have a suspicious structure.
  // The TypeScript type system provides the structural guarantee.
  // This function adds runtime double-checking as defense-in-depth.

  // RuntimePlan injects execution authority. SafeTaskSpec must not.
  // Verify no execution-related field leaks:
  const specKeys = Object.keys(spec) as Array<keyof SafeTaskSpec>;

  // These are NOT valid SafeTaskSpec keys — they are RuntimePlan keys.
  // NOTE: executionMode IS a valid SafeTaskSpec field and is deliberately excluded.
  const runtimeOnlyKeys = [
    "planId",
    "normalizedSpecHash",
    "checkpoints",
    "permissions",
    "repairPolicy",
    "mapperVersion",
    "inputFiles",
    "inputFolders",
    "inputText",
    "outputMode",
    "targetPath",
  ];

  for (const key of runtimeOnlyKeys) {
    if (key in spec) {
      issues.push(
        `spec contains RuntimePlan-only field '${key}' — execution authority leak`
      );
    }
  }

  // ── Consistency: riskType must match output policy ───────────────────
  if (spec.riskType === "read_only" && spec.outputPolicy.mode !== "none") {
    issues.push(
      "read_only risk type requires outputPolicy.mode to be 'none'"
    );
  }

  // ── Consistency: requiresConfirmation for high-risk types ────────────
  if (
    (spec.riskType === "delete" ||
      spec.riskType === "dependency_install" ||
      spec.riskType === "overwrite_modify") &&
    !spec.requiresConfirmation
  ) {
    issues.push(
      `${spec.riskType} risk type requires requiresConfirmation to be true`
    );
  }

  // ── Consistency: requiresPreview for non-read-only types ─────────────
  if (
    spec.riskType !== "read_only" &&
    spec.riskType !== "unknown" &&
    !spec.requiresPreview
  ) {
    issues.push(
      `${spec.riskType} risk type requires requiresPreview to be true`
    );
  }

  // ── Forbidden actions must be consistent ────────────────────────────
  if (!spec.forbiddenActions || spec.forbiddenActions.length === 0) {
    issues.push(
      "spec must have at least one forbidden action"
    );
  }

  // ── No shell/process/script actions in allowed or forbidden actions ──
  // Uses underscore-boundary matching: each underscore-delimited segment
  // is checked independently. This prevents false positives like matching
  // "exec" inside "network_access" while catching "shell_exec".
  const executionIndicators = [
    "execute",
    "shell",
    "process",
    "script",
    "spawn",
    "fork",
    "exec",
    "system",
    "run",
    "command",
  ];

  for (const action of spec.allowedActions) {
    const segments = action.toLowerCase().split("_");
    for (const indicator of executionIndicators) {
      if (segments.includes(indicator)) {
        issues.push(
          `spec allowedAction '${action}' contains execution indicator '${indicator}'`
        );
      }
    }
  }

  for (const action of spec.forbiddenActions) {
    const segments = action.toLowerCase().split("_");
    for (const indicator of executionIndicators) {
      if (segments.includes(indicator)) {
        issues.push(
          `spec forbiddenAction '${action}' contains execution indicator '${indicator}'`
        );
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    ready: issues.length === 0,
  };
}

// ── Non-Executable Draft Assertion ───────────────────────────────────────────

/**
 * Assert that a SkillDraft does NOT contain executable payloads.
 *
 * Checks for:
 * - script, command, handler, callback fields
 * - Any field suggesting a runnable payload
 * - Any field suggesting runtime orchestration
 *
 * SkillDraft is a REVIEWABLE description of INTENT.
 * It must NOT carry anything executable.
 *
 * @param draft - The SkillDraft to assert non-executability on
 * @returns A NonExecutableAssertionResult
 */
export function assertNonExecutableDraft(
  draft: SkillDraft
): NonExecutableAssertionResult {
  const indicators: string[] = [];

  // ── Check known executable field patterns ────────────────────────────
  const draftKeys = Object.keys(draft) as Array<keyof SkillDraft>;

  const executableFieldHints = [
    "script",
    "command",
    "handler",
    "callback",
    "payload",
    "exec",
    "run",
    "execute",
    "shell",
    "process",
    "spawn",
    "binary",
    "runtimeorchestration",
    "orchestration",
    "registration",
    "registrypath",
    "officialskillid",
  ];

  for (const key of draftKeys) {
    const lower = key.toLowerCase();
    for (const hint of executableFieldHints) {
      if (lower.includes(hint)) {
        indicators.push(
          `draft field '${key}' matches executable pattern '${hint}'`
        );
      }
    }
  }

  // ── Check field values for execution hints ───────────────────────────
  const stringFields: Array<keyof SkillDraft> = [
    "sourceIntentUserGoal",
    "proposedSkillName",
    "domain",
  ];

  for (const field of stringFields) {
    const value = String(draft[field] ?? "");
    const lower = value.toLowerCase();
    for (const hint of executableFieldHints) {
      if (lower.includes(hint)) {
        indicators.push(
          `draft field '${field}' contains executable hint '${hint}': "${value.substring(0, 80)}"`
        );
      }
    }
  }

  // ── Check allowedActions for execution patterns ──────────────────────
  if (draft.allowedActions && draft.allowedActions.length > 0) {
    for (const action of draft.allowedActions) {
      const lower = action.toLowerCase();
      for (const hint of executableFieldHints) {
        if (lower.includes(hint)) {
          indicators.push(
            `draft allowedAction '${action}' contains executable hint '${hint}'`
          );
        }
      }
    }
  }

  // ── Check forbiddenActions for execution patterns ────────────────────
  if (draft.forbiddenActions && draft.forbiddenActions.length > 0) {
    for (const action of draft.forbiddenActions) {
      const lower = action.toLowerCase();
      for (const hint of executableFieldHints) {
        if (lower.includes(hint)) {
          indicators.push(
            `draft forbiddenAction '${action}' contains executable hint '${hint}'`
          );
        }
      }
    }
  }

  // ── Ensure no official registration fields ───────────────────────────
  // SkillDraft must not contain fields that suggest it's an official skill.
  // These are deferred to a future registration phase.

  return {
    isNonExecutable: indicators.length === 0,
    executableIndicators: indicators,
  };
}

// ── Runtime Consumption Invariants ───────────────────────────────────────────

export interface RuntimeConsumptionInvariants {
  /** All invariant checks pass. */
  consistent: boolean;
  /** Individual invariant results. */
  checks: {
    approvalStateCompatible: boolean;
    requiresConfirmationCompatible: boolean;
    requiresPreviewCompatible: boolean;
    forbiddenActionsConsistent: boolean;
    authorityBoundaryConsistent: boolean;
  };
  /** Detailed messages for any failing checks. */
  details: string[];
}

/**
 * Verify runtime consumption invariants between a SkillDraft and
 * its derived SafeTaskSpec.
 *
 * Checks:
 * - approvalState compatibility: approved draft must produce a spec
 *   that is ready for runtime consumption (auditRequired must be true)
 * - requiresConfirmation compatibility: draft requiresUserConfirmation
 *   must be <= spec requiresConfirmation (draft is stricter, spec can
 *   match or be stricter)
 * - requiresPreview compatibility: draft requiresPreview must
 *   produce spec with equivalent requiresPreview (derived from riskType)
 * - forbiddenActions consistency: no silent downgrade of forbidden
 *   actions between draft and spec
 * - authority boundary consistency: spec's riskType must match the
 *   expected boundary given the draft's authorityBoundary
 *
 * @param draft - The original SkillDraft
 * @param spec - The derived SafeTaskSpec
 * @returns RuntimeConsumptionInvariants
 */
export function verifyRuntimeConsumptionInvariants(
  draft: SkillDraft,
  spec: SafeTaskSpec
): RuntimeConsumptionInvariants {
  const details: string[] = [];

  // ── 1. Approval state compatibility ─────────────────────────────────
  // approved draft → spec must be auditRequired
  let approvalStateCompatible = true;
  if (draft.approvalState === "approved" && !spec.auditRequired) {
    approvalStateCompatible = false;
    details.push(
      "approvalState is 'approved' but spec auditRequired is false"
    );
  }
  if (!draft.approvalState) {
    approvalStateCompatible = false;
    details.push("draft approvalState is undefined");
  }

  // ── 2. requiresConfirmation compatibility ───────────────────────────
  // Draft's requiresUserConfirmation == true implies spec.requiresConfirmation == true
  // Draft's requiresUserConfirmation == false allows spec flexibility
  let requiresConfirmationCompatible = true;
  if (
    draft.requiresUserConfirmation &&
    !spec.requiresConfirmation
  ) {
    requiresConfirmationCompatible = false;
    details.push(
      "draft requiresUserConfirmation is true but spec requiresConfirmation is false"
    );
  }

  // ── 3. requiresPreview compatibility ───────────────────────────────
  let requiresPreviewCompatible = true;
  if (
    draft.requiresPreview !== undefined &&
    spec.requiresPreview !== undefined
  ) {
    // If draft requires preview, spec must also require preview
    if (draft.requiresPreview && !spec.requiresPreview) {
      requiresPreviewCompatible = false;
      details.push(
        "draft requiresPreview is true but spec requiresPreview is false"
      );
    }
  }

  // ── 4. forbiddenActions consistency ─────────────────────────────────
  // Spec must not silently allow actions that draft forbids.
  // For example: if draft forbids "network_access", spec should
  // also forbid it.
  let forbiddenActionsConsistent = true;
  const criticalForbidden = [
    "delete",
    "network_access",
    "install_dependency",
    "overwrite_without_confirmation",
    "permission_bypass",
    "hidden_background_execution",
  ];

  if (draft.forbiddenActions && draft.forbiddenActions.length > 0) {
    for (const forbidden of draft.forbiddenActions) {
      // Map draft-level forbidden to spec-level forbidden
      let specForbidden: string | null = null;
      if (forbidden === "network_access" || forbidden === "network_access_beyond_install") {
        specForbidden = "network_access";
      } else if (forbidden === "install_dependency") {
        specForbidden = "install_dependency";
      } else if (forbidden === "modify_original") {
        specForbidden = "modify_original";
      } else if (criticalForbidden.includes(forbidden)) {
        specForbidden = forbidden;
      }

      if (
        specForbidden &&
        !spec.forbiddenActions.includes(specForbidden)
      ) {
        forbiddenActionsConsistent = false;
        details.push(
          `draft forbids '${forbidden}' but spec does not include it in forbiddenActions`
        );
      }
    }
  }

  // ── 5. Authority boundary consistency ───────────────────────────────
  // The spec's riskType must be consistent with the draft's authorityBoundary.
  let authorityBoundaryConsistent = true;
  switch (draft.authorityBoundary) {
    case "local_read_only":
      if (spec.riskType !== "read_only") {
        authorityBoundaryConsistent = false;
        details.push(
          `local_read_only boundary expected read_only but got ${spec.riskType}`
        );
      }
      break;
    case "local_modify":
      // local_modify can map to new_output, overwrite_modify, delete
      if (
        spec.riskType !== "new_output" &&
        spec.riskType !== "overwrite_modify" &&
        spec.riskType !== "delete" &&
        spec.riskType !== "read_only" &&
        spec.riskType !== "unknown"
      ) {
        authorityBoundaryConsistent = false;
        details.push(
          `local_modify boundary got unexpected riskType ${spec.riskType}`
        );
      }
      break;
    case "external_network":
      if (spec.riskType !== "read_only") {
        // external_network maps to read_only with network in allowedActions
        authorityBoundaryConsistent = false;
        details.push(
          `external_network boundary expected read_only but got ${spec.riskType}`
        );
      }
      break;
    case "dependency_install":
      if (spec.riskType !== "dependency_install") {
        authorityBoundaryConsistent = false;
        details.push(
          `dependency_install boundary expected dependency_install but got ${spec.riskType}`
        );
      }
      break;
    case "shell_system_access":
      if (spec.riskType !== "dependency_install") {
        // shell_system_access maps to dependency_install as highest risk proxy
        authorityBoundaryConsistent = false;
        details.push(
          `shell_system_access boundary expected dependency_install (highest risk proxy) but got ${spec.riskType}`
        );
      }
      break;
    default:
      authorityBoundaryConsistent = false;
      details.push(
        `unknown authorityBoundary '${draft.authorityBoundary}'`
      );
  }

  const consistent =
    approvalStateCompatible &&
    requiresConfirmationCompatible &&
    requiresPreviewCompatible &&
    forbiddenActionsConsistent &&
    authorityBoundaryConsistent;

  return {
    consistent,
    checks: {
      approvalStateCompatible,
      requiresConfirmationCompatible,
      requiresPreviewCompatible,
      forbiddenActionsConsistent,
      authorityBoundaryConsistent,
    },
    details,
  };
}

// ── Normalization Helpers ────────────────────────────────────────────────────

/**
 * Normalize a skill name for use in SafeTaskSpec and RuntimePlan.
 *
 * Rules:
 * - Strip leading/trailing whitespace
 * - Collapse multiple spaces into one
 * - Capitalize first letter of each word
 * - Preserve alphanumeric, spaces, hyphens, underscores
 * - Strip any other characters
 *
 * Deterministic and immutable.
 *
 * @param name - Raw skill name
 * @returns Normalized skill name
 */
export function normalizeSkillName(name: string): string {
  const trimmed = name.trim();
  // Collapse whitespace
  const collapsed = trimmed.replace(/\s+/g, " ");
  // Strip non-alphanumeric except spaces, hyphens, underscores
  const sanitized = collapsed.replace(/[^a-zA-Z0-9 \-_]/g, "");
  // Lowercase first for deterministic title-casing
  const lowercased = sanitized.toLowerCase();
  // Convert to title case: capitalize first letter of each word
  const titleCase = lowercased.replace(
    /\b\w/g,
    (char) => char.toUpperCase()
  );
  // Trim again in case sanitization changed edges
  return titleCase.trim();
}

/**
 * Normalize input types to a stable set.
 *
 * Rules:
 * - All values are lowercased
 * - Trims whitespace
 * - Deduplicates
 * - Sorts alphabetically
 * - Removes empty strings
 *
 * Immutable: returns new array.
 *
 * @param types - Raw input types
 * @returns Normalized, deduplicated, sorted input types
 */
export function normalizeInputTypes(types: readonly string[]): readonly string[] {
  const normalized = types
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 0);

  // Deduplicate
  const deduped = [...new Set(normalized)];

  // Sort for determinism
  return [...deduped].sort();
}

/**
 * Normalize output types to a stable set.
 *
 * Rules:
 * - All values are lowercased
 * - Trims whitespace
 * - Deduplicates
 * - Sorts alphabetically
 * - Removes empty strings
 * - Maps synonyms to canonical forms
 *
 * Synonym mapping:
 * - "display" → "preview"
 * - "show" → "preview"
 * - "render" → "preview"
 * - "view" → "preview"
 * - "csv" → "csv"
 * - "json" → "json"
 * - "text" → "text"
 *
 * Immutable: returns new array.
 *
 * @param types - Raw output types
 * @returns Normalized, deduplicated, sorted output types
 */
export function normalizeOutputTypes(types: readonly string[]): readonly string[] {
  const synonymMap: Record<string, string> = {
    display: "preview",
    show: "preview",
    render: "preview",
    view: "preview",
    txt: "text",
    markdown: "text",
    md: "text",
  };

  const normalized = types
    .map((t) => {
      const lower = t.trim().toLowerCase();
      return synonymMap[lower] ?? lower;
    })
    .filter((t) => t.length > 0);

  // Deduplicate
  const deduped = [...new Set(normalized)];

  // Sort for determinism
  return [...deduped].sort();
}