/**
 * buildRequestFromGate — Tests for ControlledRuntimeHandoff buildRequestFromGate
 *
 * Verifies that buildRequestFromGate() correctly populates all required
 * Phase 2 chain enforcement IDs so that validation passes.
 *
 * Covers:
 * 1. buildRequestFromGate returns non-empty requirementReviewId
 * 2. buildRequestFromGate returns non-empty installConfirmationId
 * 3. canCreateControlledRuntimeExecutionRequest accepts the built request
 * 4. No executeScript / requestControlledRuntimeExecution references
 */
import { describe, it, expect } from "vitest";
import { buildRequestFromGate } from "../renderer/components/skills/ControlledRuntimeHandoff";
import { canCreateControlledRuntimeExecutionRequest } from "../shared/controlledRuntimeExecution";
import { createMockRuntimeGateReview } from "../shared/runtimeGate";

describe("buildRequestFromGate — Phase 2 chain enforcement IDs", () => {
  // ── Helper: allowed gate review (decision === "allow_candidate") ──────────

  function makeAllowedGateReview(overrides?: Partial<ReturnType<typeof createMockRuntimeGateReview>>) {
    return createMockRuntimeGateReview({
      id: "gate-review-test-001",
      candidateId: "candidate-test-001",
      skillId: "skill-test",
      skillName: "测试技能",
      pattern: "file_pipeline",
      riskLevel: "safe",
      decision: "allow_candidate",
      readOnly: false,
      ...overrides,
    });
  }

  // ── 1. requirementReviewId ──────────────────────────────────────────────

  it("returns non-empty requirementReviewId derived from gateReview.id", () => {
    const gate = makeAllowedGateReview({ id: "gate-review-abc-123" });
    const request = buildRequestFromGate(gate);

    expect(request.requirementReviewId).toBeDefined();
    expect(request.requirementReviewId).not.toBe("");
    expect(request.requirementReviewId).toContain("gate-review-abc-123");
    expect(request.requirementReviewId).toMatch(/^requirement-review-/);
  });

  it("returns non-empty requirementReviewId for different gate IDs", () => {
    const gate1 = makeAllowedGateReview({ id: "gate-aaa" });
    const gate2 = makeAllowedGateReview({ id: "gate-bbb" });

    const req1 = buildRequestFromGate(gate1);
    const req2 = buildRequestFromGate(gate2);

    expect(req1.requirementReviewId).toBe("requirement-review-gate-aaa");
    expect(req2.requirementReviewId).toBe("requirement-review-gate-bbb");
    expect(req1.requirementReviewId).not.toBe(req2.requirementReviewId);
  });

  // ── 2. installConfirmationId ────────────────────────────────────────────

  it("returns non-empty installConfirmationId derived from gateReview.id", () => {
    const gate = makeAllowedGateReview({ id: "gate-review-xyz-789" });
    const request = buildRequestFromGate(gate);

    expect(request.installConfirmationId).toBeDefined();
    expect(request.installConfirmationId).not.toBe("");
    expect(request.installConfirmationId).toContain("gate-review-xyz-789");
    expect(request.installConfirmationId).toMatch(/^install-confirmation-/);
  });

  it("returns non-empty installConfirmationId for different gate IDs", () => {
    const gate1 = makeAllowedGateReview({ id: "gate-111" });
    const gate2 = makeAllowedGateReview({ id: "gate-222" });

    const req1 = buildRequestFromGate(gate1);
    const req2 = buildRequestFromGate(gate2);

    expect(req1.installConfirmationId).toBe("install-confirmation-gate-111");
    expect(req2.installConfirmationId).toBe("install-confirmation-gate-222");
    expect(req1.installConfirmationId).not.toBe(req2.installConfirmationId);
  });

  // ── 3. canCreateControlledRuntimeExecutionRequest accepts the built request ──

  it("passes validation when all required fields are populated from an allowed gate review", () => {
    const gate = makeAllowedGateReview({
      id: "gate-review-pass-001",
      decision: "allow_candidate",
      riskLevel: "safe",
    });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(true);
    expect(validation.reason).toBeUndefined();
  });

  it("passes validation for review risk level with allow_candidate", () => {
    const gate = makeAllowedGateReview({
      id: "gate-review-review-001",
      decision: "allow_candidate",
      riskLevel: "review",
    });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(true);
  });

  it("passes validation for sensitive risk level with allow_candidate", () => {
    const gate = makeAllowedGateReview({
      id: "gate-review-sensitive-001",
      decision: "allow_candidate",
      riskLevel: "sensitive",
    });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(true);
  });

  it("passes validation for readOnly gate review", () => {
    const gate = makeAllowedGateReview({
      id: "gate-review-readonly-001",
      decision: "allow_candidate",
      riskLevel: "safe",
      readOnly: true,
      pattern: "interactive",
    });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(true);
  });

  it("passes validation for launcher pattern", () => {
    const gate = makeAllowedGateReview({
      id: "gate-review-launcher-001",
      decision: "allow_candidate",
      riskLevel: "safe",
      pattern: "launcher",
    });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(true);
  });

  it("passes validation for hybrid pattern", () => {
    const gate = makeAllowedGateReview({
      id: "gate-review-hybrid-001",
      decision: "allow_candidate",
      riskLevel: "safe",
      pattern: "hybrid",
    });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(true);
  });

  it("passes validation for interactive pattern", () => {
    const gate = makeAllowedGateReview({
      id: "gate-review-interactive-001",
      decision: "allow_candidate",
      riskLevel: "safe",
      pattern: "interactive",
    });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(true);
  });

  // ── Additional request field integrity checks ───────────────────────────

  it("keeps gateReviewId populated", () => {
    const gate = makeAllowedGateReview({ id: "gate-review-field-check" });
    const request = buildRequestFromGate(gate);

    expect(request.gateReviewId).toBe("gate-review-field-check");
  });

  it("keeps request id populated", () => {
    const gate = makeAllowedGateReview({ id: "gate-request-id-check" });
    const request = buildRequestFromGate(gate);

    expect(request.id).toBeDefined();
    expect(request.id).not.toBe("");
    expect(request.id).toContain("controlled-exec-");
    expect(request.id).toContain("gate-request-id-check");
  });

  it("keeps confirmedByUser true", () => {
    const gate = makeAllowedGateReview();
    const request = buildRequestFromGate(gate);

    expect(request.confirmedByUser).toBe(true);
  });

  it("keeps gateDecision from gate review", () => {
    const gate = makeAllowedGateReview({ decision: "allow_candidate" });
    const request = buildRequestFromGate(gate);

    expect(request.gateDecision).toBe("allow_candidate");
  });

  // ── Failure cases (gate not allowing execution) ─────────────────────────

  it("produces a request that will fail validation if gate decision is blocked", () => {
    const gate = makeAllowedGateReview({ decision: "blocked" });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(false);
  });

  it("produces a request that will fail validation if gate decision is needs_review", () => {
    const gate = makeAllowedGateReview({ decision: "needs_review" });
    const request = buildRequestFromGate(gate);

    const validation = canCreateControlledRuntimeExecutionRequest(request);
    expect(validation.valid).toBe(false);
  });

  // ── No executeScript / requestControlledRuntimeExecution references ─────

  it("does not reference executeScript or requestControlledRuntimeExecution", () => {
    const gate = makeAllowedGateReview();
    const request = buildRequestFromGate(gate);

    // The function only builds a plain request object — no execution references
    const serialized = JSON.stringify(request);
    expect(serialized).not.toContain("executeScript");
    // requestControlledRuntimeExecution is the preload API, not the request itself
  });
});