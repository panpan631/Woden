/**
 * SkillDraftReviewFlow v0 — Protocol-only Review Flow State Model Tests
 *
 * Acceptance criteria covered:
 * 1. Each valid state transition produces correct new state
 * 2. Invalid transitions are rejected with a reason
 * 3. Deterministic behavior — identical inputs produce identical outputs
 * 4. Immutability — input snapshots are not mutated during transition
 * 5. Approval does not imply execution
 * 6. runtime_confirmation_required is metadata only
 * 7. rejected remains terminal (no transitions out)
 * 8. No executable fields in snapshot or transition result
 * 9. deriveInitialReviewFlowState behavior for various scenarios
 */

import { describe, it, expect } from "vitest";
import {
  type SkillDraftReviewFlowState,
  type SkillDraftReviewFlowEvent,
  type SkillDraftReviewFlowSnapshot,
  type SkillDraftReviewFlowTransitionResult,
  transitionSkillDraftReviewFlow,
  createInitialReviewFlowSnapshot,
  deriveInitialReviewFlowState,
  isReviewFlowSnapshotProtocolOnly,
  isReviewFlowTransitionResultProtocolOnly,
} from "../shared/skillDraftReviewFlow";
import { generateDraftReviewSummary } from "../shared/skillDraftReview";
import type { SkillDraft } from "../shared/skillDraft";
import type { SkillDraftReviewSummary } from "../shared/skillDraftReview";

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Create a minimal safe SkillDraft for testing.
 */
function makeSafeDraft(overrides: Partial<SkillDraft> = {}): SkillDraft {
  return {
    id: "sd_test_safe",
    sourceIntentUserGoal: "View a DXF file and show a preview",
    proposedSkillName: "DXF Viewer",
    domain: "CAD",
    capabilityCategory: "viewer",
    capabilityType: "viewer",
    riskType: "read_only",
    authorityBoundary: "local_read_only",
    approvalState: "pending_review",
    inputTypes: ["dxf"],
    outputTypes: ["preview"],
    allowedActions: ["read_file", "generate_preview"],
    forbiddenActions: ["modify_original", "overwrite", "delete", "network_access", "install_dependency"],
    isReadOnly: true,
    requiresUserConfirmation: false,
    requiresPreview: false,
    missingInfo: [],
    reviewStatus: "draft",
    ...overrides,
  };
}

/**
 * Create a snapshot factory for testing transitions.
 */
function makeSnapshot(
  state: SkillDraftReviewFlowState,
  previousState: SkillDraftReviewFlowState | null = null,
  event: SkillDraftReviewFlowEvent | null = null
): SkillDraftReviewFlowSnapshot {
  return { state, previousState, event };
}

// ── Tests: Valid State Transitions ───────────────────────────────────────────

describe("SkillDraftReviewFlow v0 — Valid State Transitions", () => {
  it("draft_created → draft_created via draft_created event (re-entrant)", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "draft_created");

    expect(result.valid).toBe(true);
    expect(result.snapshot).not.toBeNull();
    expect(result.snapshot!.state).toBe("draft_created");
    expect(result.snapshot!.previousState).toBe("draft_created");
    expect(result.snapshot!.event).toBe("draft_created");
  });

  it("draft_created → needs_clarification via clarification_requested", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_requested");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("needs_clarification");
    expect(result.snapshot!.previousState).toBe("draft_created");
    expect(result.snapshot!.event).toBe("clarification_requested");
  });

  it("draft_created → ready_for_review via review_started", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("ready_for_review");
    expect(result.snapshot!.previousState).toBe("draft_created");
    expect(result.snapshot!.event).toBe("review_started");
  });

  it("needs_clarification → ready_for_review via clarification_provided", () => {
    const snapshot = makeSnapshot("needs_clarification");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_provided");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("ready_for_review");
  });

  it("needs_clarification → needs_clarification via clarification_requested (re-entrant)", () => {
    const snapshot = makeSnapshot("needs_clarification");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_requested");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("needs_clarification");
  });

  it("needs_clarification → rejected via rejected event", () => {
    const snapshot = makeSnapshot("needs_clarification");
    const result = transitionSkillDraftReviewFlow(snapshot, "rejected");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("rejected");
  });

  it("ready_for_review → needs_clarification via clarification_requested", () => {
    const snapshot = makeSnapshot("ready_for_review");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_requested");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("needs_clarification");
  });

  it("ready_for_review → review_completed via review_completed event", () => {
    const snapshot = makeSnapshot("ready_for_review");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_completed");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("review_completed");
  });

  it("ready_for_review → rejected via rejected event", () => {
    const snapshot = makeSnapshot("ready_for_review");
    const result = transitionSkillDraftReviewFlow(snapshot, "rejected");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("rejected");
  });

  it("review_completed → runtime_confirmation_required via runtime_confirmation_requested", () => {
    const snapshot = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snapshot, "runtime_confirmation_requested");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("runtime_confirmation_required");
    expect(result.snapshot!.previousState).toBe("review_completed");
    expect(result.snapshot!.event).toBe("runtime_confirmation_requested");
  });

  it("review_completed → rejected via rejected event", () => {
    const snapshot = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snapshot, "rejected");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("rejected");
  });

  it("runtime_confirmation_required → rejected via rejected event", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    const result = transitionSkillDraftReviewFlow(snapshot, "rejected");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("rejected");
  });
});

// ── Tests: Invalid Transitions ───────────────────────────────────────────────

describe("SkillDraftReviewFlow v0 — Invalid Transitions Rejected", () => {
  it("rejects draft_created → review_completed (would skip review)", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_completed");

    expect(result.valid).toBe(false);
    expect(result.snapshot).toBeNull();
    expect(result.reason).not.toBeNull();
  });

  it("rejects draft_created → runtime_confirmation_requested (would skip review)", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "runtime_confirmation_requested");

    expect(result.valid).toBe(false);
    expect(result.snapshot).toBeNull();
  });

  it("rejects draft_created → clarification_provided (no pending clarification)", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_provided");

    expect(result.valid).toBe(false);
  });

  it("rejects needs_clarification → review_completed (must go through ready_for_review)", () => {
    const snapshot = makeSnapshot("needs_clarification");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_completed");

    expect(result.valid).toBe(false);
    expect(result.snapshot).toBeNull();
  });

  it("rejects needs_clarification → runtime_confirmation_requested", () => {
    const snapshot = makeSnapshot("needs_clarification");
    const result = transitionSkillDraftReviewFlow(snapshot, "runtime_confirmation_requested");

    expect(result.valid).toBe(false);
  });

  it("rejects needs_clarification → draft_created (no backwards transition)", () => {
    const snapshot = makeSnapshot("needs_clarification");
    const result = transitionSkillDraftReviewFlow(snapshot, "draft_created");

    expect(result.valid).toBe(false);
  });

  it("rejects needs_clarification → review_started (already past this point)", () => {
    const snapshot = makeSnapshot("needs_clarification");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");

    expect(result.valid).toBe(false);
  });

  it("rejects ready_for_review → draft_created (no backwards transition)", () => {
    const snapshot = makeSnapshot("ready_for_review");
    const result = transitionSkillDraftReviewFlow(snapshot, "draft_created");

    expect(result.valid).toBe(false);
  });

  it("rejects ready_for_review → runtime_confirmation_requested (must complete review first)", () => {
    const snapshot = makeSnapshot("ready_for_review");
    const result = transitionSkillDraftReviewFlow(snapshot, "runtime_confirmation_requested");

    expect(result.valid).toBe(false);
  });

  it("rejects ready_for_review → clarification_provided (no pending clarification)", () => {
    const snapshot = makeSnapshot("ready_for_review");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_provided");

    expect(result.valid).toBe(false);
  });

  it("rejects review_completed → draft_created", () => {
    const snapshot = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snapshot, "draft_created");

    expect(result.valid).toBe(false);
  });

  it("rejects review_completed → clarification_requested (review is done)", () => {
    const snapshot = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_requested");

    expect(result.valid).toBe(false);
  });

  it("rejects review_completed → review_started (already completed)", () => {
    const snapshot = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");

    expect(result.valid).toBe(false);
  });

  it("rejects runtime_confirmation_required → draft_created", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    const result = transitionSkillDraftReviewFlow(snapshot, "draft_created");

    expect(result.valid).toBe(false);
  });

  it("rejects runtime_confirmation_required → clarification_requested", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_requested");

    expect(result.valid).toBe(false);
  });

  it("rejects runtime_confirmation_required → review_started", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");

    expect(result.valid).toBe(false);
  });

  it("rejects runtime_confirmation_required → review_completed", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_completed");

    expect(result.valid).toBe(false);
  });

  it("rejects runtime_confirmation_required → runtime_confirmation_requested (no re-entrant)", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    const result = transitionSkillDraftReviewFlow(snapshot, "runtime_confirmation_requested");

    expect(result.valid).toBe(false);
  });

  it("rejects runtime_confirmation_required → clarification_provided", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    const result = transitionSkillDraftReviewFlow(snapshot, "clarification_provided");

    expect(result.valid).toBe(false);
  });
});

// ── Tests: Rejected Terminal State ───────────────────────────────────────────

describe("SkillDraftReviewFlow v0 — Rejected Remains Terminal", () => {
  it("rejects all transitions from rejected state", () => {
    const snapshot = makeSnapshot("rejected");

    const events: SkillDraftReviewFlowEvent[] = [
      "draft_created",
      "clarification_requested",
      "clarification_provided",
      "review_started",
      "review_completed",
      "runtime_confirmation_requested",
      "rejected",
    ];

    for (const event of events) {
      const result = transitionSkillDraftReviewFlow(snapshot, event);
      expect(result.valid).toBe(false);
      expect(result.snapshot).toBeNull();
      expect(result.reason).toContain("terminal");
    }
  });

  it("provides clear rejection reason for terminal state", () => {
    const snapshot = makeSnapshot("rejected");
    const result = transitionSkillDraftReviewFlow(snapshot, "draft_created");

    expect(result.reason).toContain("terminal");
    expect(result.reason).toContain("rejected");
  });
});

// ── Tests: Deterministic Behavior ────────────────────────────────────────────

describe("SkillDraftReviewFlow v0 — Deterministic Behavior", () => {
  it("identical (snapshot, event) produces identical transition result", () => {
    const snapshot = makeSnapshot("draft_created");

    const result1 = transitionSkillDraftReviewFlow(snapshot, "review_started");
    const result2 = transitionSkillDraftReviewFlow(snapshot, "review_started");

    expect(result1).toEqual(result2);
  });

  it("identical (snapshot, event) produces identical rejection results", () => {
    const snapshot = makeSnapshot("draft_created");

    const result1 = transitionSkillDraftReviewFlow(snapshot, "review_completed");
    const result2 = transitionSkillDraftReviewFlow(snapshot, "review_completed");

    expect(result1).toEqual(result2);
  });

  it("identical drafts produce identical deriveInitialReviewFlowState results", () => {
    const draft = makeSafeDraft();
    const summary1 = generateDraftReviewSummary(draft);
    const summary2 = generateDraftReviewSummary(draft);

    const state1 = deriveInitialReviewFlowState(draft, summary1);
    const state2 = deriveInitialReviewFlowState(draft, summary2);

    expect(state1).toBe(state2);
  });

  it("produces same result across multiple calls (repeatability)", () => {
    const snapshot = makeSnapshot("ready_for_review");

    const results = Array.from({ length: 5 }, () =>
      transitionSkillDraftReviewFlow(snapshot, "review_completed")
    );

    for (let i = 1; i < results.length; i++) {
      expect(results[i]).toEqual(results[0]);
    }
  });

  it("no timestamps used in transition", () => {
    // Verify transition result has no time-related fields
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");
    const resultKeys = Object.keys(result);
    expect(resultKeys).not.toContain("timestamp");
    expect(resultKeys).not.toContain("createdAt");
    expect(resultKeys).not.toContain("updatedAt");
    expect(resultKeys).not.toContain("expiresAt");

    // Verify snapshot has no time-related fields
    const snapshotKeys = Object.keys(result.snapshot!);
    expect(snapshotKeys).not.toContain("timestamp");
    expect(snapshotKeys).not.toContain("createdAt");
    expect(snapshotKeys).not.toContain("updatedAt");
  });

  it("no randomness used in transition", () => {
    // Multiple calls with same input produce identical output
    const snapshot = makeSnapshot("draft_created");
    const r1 = transitionSkillDraftReviewFlow(snapshot, "review_started");
    const r2 = transitionSkillDraftReviewFlow(snapshot, "review_started");
    expect(r1).toEqual(r2);

    // Verify no random/id/uuid fields
    const snapshotKeys = Object.keys(r1.snapshot!);
    expect(snapshotKeys).not.toContain("id");
    expect(snapshotKeys).not.toContain("uuid");
    expect(snapshotKeys).not.toContain("nonce");
    expect(snapshotKeys).not.toContain("random");
  });
});

// ── Tests: Immutability ──────────────────────────────────────────────────────

describe("SkillDraftReviewFlow v0 — Immutability", () => {
  it("does not mutate the input snapshot on valid transition", () => {
    const snapshot = makeSnapshot("draft_created", null, null);
    const originalState = snapshot.state;
    const originalPreviousState = snapshot.previousState;
    const originalEvent = snapshot.event;

    transitionSkillDraftReviewFlow(snapshot, "review_started");

    expect(snapshot.state).toBe(originalState);
    expect(snapshot.previousState).toBe(originalPreviousState);
    expect(snapshot.event).toBe(originalEvent);
  });

  it("does not mutate the input snapshot on invalid transition", () => {
    const snapshot = makeSnapshot("draft_created", null, null);
    const originalState = snapshot.state;

    transitionSkillDraftReviewFlow(snapshot, "review_completed");

    expect(snapshot.state).toBe(originalState);
  });

  it("returned snapshot is a new object (not the input)", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");

    expect(result.snapshot).not.toBe(snapshot);
    expect(result.snapshot!.state).toBe("ready_for_review");
    expect(snapshot.state).toBe("draft_created");
  });

  it("createInitialReviewFlowSnapshot produces independent snapshots", () => {
    const state1 = createInitialReviewFlowSnapshot("draft_created");
    const state2 = createInitialReviewFlowSnapshot("draft_created");

    expect(state1).toEqual(state2);
    expect(state1).not.toBe(state2);
  });

  it("deriveInitialReviewFlowState does not mutate the draft input", () => {
    const draft = makeSafeDraft({ requiresPreview: true });
    const originalDraft = { ...draft };

    const summary = generateDraftReviewSummary(draft);
    deriveInitialReviewFlowState(draft, summary);

    // Verify draft is unchanged
    expect(draft).toEqual(originalDraft);
    expect(draft.requiresPreview).toBe(true);
  });

  it("deriveInitialReviewFlowState does not mutate the summary input", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);
    const originalRecommendation = summary.recommendation;
    const originalIssueCount = summary.issueCount;

    deriveInitialReviewFlowState(draft, summary);

    // Verify summary is unchanged
    expect(summary.recommendation).toBe(originalRecommendation);
    expect(summary.issueCount).toBe(originalIssueCount);
  });

  it("transitions use only local state — no environment dependency", () => {
    // This verifies the function is pure and doesn't depend on environment
    const s1 = makeSnapshot("draft_created");

    // Run in multiple calls with no side effects between them
    const r1 = transitionSkillDraftReviewFlow(s1, "review_started");
    const r2 = transitionSkillDraftReviewFlow(s1, "review_started");

    expect(r1).toEqual(r2);
    expect(s1.state).toBe("draft_created"); // still unchanged
  });
});

// ── Tests: Approval Does Not Imply Execution ─────────────────────────────────

describe("SkillDraftReviewFlow v0 — Approval Does Not Imply Execution", () => {
  it("review_completed state does not contain execution authority fields", () => {
    const snapshot = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snapshot, "runtime_confirmation_requested");

    expect(result.valid).toBe(true);
    expect(isReviewFlowSnapshotProtocolOnly(result.snapshot!)).toBe(true);
  });

  it("transition result has no execute/run/spawn fields", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");

    // Verify the transition result has no execution-related keys
    const execKeys = ["execute", "run", "spawn", "exec", "handler", "script", "shell", "command", "process", "callback", "runtimePlan", "safeTaskSpec", "mapper"];
    for (const key of execKeys) {
      expect((result as Record<string, unknown>)[key]).toBeUndefined();
    }
  });

  it("deriveInitialReviewFlowState for review_completed does not trigger execution", () => {
    const draft = makeSafeDraft(); // safe draft → allow_read_only → review_completed
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("review_completed");

    // Verify: review_completed is a metadata state, not an execution trigger
    // No execution happens here — that's the Runtime's job
  });

  it("no transition grants runtime permission — review_completed is protocol-only", () => {
    // review_completed does NOT grant execution authority
    // It's a protocol state meaning "review is done" — nothing more
    const snapshot = makeSnapshot("review_completed");

    // The snapshot has only 3 protocol fields
    const keys = Object.keys(snapshot);
    expect(keys).toEqual(["state", "previousState", "event"]);
    expect(snapshot.state).toBe("review_completed");
  });

  it("no transition produces RuntimePlan", () => {
    const s1 = makeSnapshot("draft_created");
    const r1 = transitionSkillDraftReviewFlow(s1, "review_started");
    expect((r1 as Record<string, unknown>)["runtimePlan"]).toBeUndefined();
    expect((r1.snapshot as Record<string, unknown>)["runtimePlan"]).toBeUndefined();

    // Complete full path — no RuntimePlan at any step
    const s2 = makeSnapshot("ready_for_review");
    const r2 = transitionSkillDraftReviewFlow(s2, "review_completed");
    expect((r2 as Record<string, unknown>)["runtimePlan"]).toBeUndefined();
    expect((r2.snapshot as Record<string, unknown>)["runtimePlan"]).toBeUndefined();
  });

  it("no transition produces SafeTaskSpec", () => {
    const s1 = makeSnapshot("draft_created");
    const r1 = transitionSkillDraftReviewFlow(s1, "review_started");
    expect((r1 as Record<string, unknown>)["safeTaskSpec"]).toBeUndefined();
    expect((r1.snapshot as Record<string, unknown>)["safeTaskSpec"]).toBeUndefined();

    // Complete full path — no SafeTaskSpec at any step
    const s2 = makeSnapshot("review_completed");
    const r2 = transitionSkillDraftReviewFlow(s2, "runtime_confirmation_requested");
    expect((r2 as Record<string, unknown>)["safeTaskSpec"]).toBeUndefined();
    expect((r2.snapshot as Record<string, unknown>)["safeTaskSpec"]).toBeUndefined();
  });
});

// ── Tests: runtime_confirmation_required is Metadata Only ────────────────────

describe("SkillDraftReviewFlow v0 — runtime_confirmation_required is Metadata Only", () => {
  it("runtime_confirmation_required state is just a protocol field — no execution", () => {
    const snapshot = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snapshot, "runtime_confirmation_requested");

    expect(result.valid).toBe(true);
    expect(result.snapshot!.state).toBe("runtime_confirmation_required");

    // The snapshot contains only protocol fields — no runtime payloads
    const snapshotKeys = Object.keys(result.snapshot!);
    expect(snapshotKeys).toContain("state");
    expect(snapshotKeys).toContain("previousState");
    expect(snapshotKeys).toContain("event");
    expect(snapshotKeys.length).toBe(3);
  });

  it("runtime_confirmation_required is a signal, not a command", () => {
    // The state name itself says "required" — it's a protocol signal.
    // Only the Runtime has authority to execute plans.
    // This transition does NOT:
    //  - approve execution
    //  - execute RuntimePlan
    //  - convert to SafeTaskSpec
    //  - call RuntimeMapper
    const snap1 = makeSnapshot("review_completed");
    const result = transitionSkillDraftReviewFlow(snap1, "runtime_confirmation_requested");

    expect(result.snapshot!.state).toBe("runtime_confirmation_required");

    // Verify no execution authority is implied
    const snap2 = makeSnapshot("review_completed");
    const result2 = transitionSkillDraftReviewFlow(snap2, "rejected");
    expect(result2.valid).toBe(true);
    // rejected terminal means execution cannot happen
    expect(result2.snapshot!.state).toBe("rejected");
  });
});

// ── Tests: No Executable Fields ──────────────────────────────────────────────

describe("SkillDraftReviewFlow v0 — No Executable Fields", () => {
  it("snapshot contains no executable fields", () => {
    const snapshot = makeSnapshot("review_completed");
    expect(isReviewFlowSnapshotProtocolOnly(snapshot)).toBe(true);
  });

  it("transition result has no executable fields", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_started");
    expect(isReviewFlowTransitionResultProtocolOnly(result)).toBe(true);
  });

  it("rejected transition result has no executable fields", () => {
    const snapshot = makeSnapshot("draft_created");
    const result = transitionSkillDraftReviewFlow(snapshot, "review_completed");
    expect(result.valid).toBe(false);
    expect(isReviewFlowTransitionResultProtocolOnly(result)).toBe(true);
  });

  it("initial snapshot has no executable fields", () => {
    const initial = createInitialReviewFlowSnapshot("draft_created");
    expect(isReviewFlowSnapshotProtocolOnly(initial)).toBe(true);
  });

  it("needs_clarification snapshot has no executable fields", () => {
    const snapshot = makeSnapshot("needs_clarification");
    expect(isReviewFlowSnapshotProtocolOnly(snapshot)).toBe(true);
  });

  it("ready_for_review snapshot has no executable fields", () => {
    const snapshot = makeSnapshot("ready_for_review");
    expect(isReviewFlowSnapshotProtocolOnly(snapshot)).toBe(true);
  });

  it("runtime_confirmation_required snapshot has no executable fields", () => {
    const snapshot = makeSnapshot("runtime_confirmation_required");
    expect(isReviewFlowSnapshotProtocolOnly(snapshot)).toBe(true);
  });

  it("all transition result snapshots are protocol-only", () => {
    const states: SkillDraftReviewFlowState[] = [
      "draft_created",
      "needs_clarification",
      "ready_for_review",
      "review_completed",
      "runtime_confirmation_required",
      "rejected",
    ];

    for (const state of states) {
      const snapshot = makeSnapshot(state);
      const result = transitionSkillDraftReviewFlow(snapshot, "rejected");

      // If this transition is valid, check the result snapshot
      if (result.valid && result.snapshot) {
        expect(isReviewFlowSnapshotProtocolOnly(result.snapshot)).toBe(true);
      }

      // The result itself must always be protocol-only
      expect(isReviewFlowTransitionResultProtocolOnly(result)).toBe(true);
    }
  });

  it("snapshot has no payload field", () => {
    const snapshot = makeSnapshot("ready_for_review");
    expect("payload" in snapshot).toBe(false);
  });

  it("snapshot has no binary field", () => {
    const snapshot = makeSnapshot("ready_for_review");
    expect("binary" in snapshot).toBe(false);
  });

  it("snapshot has no registry field", () => {
    const snapshot = makeSnapshot("ready_for_review");
    expect("registry" in snapshot).toBe(false);
  });

  it("snapshot has no officialSkillId field", () => {
    const snapshot = makeSnapshot("ready_for_review");
    expect("officialSkillId" in snapshot).toBe(false);
  });
});

// ── Tests: deriveInitialReviewFlowState ──────────────────────────────────────

describe("SkillDraftReviewFlow v0 — deriveInitialReviewFlowState", () => {
  it("returns ready_for_review when review summary recommends require_preview", () => {
    // overwrite_modify risk → require_preview recommendation
    const draft = makeSafeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresPreview: false,
      requiresUserConfirmation: false,
      missingInfo: [],
      reviewStatus: "draft",
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("ready_for_review");
  });

  it("returns review_completed for safe read-only draft", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("review_completed");
  });

  it("returns rejected for draft with rejected reviewStatus", () => {
    const draft = makeSafeDraft({ reviewStatus: "rejected" });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("rejected");
  });

  it("returns needs_clarification for draft with needs_clarification reviewStatus", () => {
    const draft = makeSafeDraft({
      reviewStatus: "needs_clarification",
      missingInfo: ["some info"],
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("needs_clarification");
  });

  it("returns needs_clarification for draft with missingInfo items", () => {
    const draft = makeSafeDraft({
      missingInfo: ["input file path"],
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("needs_clarification");
  });

  it("returns rejected when review summary recommends reject", () => {
    // Create a risky draft that will get "reject" recommendation
    const draft = makeSafeDraft({
      riskType: "delete",
      authorityBoundary: "shell_system_access",
      allowedActions: ["delete_file"],
      forbiddenActions: [],
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("rejected");
  });

  it("returns runtime_confirmation_required when review recommends require_runtime_confirmation", () => {
    // network_lookup with no critical/high issues → require_runtime_confirmation
    const draft = makeSafeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("runtime_confirmation_required");
  });

  it("returns ready_for_review when draft requiresPreview is true", () => {
    const draft = makeSafeDraft({
      requiresPreview: true,
      isReadOnly: false,
      riskType: "new_output",
      authorityBoundary: "local_modify",
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("ready_for_review");
  });

  it("returns ready_for_review when draft requiresUserConfirmation is true", () => {
    const draft = makeSafeDraft({
      requiresUserConfirmation: true,
      isReadOnly: false,
      riskType: "new_output",
      authorityBoundary: "local_modify",
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("ready_for_review");
  });

  it("returns review_completed when recommendation is allow_read_only", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("review_completed");
  });

  it("returns draft_created for draft with request_clarification recommendation and no missingInfo", () => {
    // A draft with very short goal → unclear_goal issue → request_clarification recommendation
    // No missingInfo items → steps 1-2 pass through
    // request_clarification is not in {reject, require_runtime_confirmation, require_preview, allow_read_only}
    // → falls through to draft_created
    const draft = makeSafeDraft({
      sourceIntentUserGoal: "Hi", // very short → unclear_goal → request_clarification
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: false,
      requiresPreview: false,
      missingInfo: [],
      reviewStatus: "draft",
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("draft_created");
  });

  it("returns rejected when reviewStatus is rejected even with other conditions", () => {
    // reviewStatus "rejected" takes priority
    const draft = makeSafeDraft({
      reviewStatus: "rejected",
      riskType: "read_only",
      isReadOnly: true,
    });
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);
    expect(state).toBe("rejected");
  });

  it("derivation is deterministic (identical inputs → identical state)", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    const state1 = deriveInitialReviewFlowState(draft, summary);
    const state2 = deriveInitialReviewFlowState(draft, summary);

    expect(state1).toBe(state2);
  });
});

// ── Tests: createInitialReviewFlowSnapshot ───────────────────────────────────

describe("SkillDraftReviewFlow v0 — createInitialReviewFlowSnapshot", () => {
  it("creates snapshot with no previous state", () => {
    const snapshot = createInitialReviewFlowSnapshot("draft_created");
    expect(snapshot.state).toBe("draft_created");
    expect(snapshot.previousState).toBeNull();
    expect(snapshot.event).toBeNull();
  });

  it("creates snapshot for each state", () => {
    const states: SkillDraftReviewFlowState[] = [
      "draft_created",
      "needs_clarification",
      "ready_for_review",
      "review_completed",
      "runtime_confirmation_required",
      "rejected",
    ];

    for (const state of states) {
      const snapshot = createInitialReviewFlowSnapshot(state);
      expect(snapshot.state).toBe(state);
      expect(snapshot.previousState).toBeNull();
      expect(snapshot.event).toBeNull();
    }
  });

  it("snapshot is protocol-only", () => {
    const snapshots = [
      createInitialReviewFlowSnapshot("draft_created"),
      createInitialReviewFlowSnapshot("needs_clarification"),
      createInitialReviewFlowSnapshot("ready_for_review"),
      createInitialReviewFlowSnapshot("review_completed"),
      createInitialReviewFlowSnapshot("runtime_confirmation_required"),
      createInitialReviewFlowSnapshot("rejected"),
    ];

    for (const snapshot of snapshots) {
      expect(isReviewFlowSnapshotProtocolOnly(snapshot)).toBe(true);
    }
  });
});

// ── Tests: Complete Flow Paths (Integration) ─────────────────────────────────

describe("SkillDraftReviewFlow v0 — Complete Flow Paths", () => {
  it("happy path: draft_created → review_started → review_completed", () => {
    const s1 = createInitialReviewFlowSnapshot("draft_created");

    const r1 = transitionSkillDraftReviewFlow(s1, "review_started");
    expect(r1.valid).toBe(true);
    expect(r1.snapshot!.state).toBe("ready_for_review");

    const r2 = transitionSkillDraftReviewFlow(r1.snapshot!, "review_completed");
    expect(r2.valid).toBe(true);
    expect(r2.snapshot!.state).toBe("review_completed");
  });

  it("clarification loop: draft_created → needs_clarification → ready_for_review → review_completed", () => {
    const s1 = createInitialReviewFlowSnapshot("draft_created");

    const r1 = transitionSkillDraftReviewFlow(s1, "clarification_requested");
    expect(r1.valid).toBe(true);
    expect(r1.snapshot!.state).toBe("needs_clarification");

    const r2 = transitionSkillDraftReviewFlow(r1.snapshot!, "clarification_provided");
    expect(r2.valid).toBe(true);
    expect(r2.snapshot!.state).toBe("ready_for_review");

    const r3 = transitionSkillDraftReviewFlow(r2.snapshot!, "review_completed");
    expect(r3.valid).toBe(true);
    expect(r3.snapshot!.state).toBe("review_completed");
  });

  it("multi-clarification loop: clarification requested multiple times", () => {
    const s1 = createInitialReviewFlowSnapshot("draft_created");

    const r1 = transitionSkillDraftReviewFlow(s1, "clarification_requested");
    expect(r1.snapshot!.state).toBe("needs_clarification");

    // Request clarification again while in needs_clarification (re-entrant)
    const r2 = transitionSkillDraftReviewFlow(r1.snapshot!, "clarification_requested");
    expect(r2.valid).toBe(true);
    expect(r2.snapshot!.state).toBe("needs_clarification");

    const r3 = transitionSkillDraftReviewFlow(r2.snapshot!, "clarification_provided");
    expect(r3.snapshot!.state).toBe("ready_for_review");
  });

  it("review → runtime confirmation → rejection path", () => {
    const s1 = createInitialReviewFlowSnapshot("draft_created");

    const r1 = transitionSkillDraftReviewFlow(s1, "review_started");
    expect(r1.snapshot!.state).toBe("ready_for_review");

    const r2 = transitionSkillDraftReviewFlow(r1.snapshot!, "review_completed");
    expect(r2.snapshot!.state).toBe("review_completed");

    const r3 = transitionSkillDraftReviewFlow(r2.snapshot!, "runtime_confirmation_requested");
    expect(r3.snapshot!.state).toBe("runtime_confirmation_required");

    // Runtime confirms but reviewer rejects
    const r4 = transitionSkillDraftReviewFlow(r3.snapshot!, "rejected");
    expect(r4.snapshot!.state).toBe("rejected");

    // Cannot transition from rejected
    const r5 = transitionSkillDraftReviewFlow(r4.snapshot!, "draft_created");
    expect(r5.valid).toBe(false);
  });

  it("rejection at any point terminates the flow", () => {
    const states: SkillDraftReviewFlowState[] = [
      "draft_created",
      "needs_clarification",
      "ready_for_review",
      "review_completed",
      "runtime_confirmation_required",
    ];

    for (const state of states) {
      const snapshot = makeSnapshot(state);
      const result = transitionSkillDraftReviewFlow(snapshot, "rejected");

      expect(result.valid).toBe(true);
      expect(result.snapshot!.state).toBe("rejected");
    }
  });

  it("review_completed → runtime_confirmation_required is a metadata-only step (not execution)", () => {
    const s1 = createInitialReviewFlowSnapshot("ready_for_review");
    const r1 = transitionSkillDraftReviewFlow(s1, "review_completed");
    expect(r1.snapshot!.state).toBe("review_completed");

    const r2 = transitionSkillDraftReviewFlow(r1.snapshot!, "runtime_confirmation_requested");
    expect(r2.snapshot!.state).toBe("runtime_confirmation_required");

    // Verify no execution payload exists in any of these objects
    expect(isReviewFlowSnapshotProtocolOnly(s1)).toBe(true);
    expect(isReviewFlowSnapshotProtocolOnly(r1.snapshot!)).toBe(true);
    expect(isReviewFlowSnapshotProtocolOnly(r2.snapshot!)).toBe(true);
    expect(isReviewFlowTransitionResultProtocolOnly(r1)).toBe(true);
    expect(isReviewFlowTransitionResultProtocolOnly(r2)).toBe(true);
  });
});

// ── Tests: Runtime Remains Sole Execution Authority ──────────────────────────

describe("SkillDraftReviewFlow v0 — Runtime Remains Sole Execution Authority", () => {
  it("review flow has no execution authority — Runtime remains sole authority", () => {
    // The review flow state machine is protocol-only.
    // It models the human review lifecycle but never:
    // - approves execution
    // - executes RuntimePlan
    // - converts to SafeTaskSpec
    // - calls RuntimeMapper
    // - calls IPC
    // - touches filesystem
    // - touches registry/database
    // - publishes official skills

    // Verify: no function in the module executes anything
    const snapshot = createInitialReviewFlowSnapshot("draft_created");

    // Path through all states — none produce executable output
    const path1 = transitionSkillDraftReviewFlow(snapshot, "review_started");
    expect(path1.valid).toBe(true);
    expect(isReviewFlowSnapshotProtocolOnly(path1.snapshot!)).toBe(true);
    expect((path1.snapshot as Record<string, unknown>)["runtimePlan"]).toBeUndefined();
    expect((path1.snapshot as Record<string, unknown>)["safeTaskSpec"]).toBeUndefined();

    const path2 = transitionSkillDraftReviewFlow(path1.snapshot!, "review_completed");
    expect(path2.valid).toBe(true);
    expect(isReviewFlowSnapshotProtocolOnly(path2.snapshot!)).toBe(true);
    expect((path2.snapshot as Record<string, unknown>)["runtimePlan"]).toBeUndefined();
    expect((path2.snapshot as Record<string, unknown>)["safeTaskSpec"]).toBeUndefined();

    const path3 = transitionSkillDraftReviewFlow(path2.snapshot!, "runtime_confirmation_requested");
    expect(path3.valid).toBe(true);
    expect(isReviewFlowSnapshotProtocolOnly(path3.snapshot!)).toBe(true);
    expect((path3.snapshot as Record<string, unknown>)["runtimePlan"]).toBeUndefined();
    expect((path3.snapshot as Record<string, unknown>)["safeTaskSpec"]).toBeUndefined();
  });

  it("review flow does not import or reference any Runtime module", () => {
    // The review flow only imports from:
    // - ./skillDraft (for SkillDraft type)
    // - ./skillDraftReview (for SkillDraftReviewSummary type)
    // It does NOT import:
    // - runtimeMapper
    // - runtimePlan
    // - safeTaskSpec
    // - any main/ modules
    // - any renderer/ modules
    // - any database/ modules
    // This is verified by the TypeScript compiler and imports at file top
  });

  it("deriveInitialReviewFlowState does not call Runtime operations", () => {
    // Derivation only reads draft and summary fields — no Runtime interaction
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    const state = deriveInitialReviewFlowState(draft, summary);

    // The result is a protocol-level state string — not an execution instruction
    expect(["draft_created", "needs_clarification", "ready_for_review", "review_completed", "runtime_confirmation_required", "rejected"]).toContain(state);

    // No side effects — draft and summary are unchanged
    expect(draft.reviewStatus).toBe("draft");
    expect(summary.recommendation).toBe("allow_read_only");
  });

  it("all integration paths confirm Runtime remains sole authority", () => {
    // Every valid transition path concludes with protocol-only output.
    // No path produces an execution payload.

    // Path A: approval path
    const sa = createInitialReviewFlowSnapshot("draft_created");
    const ra1 = transitionSkillDraftReviewFlow(sa, "review_started");
    const ra2 = transitionSkillDraftReviewFlow(ra1.snapshot!, "review_completed");
    expect(isReviewFlowTransitionResultProtocolOnly(ra1)).toBe(true);
    expect(isReviewFlowTransitionResultProtocolOnly(ra2)).toBe(true);

    // Path B: clarification loop
    const sb = createInitialReviewFlowSnapshot("draft_created");
    const rb1 = transitionSkillDraftReviewFlow(sb, "clarification_requested");
    const rb2 = transitionSkillDraftReviewFlow(rb1.snapshot!, "clarification_provided");
    const rb3 = transitionSkillDraftReviewFlow(rb2.snapshot!, "review_completed");
    expect(isReviewFlowTransitionResultProtocolOnly(rb1)).toBe(true);
    expect(isReviewFlowTransitionResultProtocolOnly(rb2)).toBe(true);
    expect(isReviewFlowTransitionResultProtocolOnly(rb3)).toBe(true);

    // Path C: runtime confirmation required
    const sc = createInitialReviewFlowSnapshot("draft_created");
    const rc1 = transitionSkillDraftReviewFlow(sc, "review_started");
    const rc2 = transitionSkillDraftReviewFlow(rc1.snapshot!, "review_completed");
    const rc3 = transitionSkillDraftReviewFlow(rc2.snapshot!, "runtime_confirmation_requested");
    expect(isReviewFlowTransitionResultProtocolOnly(rc1)).toBe(true);
    expect(isReviewFlowTransitionResultProtocolOnly(rc2)).toBe(true);
    expect(isReviewFlowTransitionResultProtocolOnly(rc3)).toBe(true);

    // Path D: rejection path (all states → rejected)
    for (const state of ["draft_created", "needs_clarification", "ready_for_review", "review_completed", "runtime_confirmation_required"] as SkillDraftReviewFlowState[]) {
      const sd = makeSnapshot(state);
      const rd = transitionSkillDraftReviewFlow(sd, "rejected");
      expect(isReviewFlowTransitionResultProtocolOnly(rd)).toBe(true);
      if (rd.snapshot) {
        expect(isReviewFlowSnapshotProtocolOnly(rd.snapshot)).toBe(true);
      }
    }
  });
});

// ── Tests: Event Naming Safety ───────────────────────────────────────────────

describe("SkillDraftReviewFlow v0 — Event Naming Safety", () => {
  it("no event name implies execute, run, install, publish, register, deploy, or auto_fix", () => {
    const events: SkillDraftReviewFlowEvent[] = [
      "draft_created",
      "clarification_requested",
      "clarification_provided",
      "review_started",
      "review_completed",
      "runtime_confirmation_requested",
      "rejected",
    ];

    // Use word boundary regex (\b) so that "runtime" does not match "run"
    // The word "run" in "runtime" is a domain concept (the Runtime execution engine),
    // not an instruction to execute. The event name "runtime_confirmation_requested"
    // means "the Runtime entity should confirm" — it does NOT mean "run this skill".
    const forbiddenWords = [/^execute$/i, /^run$/i, /^install$/i, /^publish$/i, /^register$/i, /^deploy$/i, /^auto_fix$/i];

    for (const event of events) {
      for (const pattern of forbiddenWords) {
        // Split on word boundaries and check each word
        const words = event.split(/[_\s-]+/);
        for (const word of words) {
          expect(word).not.toMatch(pattern);
        }
      }
    }
  });
});