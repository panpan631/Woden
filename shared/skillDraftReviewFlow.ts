/**
 * SkillDraftReviewFlow v0 — Protocol-only Review Flow State Model
 *
 * Pure state machine for modeling the human review lifecycle for SkillDraft.
 *
 * This moves from a static review summary (SkillDraftReviewSummary) to a
 * deterministic review flow state model with explicit states, events,
 * transitions, and derivations.
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * This is NOT:
 * ══════════════════════════════════════════════════════════════════════════════
 * - a UI rewrite
 * - an execution layer
 * - an IPC layer
 * - a RuntimePlan consumption layer
 * - an approval mechanism for execution
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * This IS:
 * ══════════════════════════════════════════════════════════════════════════════
 * - a deterministic review flow state model
 * - protocol-only types and transitions
 * - a pure transition function (no side effects, no mutation)
 * - a derivation helper for inferring initial state from draft + review summary
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * Boundary Rules
 * ══════════════════════════════════════════════════════════════════════════════
 * This flow MUST NOT:
 * - approve execution
 * - execute RuntimePlan
 * - convert to SafeTaskSpec
 * - call RuntimeMapper
 * - call IPC
 * - touch filesystem
 * - touch registry/database
 * - publish official skills
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * Ownership: shared/ only
 * ══════════════════════════════════════════════════════════════════════════════
 * Not allowed in: renderer/, main/, scripts/, database/
 */

import type { SkillDraft } from "./skillDraft";
import type { SkillDraftReviewSummary } from "./skillDraftReview";

// ── Flow State ───────────────────────────────────────────────────────────────

/**
 * States in the SkillDraft review flow lifecycle.
 *
 * - draft_created:                  Initial state when draft is first created.
 *                                   No review action has been taken yet.
 *
 * - needs_clarification:            Draft requires more information from the user
 *                                   before it can proceed to review.
 *
 * - ready_for_review:               Draft is complete enough and ready for a
 *                                   human reviewer to examine.
 *
 * - review_completed:               Review finished with approval.
 *                                   Non-terminal — the flow may still transition
 *                                   to runtime_confirmation_required if needed.
 *
 * - runtime_confirmation_required:  Metadata-only signal that the Runtime must
 *                                   confirm before the draft proceeds to execution.
 *                                   This is a protocol field — NOT an execution
 *                                   trigger. Only the Runtime may execute plans.
 *
 * - rejected:                       Terminal state — draft cannot proceed.
 *                                   No transitions out of rejected.
 */
export type SkillDraftReviewFlowState =
  | "draft_created"
  | "needs_clarification"
  | "ready_for_review"
  | "review_completed"
  | "runtime_confirmation_required"
  | "rejected";

// ── Flow Events ──────────────────────────────────────────────────────────────

/**
 * Events that drive the SkillDraft review flow state machine.
 *
 * - draft_created:                  Draft has been created (initial event).
 *                                   Can re-enter draft_created from itself.
 *
 * - clarification_requested:        Reviewer determines more info is needed.
 *                                   Moves to needs_clarification from draft_created
 *                                   or ready_for_review.
 *
 * - clarification_provided:         User has provided the requested clarification.
 *                                   Moves to ready_for_review from needs_clarification.
 *
 * - review_started:                 Human review has begun.
 *                                   Moves from draft_created to ready_for_review.
 *
 * - review_completed:               Human review has finished with approval.
 *                                   Moves from ready_for_review to review_completed.
 *
 * - runtime_confirmation_requested: Runtime confirmation is needed before execution.
 *                                   Moves from review_completed to
 *                                   runtime_confirmation_required. Metadata only.
 *
 * - rejected:                       Draft has been rejected.
 *                                   Moves any non-terminal state to rejected.
 *                                   rejected is terminal — no exit.
 */
export type SkillDraftReviewFlowEvent =
  | "draft_created"
  | "clarification_requested"
  | "clarification_provided"
  | "review_started"
  | "review_completed"
  | "runtime_confirmation_requested"
  | "rejected";

// ── Flow Snapshot ────────────────────────────────────────────────────────────

/**
 * A snapshot of the review flow at a point in time.
 *
 * Contains only protocol-level fields — NO executable fields,
 * NO timestamps, NO randomness, NO mutation.
 *
 * The fields are:
 * - state:          Current flow state
 * - previousState:  The state before the last transition (null for initial)
 * - event:          The event that led to this state (null for initial)
 *
 * No executable fields: no functions, no callbacks, no handlers,
 * no script references, no runtime commands.
 */
export interface SkillDraftReviewFlowSnapshot {
  readonly state: SkillDraftReviewFlowState;
  readonly previousState: SkillDraftReviewFlowState | null;
  readonly event: SkillDraftReviewFlowEvent | null;
}

// ── Transition Result ────────────────────────────────────────────────────────

/**
 * The result of attempting a state transition.
 *
 * - snapshot:  The new snapshot if the transition was valid; null if invalid
 * - valid:     Whether the transition was valid
 * - reason:    If invalid, a human-readable explanation of why it was rejected
 *
 * No executable fields: no functions, no callbacks, no runtime payloads.
 */
export interface SkillDraftReviewFlowTransitionResult {
  readonly snapshot: SkillDraftReviewFlowSnapshot | null;
  readonly valid: boolean;
  readonly reason: string | null;
}

// ── Transition Table ─────────────────────────────────────────────────────────

/**
 * Internal deterministic transition table.
 *
 * Maps (state, event) → target state.
 * Only explicitly defined transitions are valid.
 * All undefined transitions are rejected.
 * rejected is terminal: no outgoing transitions.
 */
const TRANSITIONS: Record<
  SkillDraftReviewFlowState,
  Partial<Record<SkillDraftReviewFlowEvent, SkillDraftReviewFlowState>>
> = {
  draft_created: {
    draft_created: "draft_created",
    clarification_requested: "needs_clarification",
    review_started: "ready_for_review",
    rejected: "rejected",
  },
  needs_clarification: {
    clarification_provided: "ready_for_review",
    clarification_requested: "needs_clarification",
    rejected: "rejected",
  },
  ready_for_review: {
    clarification_requested: "needs_clarification",
    review_completed: "review_completed",
    rejected: "rejected",
  },
  review_completed: {
    runtime_confirmation_requested: "runtime_confirmation_required",
    rejected: "rejected",
  },
  runtime_confirmation_required: {
    rejected: "rejected",
  },
  rejected: {}, // terminal — no transitions out
};

// ── Pure Transition Function ─────────────────────────────────────────────────

/**
 * Transition the review flow from one state to another based on an event.
 *
 * This is the core pure function of the state machine. It takes a current
 * snapshot and an event, and produces a new snapshot or a rejection reason.
 *
 * ════════════════════════════════════════════════════════════════════════
 * Rules
 * ════════════════════════════════════════════════════════════════════════
 * - Deterministic: identical (snapshot, event) → identical result
 * - No timestamps: no Date.now(), no performance.now()
 * - No randomness: no Math.random(), no crypto.randomUUID
 * - No mutation: input snapshot is NOT modified
 * - No side effects: pure function only
 * - No execution authority: does not execute anything, does not call IPC,
 *   does not touch the filesystem, does not call RuntimeMapper
 * - rejected is terminal: no transitions out of rejected
 *
 * @param snapshot - The current flow snapshot
 * @param event - The event to process
 * @returns A SkillDraftReviewFlowTransitionResult with the new snapshot
 *          if valid, or a rejection reason if invalid
 */
export function transitionSkillDraftReviewFlow(
  snapshot: SkillDraftReviewFlowSnapshot,
  event: SkillDraftReviewFlowEvent
): SkillDraftReviewFlowTransitionResult {
  // ── Validate current state exists in transition table ────────────
  const currentState = snapshot.state;
  const stateTransitions = TRANSITIONS[currentState];

  if (!stateTransitions) {
    return {
      snapshot: null,
      valid: false,
      reason: `Unknown state: '${currentState}'`,
    };
  }

  // ── Look up target state for this event ──────────────────────────
  const targetState = stateTransitions[event];

  if (targetState === undefined) {
    // Terminal state check
    if (currentState === "rejected") {
      return {
        snapshot: null,
        valid: false,
        reason: `Cannot transition from terminal state 'rejected'`,
      };
    }

    return {
      snapshot: null,
      valid: false,
      reason: `Transition from '${currentState}' via event '${event}' is not allowed`,
    };
  }

  // ── Create new snapshot (no mutation of input) ───────────────────
  const newSnapshot: SkillDraftReviewFlowSnapshot = {
    state: targetState,
    previousState: currentState,
    event,
  };

  return {
    snapshot: newSnapshot,
    valid: true,
    reason: null,
  };
}

// ── Initial Snapshot Creator ─────────────────────────────────────────────────

/**
 * Create an initial review flow snapshot from a state.
 *
 * Bootstraps the flow before any transition occurs.
 * The initial state should be determined by deriveInitialReviewFlowState.
 *
 * @param state - The initial flow state
 * @returns An initial SkillDraftReviewFlowSnapshot with no previous state or event
 */
export function createInitialReviewFlowSnapshot(
  state: SkillDraftReviewFlowState
): SkillDraftReviewFlowSnapshot {
  return {
    state,
    previousState: null,
    event: null,
  };
}

// ── Flow Derivation Helper ───────────────────────────────────────────────────

/**
 * Infer the initial review flow state from a SkillDraft and its review summary.
 *
 * This is a deterministic derivation — identical inputs produce identical outputs.
 * No external state, no timestamps, no randomness.
 *
 * ════════════════════════════════════════════════════════════════════════
 * Derivation priority
 * ════════════════════════════════════════════════════════════════════════
 * 1. If reviewStatus is "rejected" → rejected (terminal)
 * 2. If reviewStatus is "needs_clarification" or missingInfo has items
 *    → needs_clarification
 * 3. If recommendation is "reject" → rejected (terminal)
 * 4. If recommendation is "require_runtime_confirmation"
 *    → runtime_confirmation_required (metadata only)
 * 5. If recommendation is "require_preview" → ready_for_review
 * 6. If requiresPreview is true → ready_for_review
 * 7. If requiresUserConfirmation is true → ready_for_review
 * 8. If recommendation is "allow_read_only" → review_completed (no review needed)
 * 9. Default → draft_created
 *
 * @param draft - The SkillDraft to evaluate
 * @param reviewSummary - The review summary from generateDraftReviewSummary
 * @returns The inferred initial SkillDraftReviewFlowState
 */
export function deriveInitialReviewFlowState(
  draft: SkillDraft,
  reviewSummary: SkillDraftReviewSummary
): SkillDraftReviewFlowState {
  // 1. If draft is already rejected → terminal
  if (draft.reviewStatus === "rejected") {
    return "rejected";
  }

  // 2. If draft needs clarification or has missing info
  if (
    draft.reviewStatus === "needs_clarification" ||
    draft.missingInfo.length > 0
  ) {
    return "needs_clarification";
  }

  // 3. If review summary recommends rejection → terminal
  if (reviewSummary.recommendation === "reject") {
    return "rejected";
  }

  // 4. If review summary recommends runtime confirmation → metadata only
  if (reviewSummary.recommendation === "require_runtime_confirmation") {
    return "runtime_confirmation_required";
  }

  // 4a. If review summary recommends preview → needs human review
  if (reviewSummary.recommendation === "require_preview") {
    return "ready_for_review";
  }

  // 5. If draft requires a preview → needs human review
  if (draft.requiresPreview) {
    return "ready_for_review";
  }

  // 6. If draft requires user confirmation → needs human review
  if (draft.requiresUserConfirmation) {
    return "ready_for_review";
  }

  // 7. If review summary recommends allow_read_only → no review needed
  if (reviewSummary.recommendation === "allow_read_only") {
    return "review_completed";
  }

  // 8. Fallback: draft_created
  return "draft_created";
}

// ── Protocol-only Invariant ──────────────────────────────────────────────────

/**
 * Assert that a SkillDraftReviewFlowSnapshot contains no executable fields.
 *
 * Checks that no function-typed values exist and that no execution-related
 * keys are present on the snapshot object.
 *
 * @param snapshot - The snapshot to verify
 * @returns true if the snapshot is confirmed protocol-only
 */
export function isReviewFlowSnapshotProtocolOnly(
  snapshot: SkillDraftReviewFlowSnapshot
): boolean {
  const keys = Object.keys(snapshot) as (keyof SkillDraftReviewFlowSnapshot)[];

  for (const key of keys) {
    const value = snapshot[key];
    if (typeof value === "function") {
      return false;
    }
  }

  // Check for execution-related keys
  const executionKeys = [
    "execute",
    "run",
    "spawn",
    "exec",
    "handler",
    "script",
    "shell",
    "command",
    "process",
    "callback",
    "runtimePlan",
    "safeTaskSpec",
    "mapper",
    "payload",
    "binary",
    "registry",
    "officialSkillId",
    "install",
    "publish",
    "deploy",
    "auto_fix",
  ] as const;

  for (const execKey of executionKeys) {
    if (execKey in snapshot) {
      return false;
    }
  }

  return true;
}

/**
 * Assert that a SkillDraftReviewFlowTransitionResult contains no executable fields.
 *
 * @param result - The transition result to verify
 * @returns true if the result is confirmed protocol-only
 */
export function isReviewFlowTransitionResultProtocolOnly(
  result: SkillDraftReviewFlowTransitionResult
): boolean {
  const keys = Object.keys(result) as (keyof SkillDraftReviewFlowTransitionResult)[];

  for (const key of keys) {
    const value = result[key];
    if (typeof value === "function") {
      return false;
    }
  }

  // Check for execution-related keys
  const executionKeys = [
    "execute",
    "run",
    "spawn",
    "exec",
    "handler",
    "script",
    "shell",
    "command",
    "process",
    "callback",
    "runtimePlan",
    "safeTaskSpec",
    "mapper",
    "payload",
    "binary",
    "registry",
    "officialSkillId",
    "install",
    "publish",
    "deploy",
    "auto_fix",
  ] as const;

  for (const execKey of executionKeys) {
    if (execKey in result) {
      return false;
    }
  }

  return true;
}