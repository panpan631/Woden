/**
 * RuntimePlan Schema v0
 *
 * The deterministic execution plan produced by Runtime Mapper.
 * This is a pure shared module with no dependencies on:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 * - AI modules
 *
 * RuntimePlan represents a frozen, compile-time execution intent.
 * It is NOT a runtime execution handle.
 *
 * The execution layer consumes RuntimePlan exclusively.
 * No other representation of task intent is used at runtime.
 *
 * Result types for mapSafeTaskSpecToRuntimePlan:
 * - RuntimePlanError: a single compilation error
 * - RuntimePlanResult: success (with frozen plan) or failure (with errors)
 *
 * Determinism guarantees:
 * - RuntimePlan is byte-for-byte reproducible from normalized SafeTaskSpec + mapper version
 * - No timestamps, randomness, or environment state is embedded
 * - planId and normalizedSpecHash are derived solely from spec content and mapper version
 * - All nested objects/arrays are deeply frozen at compile time
 */

export interface RuntimePlanError {
  code: string;
  message: string;
}

export type RuntimePlanResult =
  | { ok: true; plan: RuntimePlan }
  | { ok: false; errors: RuntimePlanError[] };

// ── Checkpoint Types ──────────────────────────────────────────────────────

export type RuntimeCheckpointType =
  | "before_execution"
  | "before_write"
  | "before_delete"
  | "before_network"
  | "before_install";

export interface RuntimeCheckpoint {
  /** Unique identifier for this checkpoint within the plan. */
  readonly id: string;
  /** The kind of checkpoint. */
  readonly type: RuntimeCheckpointType;
  /** Whether this checkpoint is mandatory and cannot be skipped. */
  readonly required: boolean;
  /** Whether this checkpoint requires explicit human approval to proceed. */
  readonly requiresApproval: boolean;
}

// ── Repair Policy (v0 Placeholder) ────────────────────────────────────────

/**
 * v0 repair policy: abort-only.
 *
 * No retry, no rollback, no repair-enabled semantics.
 * Kept as a future-compatible placeholder; the only valid strategy is "abort".
 */
export interface RepairPolicy {
  /** v0: always "abort" — no retry, no rollback, no repair semantics. */
  readonly strategy: "abort";
}

// ── Permission Boundary ───────────────────────────────────────────────────

export interface PermissionBoundary {
  /** Whether file overwrite is permitted. */
  readonly allowOverwrite: boolean;
  /** Explicitly permitted action names. */
  readonly allowedActions: readonly string[];
  /** Explicitly forbidden action names. */
  readonly forbiddenActions: readonly string[];
  /** Whether human confirmation is needed before execution. */
  readonly requiresConfirmation: boolean;
  /** Whether a preview is required before execution. */
  readonly requiresPreview: boolean;
}

// ── RuntimePlan ───────────────────────────────────────────────────────────

/**
 * RuntimePlan: the deterministic execution contract.
 *
 * Created by `mapSafeTaskSpecToRuntimePlan` in runtimeMapper.ts.
 *
 * Properties:
 * - Contains deterministic execution intent
 * - Contains all information needed for execution (no need to re-read SafeTaskSpec)
 * - Contains permission boundaries and checkpoints
 * - Contains repair policy placeholder (v0: abort-only)
 * - Is deeply frozen at compile time and must not be mutated after creation
 *
 * Deterministic identity:
 * - planId is derived from normalized spec content + mapper version
 * - normalizedSpecHash is a hash of the canonical spec JSON
 * - Identical input → identical planId and normalizedSpecHash
 */
export interface RuntimePlan {
  // ── Deterministic Identity ──────────────────────────────────────────
  /** Deterministic plan identifier derived from normalized spec content + mapper version. */
  readonly planId: string;
  /** Hash of the normalized spec content for integrity verification. */
  readonly normalizedSpecHash: string;

  // ── Source Identity ────────────────────────────────────────────────
  /** Original SafeTaskSpec id. */
  readonly specId: string;
  /** Original user goal text. */
  readonly userGoal: string;

  // ── Compile-Time Classification ─────────────────────────────────────
  /** Category assigned at compile time. */
  readonly category: string;
  /** Risk type assigned at compile time. */
  readonly riskType: string;

  // ── Input Scope (promoted from SafeTaskSpec for standalone execution) ─
  /** Input files required for execution. */
  readonly inputFiles: readonly string[];
  /** Input folders required for execution. */
  readonly inputFolders: readonly string[];
  /** Inline text input if present. */
  readonly inputText?: string;

  // ── Execution Mode & Output ─────────────────────────────────────────
  /** Execution mode (e.g. preview_only, dry_run_first, confirm_before_execute). */
  readonly executionMode: string;
  /** Output mode (e.g. none, new_file, new_folder, modify_existing, rename_or_move). */
  readonly outputMode: string;
  /** Optional target path for output. */
  readonly targetPath?: string;

  // ── Runtime Constraints ────────────────────────────────────────────
  /** Explicit runtime checkpoints derived from risk type. */
  readonly checkpoints: readonly RuntimeCheckpoint[];
  /** Permission boundary that constrains execution. */
  readonly permissions: PermissionBoundary;
  /** Repair policy placeholder (v0: abort-only). */
  readonly repairPolicy: RepairPolicy;
  /** Whether audit logging is enforced for this plan. */
  readonly auditRequired: boolean;

  // ── Version ─────────────────────────────────────────────────────────
  /** Runtime Mapper version string used to compile this plan. */
  readonly mapperVersion: string;
}

// ── Deep Freeze Utility ───────────────────────────────────────────────────

/**
 * Deeply freeze an object and all nested objects/arrays.
 *
 * This ensures the entire RuntimePlan tree is immutable at runtime.
 * All nested arrays and objects are recursively frozen.
 */
export function deepFreeze<T>(obj: T): T {
  if (obj === null || obj === undefined || typeof obj !== "object") {
    return obj;
  }

  const propNames = Object.getOwnPropertyNames(obj);
  for (const name of propNames) {
    const value = (obj as Record<string, unknown>)[name];
    if (value && typeof value === "object") {
      deepFreeze(value);
    }
  }

  return Object.freeze(obj) as T;
}