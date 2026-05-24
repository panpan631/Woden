/**
 * Runtime Mapper Defaults v0
 *
 * Centralized runtime-safe default values for RuntimePlan compilation.
 * This is a pure shared module with no dependencies on:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 * - AI modules
 *
 * All defaults are intentionally conservative;
 * they prioritize safety over convenience.
 *
 * v0 does NOT include executor-policy fields (maxFileSizeBytes, maxOutputSizeBytes,
 * executionTimeoutMs, maxRetries). Those belong to future execution policy layers,
 * not protocol intent.
 */

import type {
  RuntimeCheckpoint,
  RuntimeCheckpointType,
  RepairPolicy,
  PermissionBoundary,
} from "./runtimePlan";

// ── Version ───────────────────────────────────────────────────────────────

/** Current Runtime Mapper version string. */
export const RUNTIME_MAPPER_VERSION = "0.0.1";

// ── Deterministic Plan Identity Hashing ───────────────────────────────────

/**
 * Compute a deterministic hash string from a canonical JSON representation.
 *
 * Uses a simple but deterministic FNV-1a-like hash to produce a hex string.
 * This is intentionally NOT a cryptographic hash — it's a content-addressable
 * identity for plan comparison within the same mapper version.
 *
 * The input is JSON-sorted keys for canonical representation.
 */
export function hashSpecContent(content: Record<string, unknown>): string {
  const canonical = JSON.stringify(content, Object.keys(content).sort());
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  // Convert to unsigned 32-bit hex
  return (hash >>> 0).toString(16).padStart(8, "0");
}

// ── Repair Policy Defaults (v0: abort-only) ───────────────────────────────

/** v0 repair policy: abort on failure, no retries, no rollback. */
export const ABORT_REPAIR_POLICY: RepairPolicy = {
  strategy: "abort",
};

// ── Permission Boundary Defaults ──────────────────────────────────────────

/** Conservative default permission boundary: no overwrite, nothing allowed. */
export const DEFAULT_PERMISSION_BOUNDARY: PermissionBoundary = {
  allowOverwrite: false,
  allowedActions: [],
  forbiddenActions: [],
  requiresConfirmation: true,
  requiresPreview: true,
};

// ── Checkpoint Helpers ────────────────────────────────────────────────────

/**
 * Create a runtime checkpoint with deterministic defaults.
 */
export function createCheckpoint(
  type: RuntimeCheckpointType,
  required: boolean,
  requiresApproval: boolean
): RuntimeCheckpoint {
  return {
    id: `checkpoint-${type}`,
    type,
    required,
    requiresApproval,
  };
}

/**
 * Derive checkpoints from a risk type string.
 *
 * Mapping:
 * - read_only             → [before_execution]
 * - new_output            → [before_execution, before_write]
 * - rename_move           → [before_execution, before_write]
 * - overwrite_modify      → [before_execution, before_write]
 * - delete                → [before_execution, before_delete]
 * - dependency_install    → [before_execution, before_install]
 * - unknown               → [before_execution]
 */
export function deriveCheckpointsFromRiskType(
  riskType: string
): RuntimeCheckpoint[] {
  const checkpoints: RuntimeCheckpoint[] = [
    createCheckpoint("before_execution", true, true),
  ];

  switch (riskType) {
    case "new_output":
    case "rename_move":
    case "overwrite_modify":
      checkpoints.push(
        createCheckpoint("before_write", true, true)
      );
      break;

    case "delete":
      checkpoints.push(
        createCheckpoint("before_delete", true, true)
      );
      break;

    case "dependency_install":
      checkpoints.push(
        createCheckpoint("before_install", true, true)
      );
      break;

    // read_only, unknown: no extra checkpoints
  }

  return checkpoints;
}

// ── Repair Policy (v0: always abort) ──────────────────────────────────────

/**
 * v0: no retry, no rollback, no repair-enabled semantics.
 *
 * Returns the abort-only repair policy regardless of execution mode.
 * Kept as a future-compatible placeholder function.
 */
export function deriveRepairPolicy(): RepairPolicy {
  return ABORT_REPAIR_POLICY;
}