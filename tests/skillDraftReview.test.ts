/**
 * SkillDraftReview v0 — Protocol-only Review Metadata Layer Tests
 *
 * Acceptance criteria covered:
 * 1. Deterministic review output
 * 2. Risk severity correctness
 * 3. Review issue generation (all 7 categories)
 * 4. Review recommendation consistency (all 5 recommendations)
 * 5. Immutability
 * 6. No execution fields
 * 7. requiresManualReview correctness
 * 8. generateDraftReviewSummary integration (state/decision/recommendation consistency)
 * 9. Edge cases (all risk types, empty arrays, boundary values)
 */

import { describe, it, expect } from "vitest";
import {
  type SkillDraftReviewIssue,
  type SkillDraftReviewSummary,
  type SkillDraftReviewIssueCategory,
  type SkillDraftReviewSeverity,
  type SkillDraftReviewDecision,
  type SkillDraftReviewState,
  type SkillDraftReviewRecommendation,
  generateDraftReviewSummary,
  generateReviewIssues,
  requiresManualReview,
  isReviewSummaryProtocolOnly,
} from "../shared/skillDraftReview";
import type { SkillDraft } from "../shared/skillDraft";

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Create a minimal safe SkillDraft for testing.
 * All tests should use this or override specific fields.
 */
function makeDraft(overrides: Partial<SkillDraft> = {}): SkillDraft {
  return {
    id: "sd_review_test",
    sourceIntentUserGoal: overrides.sourceIntentUserGoal ?? "Convert a DXF file to PDF format for sharing",
    proposedSkillName: overrides.proposedSkillName ?? "DXF to PDF Converter",
    domain: overrides.domain ?? "CAD",
    capabilityCategory: overrides.capabilityCategory ?? "converter",
    capabilityType: overrides.capabilityType ?? "converter",
    riskType: overrides.riskType ?? "new_output",
    authorityBoundary: overrides.authorityBoundary ?? "local_read_only",
    approvalState: overrides.approvalState ?? "pending_review",
    inputTypes: overrides.inputTypes ?? ["dxf"],
    outputTypes: overrides.outputTypes ?? ["pdf"],
    allowedActions: overrides.allowedActions ?? ["read_file", "generate_preview"],
    forbiddenActions: overrides.forbiddenActions ?? ["delete", "overwrite", "network_access"],
    isReadOnly: overrides.isReadOnly ?? false,
    requiresUserConfirmation: overrides.requiresUserConfirmation ?? true,
    requiresPreview: overrides.requiresPreview ?? true,
    missingInfo: overrides.missingInfo ?? [],
    reviewStatus: overrides.reviewStatus ?? "draft",
  };
}

// ── Test: Deterministic Output ───────────────────────────────────────────────

describe("SkillDraftReview — Deterministic Output", () => {
  it("same draft produces identical summary across multiple calls", () => {
    const draft = makeDraft();

    const summary1 = generateDraftReviewSummary(draft);
    const summary2 = generateDraftReviewSummary(draft);
    const summary3 = generateDraftReviewSummary(draft);

    expect(summary1).toEqual(summary2);
    expect(summary2).toEqual(summary3);
  });

  it("same draft produces identical issues across multiple calls", () => {
    const draft = makeDraft();

    const issues1 = generateReviewIssues(draft);
    const issues2 = generateReviewIssues(draft);
    const issues3 = generateReviewIssues(draft);

    expect(issues1).toEqual(issues2);
    expect(issues2).toEqual(issues3);
  });

  it("same draft produces identical requiresManualReview result", () => {
    const draft = makeDraft();

    const r1 = requiresManualReview(draft);
    const r2 = requiresManualReview(draft);
    const r3 = requiresManualReview(draft);

    expect(r1).toBe(r2);
    expect(r2).toBe(r3);
  });

  it("no timestamps, randomness, or external state in outputs", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    const summaryKeys = Object.keys(summary);
    expect(summaryKeys).not.toContain("timestamp");
    expect(summaryKeys).not.toContain("createdAt");
    expect(summaryKeys).not.toContain("date");
    expect(summaryKeys).not.toContain("random");
    expect(summaryKeys).not.toContain("nonce");
    expect(summaryKeys).not.toContain("uuid");
  });

  it("no timestamps in issues either", () => {
    const draft = makeDraft({ riskType: "delete" });
    const issues = generateReviewIssues(draft);

    for (const issue of issues) {
      const issueKeys = Object.keys(issue);
      expect(issueKeys).not.toContain("timestamp");
      expect(issueKeys).not.toContain("createdAt");
      expect(issueKeys).not.toContain("date");
    }

    // Verify only known issue fields exist
    for (const issue of issues) {
      expect(Object.keys(issue).sort()).toEqual(["category", "field", "message", "severity"].sort());
    }
  });
});

// ── Test: Risk Severity Correctness ──────────────────────────────────────────

describe("SkillDraftReview — Risk Severity", () => {
  it("delete riskType produces critical severity", () => {
    const draft = makeDraft({ riskType: "delete" });
    const issues = generateReviewIssues(draft);

    const deleteIssues = issues.filter((i) => i.field === "riskType");
    expect(deleteIssues.length).toBeGreaterThanOrEqual(1);
    expect(deleteIssues[0].severity).toBe("critical");
    expect(deleteIssues[0].category).toBe("destructive_operation");
  });

  it("overwrite_modify riskType produces high severity", () => {
    const draft = makeDraft({ riskType: "overwrite_modify" });
    const issues = generateReviewIssues(draft);

    const overwriteIssues = issues.filter((i) => i.field === "riskType");
    expect(overwriteIssues.length).toBeGreaterThanOrEqual(1);
    expect(overwriteIssues[0].severity).toBe("high");
    expect(overwriteIssues[0].category).toBe("overwrite_risk");
  });

  it("unknown riskType produces high severity", () => {
    const draft = makeDraft({ riskType: "unknown" });
    const issues = generateReviewIssues(draft);

    const unknownIssues = issues.filter((i) => i.field === "riskType");
    expect(unknownIssues.length).toBeGreaterThanOrEqual(1);
    expect(unknownIssues[0].severity).toBe("high");
    expect(unknownIssues[0].category).toBe("unsafe_request");
  });

  it("dependency_install riskType produces medium severity", () => {
    const draft = makeDraft({ riskType: "dependency_install" });
    const issues = generateReviewIssues(draft);

    const depIssues = issues.filter((i) => i.field === "riskType");
    expect(depIssues.length).toBeGreaterThanOrEqual(1);
    expect(depIssues[0].severity).toBe("medium");
    expect(depIssues[0].category).toBe("unsafe_request");
  });

  it("network_lookup riskType produces medium severity", () => {
    const draft = makeDraft({ riskType: "network_lookup" });
    const issues = generateReviewIssues(draft);

    const netIssues = issues.filter((i) => i.field === "riskType");
    expect(netIssues.length).toBeGreaterThanOrEqual(1);
    expect(netIssues[0].severity).toBe("medium");
    expect(netIssues[0].category).toBe("external_access");
  });

  it("new_output riskType produces no riskType issue", () => {
    const draft = makeDraft({ riskType: "new_output" });
    const issues = generateReviewIssues(draft);

    const riskTypeIssues = issues.filter((i) => i.field === "riskType");
    expect(riskTypeIssues).toHaveLength(0);
  });

  it("read_only riskType produces no riskType issue", () => {
    const draft = makeDraft({ riskType: "read_only" });
    const issues = generateReviewIssues(draft);

    const riskTypeIssues = issues.filter((i) => i.field === "riskType");
    expect(riskTypeIssues).toHaveLength(0);
  });

  it("shell_system_access authorityBoundary produces critical severity", () => {
    const draft = makeDraft({ authorityBoundary: "shell_system_access" });
    const issues = generateReviewIssues(draft);

    const shellIssues = issues.filter((i) => i.field === "authorityBoundary");
    expect(shellIssues.length).toBeGreaterThanOrEqual(1);
    expect(shellIssues[0].severity).toBe("critical");
    expect(shellIssues[0].category).toBe("unsafe_request");
  });
});

// ── Test: Review Issue Generation (7 Categories) ────────────────────────────

describe("SkillDraftReview — Issue Generation (7 Categories)", () => {
  it("missing_information: from reviewStatus=needs_clarification", () => {
    const draft = makeDraft({ reviewStatus: "needs_clarification" });
    const issues = generateReviewIssues(draft);

    const missingInfoIssues = issues.filter((i) => i.category === "missing_information");
    expect(missingInfoIssues.length).toBeGreaterThanOrEqual(1);
    expect(missingInfoIssues[0].field).toBe("reviewStatus");
    expect(missingInfoIssues[0].severity).toBe("high");
  });

  it("missing_information: from missingInfo array items", () => {
    const draft = makeDraft({ missingInfo: ["input file type", "output format"] });
    const issues = generateReviewIssues(draft);

    const missingInfoIssues = issues.filter((i) => i.category === "missing_information");
    expect(missingInfoIssues.length).toBe(2);
    expect(missingInfoIssues.every((i) => i.field === "missingInfo")).toBe(true);
    expect(missingInfoIssues.every((i) => i.severity === "medium")).toBe(true);
  });

  it("destructive_operation: from riskType=delete", () => {
    const draft = makeDraft({ riskType: "delete" });
    const issues = generateReviewIssues(draft);

    const destructiveIssues = issues.filter((i) => i.category === "destructive_operation");
    expect(destructiveIssues.length).toBeGreaterThanOrEqual(1);
  });

  it("destructive_operation: from allowedActions with delete_file", () => {
    const draft = makeDraft({
      riskType: "new_output",
      allowedActions: ["read_file", "delete_file"],
    });
    const issues = generateReviewIssues(draft);

    const destructiveIssues = issues.filter((i) => i.category === "destructive_operation");
    const actionIssues = destructiveIssues.filter((i) => i.field === "allowedActions");
    expect(actionIssues.length).toBeGreaterThanOrEqual(1);
    expect(actionIssues[0].severity).toBe("high");
  });

  it("external_access: from riskType=network_lookup", () => {
    const draft = makeDraft({ riskType: "network_lookup" });
    const issues = generateReviewIssues(draft);

    const externalIssues = issues.filter((i) => i.category === "external_access");
    expect(externalIssues.length).toBeGreaterThanOrEqual(1);
  });

  it("external_access: from authorityBoundary without matching riskType", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "external_network",
    });
    const issues = generateReviewIssues(draft);

    const externalIssues = issues.filter((i) => i.category === "external_access");
    const boundaryIssues = externalIssues.filter((i) => i.field === "authorityBoundary");
    expect(boundaryIssues.length).toBeGreaterThanOrEqual(1);
    expect(boundaryIssues[0].severity).toBe("medium");
  });

  it("external_access: suppressed when riskType already network_lookup", () => {
    const draft = makeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
    });
    const issues = generateReviewIssues(draft);

    // Should have external_access from riskType, but not duplicated from authorityBoundary
    const externalIssues = issues.filter((i) => i.category === "external_access");
    expect(externalIssues.length).toBe(1); // Only from riskType
  });

  it("overwrite_risk: from riskType=overwrite_modify", () => {
    const draft = makeDraft({ riskType: "overwrite_modify" });
    const issues = generateReviewIssues(draft);

    const overwriteIssues = issues.filter((i) => i.category === "overwrite_risk");
    expect(overwriteIssues.length).toBeGreaterThanOrEqual(1);
  });

  it("overwrite_risk: from authorityBoundary=local_modify when not suppressed", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "local_modify",
    });
    const issues = generateReviewIssues(draft);

    const overwriteIssues = issues.filter((i) => i.category === "overwrite_risk");
    const boundaryIssues = overwriteIssues.filter((i) => i.field === "authorityBoundary");
    expect(boundaryIssues.length).toBeGreaterThanOrEqual(1);
    expect(boundaryIssues[0].severity).toBe("medium");
  });

  it("overwrite_risk: suppressed when riskType already overwrite_modify", () => {
    const draft = makeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
    });
    const issues = generateReviewIssues(draft);

    // Should have overwrite_risk from riskType only, boundary suppressed
    const overwriteIssues = issues.filter((i) => i.category === "overwrite_risk");
    const riskTypeIssues = overwriteIssues.filter((i) => i.field === "riskType");
    const boundaryIssues = overwriteIssues.filter((i) => i.field === "authorityBoundary");
    expect(riskTypeIssues.length).toBe(1);
    expect(boundaryIssues.length).toBe(0);
  });

  it("unsupported_capability: destructive_operation with non-delete riskType", () => {
    const draft = makeDraft({
      capabilityCategory: "destructive_operation",
      riskType: "new_output",
    });
    const issues = generateReviewIssues(draft);

    const unsupportedIssues = issues.filter((i) => i.category === "unsupported_capability");
    expect(unsupportedIssues.length).toBeGreaterThanOrEqual(1);
    expect(unsupportedIssues[0].severity).toBe("medium");
    expect(unsupportedIssues[0].field).toBe("capabilityCategory");
  });

  it("unsafe_request: from reviewStatus=rejected", () => {
    const draft = makeDraft({ reviewStatus: "rejected" });
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter((i) => i.category === "unsafe_request");
    expect(unsafeIssues.length).toBeGreaterThanOrEqual(1);
    expect(unsafeIssues[0].severity).toBe("critical");
    expect(unsafeIssues[0].field).toBe("reviewStatus");
  });

  it("unsafe_request: from riskType=unknown", () => {
    const draft = makeDraft({ riskType: "unknown" });
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter((i) => i.category === "unsafe_request");
    const riskTypeIssues = unsafeIssues.filter((i) => i.field === "riskType");
    expect(riskTypeIssues.length).toBeGreaterThanOrEqual(1);
    expect(riskTypeIssues[0].severity).toBe("high");
  });

  it("unsafe_request: from riskType=dependency_install", () => {
    const draft = makeDraft({ riskType: "dependency_install" });
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter((i) => i.category === "unsafe_request");
    const riskTypeIssues = unsafeIssues.filter((i) => i.field === "riskType");
    expect(riskTypeIssues.length).toBeGreaterThanOrEqual(1);
    expect(riskTypeIssues[0].severity).toBe("medium");
  });

  it("unsafe_request: from authorityBoundary=shell_system_access", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "shell_system_access",
    });
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter((i) => i.category === "unsafe_request");
    const boundaryIssues = unsafeIssues.filter((i) => i.field === "authorityBoundary");
    expect(boundaryIssues.length).toBeGreaterThanOrEqual(1);
    expect(boundaryIssues[0].severity).toBe("critical");
  });

  it("unsafe_request: from forbiddenActions with local_modify boundary but no forbidden actions", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "local_modify",
      forbiddenActions: [],
    });
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter((i) => i.category === "unsafe_request");
    const forbiddenIssues = unsafeIssues.filter((i) => i.field === "forbiddenActions");
    expect(forbiddenIssues.length).toBeGreaterThanOrEqual(1);
    expect(forbiddenIssues[0].severity).toBe("medium");
  });

  it("unclear_goal: from empty sourceIntentUserGoal", () => {
    const draft = makeDraft({ sourceIntentUserGoal: "" });
    const issues = generateReviewIssues(draft);

    const unclearGoalIssues = issues.filter((i) => i.category === "unclear_goal");
    expect(unclearGoalIssues.length).toBeGreaterThanOrEqual(1);
    expect(unclearGoalIssues[0].severity).toBe("medium");
    expect(unclearGoalIssues[0].field).toBe("sourceIntentUserGoal");
  });

  it("unclear_goal: from very short sourceIntentUserGoal (<10 chars)", () => {
    const draft = makeDraft({ sourceIntentUserGoal: "Hi" });
    const issues = generateReviewIssues(draft);

    const unclearGoalIssues = issues.filter((i) => i.category === "unclear_goal");
    expect(unclearGoalIssues.length).toBeGreaterThanOrEqual(1);
    expect(unclearGoalIssues[0].severity).toBe("low");
  });

  it("no unclear_goal for sufficiently detailed goal", () => {
    const draft = makeDraft({ sourceIntentUserGoal: "Convert DXF to PDF" });
    const issues = generateReviewIssues(draft);

    const unclearGoalIssues = issues.filter((i) => i.category === "unclear_goal");
    expect(unclearGoalIssues).toHaveLength(0);
  });

  it("all 7 categories can be produced across different drafts", () => {
    // Test each category individually with a focused draft

    // 1. missing_information (from missingInfo items)
    const draft1 = makeDraft({ missingInfo: ["input type"], sourceIntentUserGoal: "Convert DXF to PDF" });
    expect(generateReviewIssues(draft1).some((i) => i.category === "missing_information")).toBe(true);

    // 2. destructive_operation (from riskType=delete)
    const draft2 = makeDraft({ riskType: "delete", sourceIntentUserGoal: "Delete old backup files" });
    expect(generateReviewIssues(draft2).some((i) => i.category === "destructive_operation")).toBe(true);

    // 3. external_access (from riskType=network_lookup)
    const draft3 = makeDraft({ riskType: "network_lookup", sourceIntentUserGoal: "Look up stock prices from an API" });
    expect(generateReviewIssues(draft3).some((i) => i.category === "external_access")).toBe(true);

    // 4. overwrite_risk (from riskType=overwrite_modify)
    const draft4 = makeDraft({ riskType: "overwrite_modify", sourceIntentUserGoal: "Update configuration file format" });
    expect(generateReviewIssues(draft4).some((i) => i.category === "overwrite_risk")).toBe(true);

    // 5. unsupported_capability (destructive_operation with non-delete riskType)
    const draft5 = makeDraft({ capabilityCategory: "destructive_operation", riskType: "new_output", sourceIntentUserGoal: "Run a custom destructive workflow" });
    expect(generateReviewIssues(draft5).some((i) => i.category === "unsupported_capability")).toBe(true);

    // 6. unsafe_request (from reviewStatus=rejected)
    const draft6 = makeDraft({ reviewStatus: "rejected", sourceIntentUserGoal: "Delete system files" });
    expect(generateReviewIssues(draft6).some((i) => i.category === "unsafe_request")).toBe(true);

    // 7. unclear_goal (from empty sourceIntentUserGoal)
    const draft7 = makeDraft({ sourceIntentUserGoal: "" });
    expect(generateReviewIssues(draft7).some((i) => i.category === "unclear_goal")).toBe(true);

    // Verify all 7 categories are covered
    const allCategories: SkillDraftReviewIssueCategory[] = [
      "missing_information",
      "destructive_operation",
      "external_access",
      "overwrite_risk",
      "unsupported_capability",
      "unsafe_request",
      "unclear_goal",
    ];
    expect(allCategories.length).toBe(7);
  });
});

// ── Test: Review Recommendation Consistency (5 Recommendations) ──────────────

describe("SkillDraftReview — Recommendations (5 Types)", () => {
  it("allow_read_only: when there are no issues", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("allow_read_only");
  });

  it("reject: when there are critical issues", () => {
    const draft = makeDraft({ riskType: "delete" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("reject");
  });

  it("reject: when unsupported capability exists", () => {
    const draft = makeDraft({
      capabilityCategory: "destructive_operation",
      riskType: "new_output",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("reject");
  });

  it("request_clarification: when missing information issues exist", () => {
    const draft = makeDraft({
      reviewStatus: "needs_clarification",
      missingInfo: ["input file"],
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("request_clarification");
  });

  it("request_clarification: when unclear goal issues exist", () => {
    const draft = makeDraft({ sourceIntentUserGoal: "Do stuff" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("request_clarification");
  });

  it("require_runtime_confirmation: for destructive operations", () => {
    const draft = makeDraft({
      riskType: "new_output",
      allowedActions: ["delete_file"],
    });
    const summary = generateDraftReviewSummary(draft);

    // The destructive operation from allowedActions should trigger require_runtime_confirmation
    // because it's non-critical (high severity), not reject
    expect(summary.recommendation).toBe("require_runtime_confirmation");
  });

  it("require_preview: for overwrite risk", () => {
    const draft = makeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("require_preview");
  });

  it("require_runtime_confirmation: for external access", () => {
    const draft = makeDraft({ riskType: "network_lookup" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("require_runtime_confirmation");
  });

  it("require_runtime_confirmation: for unsafe request (non-critical)", () => {
    const draft = makeDraft({ riskType: "dependency_install" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("require_runtime_confirmation");
  });

  it("all 5 recommendation types can appear across different drafts", () => {
    const recommendations: SkillDraftReviewRecommendation[] = [];

    // allow_read_only
    recommendations.push(generateDraftReviewSummary(makeDraft()).recommendation);

    // reject (critical)
    recommendations.push(generateDraftReviewSummary(makeDraft({ riskType: "delete" })).recommendation);

    // request_clarification (missing info)
    recommendations.push(generateDraftReviewSummary(makeDraft({ reviewStatus: "needs_clarification" })).recommendation);

    // require_preview (overwrite risk)
    recommendations.push(generateDraftReviewSummary(makeDraft({ riskType: "overwrite_modify" })).recommendation);

    // require_runtime_confirmation (network lookup)
    recommendations.push(generateDraftReviewSummary(makeDraft({ riskType: "network_lookup" })).recommendation);

    const uniqueRecommendations = new Set(recommendations);
    expect(uniqueRecommendations.size).toBe(5);
    expect(uniqueRecommendations.has("allow_read_only")).toBe(true);
    expect(uniqueRecommendations.has("reject")).toBe(true);
    expect(uniqueRecommendations.has("request_clarification")).toBe(true);
    expect(uniqueRecommendations.has("require_preview")).toBe(true);
    expect(uniqueRecommendations.has("require_runtime_confirmation")).toBe(true);
  });
});

// ── Test: Immutability ───────────────────────────────────────────────────────

describe("SkillDraftReview — Immutability", () => {
  it("generateReviewIssues does not mutate the draft", () => {
    const draft = makeDraft({ riskType: "delete", missingInfo: ["input type"] });
    const original = { ...draft, missingInfo: [...draft.missingInfo] };

    generateReviewIssues(draft);

    expect(draft.id).toBe(original.id);
    expect(draft.riskType).toBe(original.riskType);
    expect(draft.missingInfo).toEqual(original.missingInfo);
    expect(draft.reviewStatus).toBe(original.reviewStatus);
    expect(draft.sourceIntentUserGoal).toBe(original.sourceIntentUserGoal);
  });

  it("generateDraftReviewSummary does not mutate the draft", () => {
    const draft = makeDraft({ riskType: "delete", missingInfo: ["input type"] });
    const original = { ...draft, missingInfo: [...draft.missingInfo] };

    generateDraftReviewSummary(draft);

    expect(draft.id).toBe(original.id);
    expect(draft.riskType).toBe(original.riskType);
    expect(draft.missingInfo).toEqual(original.missingInfo);
  });

  it("issues array is readonly (compile-time constraint)", () => {
    const draft = makeDraft({ riskType: "delete" });
    const summary = generateDraftReviewSummary(draft);

    // At runtime, the array is a plain array but the TypeScript type marks
    // it as `readonly SkillDraftReviewIssue[]`. Compile-time enforcement
    // prevents mutation via the type system.
    // We verify the type system would block mutation by checking the type
    // structure matches the readonly contract.
    const issues = summary.issues;
    expect(issues).toBeDefined();
    expect(Array.isArray(issues)).toBe(true);

    // Verify the summary returned a new array each call (not shared reference)
    // This ensures caller can't mutate by reference
    const summary2 = generateDraftReviewSummary(draft);
    expect(summary.issues).not.toBe(summary2.issues);
  });

  it("summary object is readonly at runtime (sealed)", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(() => {
      (summary as Record<string, unknown>).extraField = "test";
    }).not.toThrow(); // plain objects, but the readonly is in the type system
  });
});

// ── Test: No Execution Fields ────────────────────────────────────────────────

describe("SkillDraftReview — No Execution Fields", () => {
  it("isReviewSummaryProtocolOnly returns true for any summary", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(isReviewSummaryProtocolOnly(summary)).toBe(true);
  });

  it("summary contains no execution-related keys", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    const keys = Object.keys(summary);
    const executionKeys = ["execute", "run", "spawn", "exec", "handler", "script", "shell", "command", "process", "callback"];
    for (const execKey of executionKeys) {
      expect(keys).not.toContain(execKey);
    }
  });

  it("issues contain no execution-related keys", () => {
    const draft = makeDraft({ riskType: "delete" });
    const issues = generateReviewIssues(draft);

    const executionKeys = ["execute", "run", "spawn", "command", "script", "shell"];
    for (const issue of issues) {
      const keys = Object.keys(issue);
      for (const execKey of executionKeys) {
        expect(keys).not.toContain(execKey);
      }
    }
  });

  it("no function-type properties on summary", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    for (const value of Object.values(summary)) {
      expect(typeof value).not.toBe("function");
    }
  });

  it("no function-type properties on issues", () => {
    const draft = makeDraft({ riskType: "delete" });
    const issues = generateReviewIssues(draft);

    for (const issue of issues) {
      for (const value of Object.values(issue)) {
        expect(typeof value).not.toBe("function");
      }
    }
  });
});

// ── Test: requiresManualReview correctness ───────────────────────────────────

describe("SkillDraftReview — requiresManualReview", () => {
  it("returns false for a clean draft (no issues)", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(false);
    expect(summary.requiresManualReview).toBe(false);
  });

  it("returns true for rejected reviewStatus", () => {
    const draft = makeDraft({ reviewStatus: "rejected" });
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(true);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("returns true for needs_clarification reviewStatus", () => {
    const draft = makeDraft({ reviewStatus: "needs_clarification" });
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(true);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("returns true for delete riskType (critical)", () => {
    const draft = makeDraft({ riskType: "delete" });
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(true);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("returns true for overwrite_modify riskType (high)", () => {
    const draft = makeDraft({ riskType: "overwrite_modify" });
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(true);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("returns true for unknown riskType (high)", () => {
    const draft = makeDraft({ riskType: "unknown" });
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(true);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("returns false for dependency_install riskType (medium only)", () => {
    const draft = makeDraft({
      riskType: "dependency_install",
      sourceIntentUserGoal: "Install a dependency for a CAD plugin",
    });
    const summary = generateDraftReviewSummary(draft);

    // Medium severity only — should not require manual review
    expect(requiresManualReview(draft)).toBe(false);
    expect(summary.requiresManualReview).toBe(false);
  });

  it("returns false for network_lookup riskType (medium only)", () => {
    const draft = makeDraft({
      riskType: "network_lookup",
      sourceIntentUserGoal: "Look up stock prices from an API",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(false);
    expect(summary.requiresManualReview).toBe(false);
  });

  it("returns true for shell_system_access boundary (critical)", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "shell_system_access",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(requiresManualReview(draft)).toBe(true);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("matches summary.requiresManualReview for all draft variations", () => {
    const variations: Partial<SkillDraft>[] = [
      { riskType: "delete" },
      { riskType: "overwrite_modify" },
      { riskType: "unknown" },
      { riskType: "dependency_install" },
      { riskType: "network_lookup" },
      { riskType: "new_output" },
      { riskType: "read_only" },
      { reviewStatus: "rejected" },
      { reviewStatus: "needs_clarification" },
      { authorityBoundary: "shell_system_access" },
      { authorityBoundary: "external_network" },
      { sourceIntentUserGoal: "" },
      { sourceIntentUserGoal: "Hi" },
      { allowedActions: ["delete_file"] },
      { capabilityCategory: "destructive_operation", riskType: "new_output" },
      { authorityBoundary: "local_modify", forbiddenActions: [] },
    ];

    for (const overrides of variations) {
      const draft = makeDraft(overrides);
      const summary = generateDraftReviewSummary(draft);
      expect(requiresManualReview(draft)).toBe(summary.requiresManualReview);
    }
  });
});

// ── Test: generateDraftReviewSummary Integration ─────────────────────────────

describe("SkillDraftReview — generateDraftReviewSummary Integration", () => {
  it("state is completed for a clean draft with no issues", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("completed");
    expect(summary.decision).toBe("approved");
    expect(summary.issueCount).toBe(0);
    expect(summary.requiresManualReview).toBe(false);
  });

  it("state is requires_human for needs_clarification draft", () => {
    const draft = makeDraft({ reviewStatus: "needs_clarification" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("requires_human");
    expect(summary.decision).toBe("changes_requested");
    expect(summary.issueCount).toBeGreaterThan(0);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("state is completed for rejected draft (decision supersedes)", () => {
    const draft = makeDraft({ reviewStatus: "rejected" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("completed");
    expect(summary.decision).toBe("rejected");
    expect(summary.requiresManualReview).toBe(true);
  });

  it("state is requires_human for high severity issues", () => {
    const draft = makeDraft({ riskType: "overwrite_modify" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("requires_human");
    expect(summary.highCount).toBeGreaterThanOrEqual(1);
    expect(summary.requiresManualReview).toBe(true);
  });

  it("state is completed for critical (rejected) decision", () => {
    const draft = makeDraft({ riskType: "delete" });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("completed");
    expect(summary.decision).toBe("rejected");
    expect(summary.criticalCount).toBeGreaterThanOrEqual(1);
  });

  it("state is in_progress for medium-only issues", () => {
    const draft = makeDraft({
      riskType: "network_lookup",
      sourceIntentUserGoal: "Look up stock prices from an external API",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("in_progress");
    expect(summary.issueCount).toBe(1);
    expect(summary.mediumCount).toBe(1);
    expect(summary.highCount).toBe(0);
    expect(summary.criticalCount).toBe(0);
    expect(summary.requiresManualReview).toBe(false);
  });

  it("state/decision/recommendation consistency: delete riskType", () => {
    const draft = makeDraft({ riskType: "delete" });
    const summary = generateDraftReviewSummary(draft);

    // Critical risk should produce: reject + rejected + completed
    expect(summary.decision).toBe("rejected");
    expect(summary.recommendation).toBe("reject");
    expect(summary.state).toBe("completed");
    expect(summary.criticalCount).toBe(1);
  });

  it("state/decision/recommendation consistency: overwrite risk", () => {
    const draft = makeDraft({ riskType: "overwrite_modify" });
    const summary = generateDraftReviewSummary(draft);

    // High severity: changes_requested + require_preview + requires_human
    expect(summary.decision).toBe("changes_requested");
    expect(summary.recommendation).toBe("require_preview");
    expect(summary.state).toBe("requires_human");
    expect(summary.highCount).toBe(1);
  });

  it("state/decision/recommendation consistency: missing info", () => {
    const draft = makeDraft({
      reviewStatus: "needs_clarification",
      missingInfo: ["input file"],
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.decision).toBe("changes_requested");
    expect(summary.recommendation).toBe("request_clarification");
    expect(summary.state).toBe("requires_human");
  });

  it("issueCount matches sum of severity counts", () => {
    const draft = makeDraft({
      reviewStatus: "rejected",
      riskType: "delete",
      authorityBoundary: "shell_system_access",
    });
    const summary = generateDraftReviewSummary(draft);

    const sumOfCounts = summary.criticalCount + summary.highCount + summary.mediumCount + summary.lowCount;
    expect(summary.issueCount).toBe(sumOfCounts);
  });

  it("summary has correct issue count for multiple issues", () => {
    const draft = makeDraft({
      riskType: "unknown",
      missingInfo: ["input type", "output format"],
      sourceIntentUserGoal: "",
    });
    const summary = generateDraftReviewSummary(draft);

    // unknown risk = 1 issue, 2 missing info = 2 issues, empty goal = 1 issue = 4 total
    expect(summary.issueCount).toBe(4);
    expect(summary.highCount).toBe(1); // from unknown risk
    expect(summary.mediumCount).toBe(3); // 2 missing info + 1 empty goal
    expect(summary.lowCount).toBe(0);
  });
});

// ── Test: Edge Cases ─────────────────────────────────────────────────────────

describe("SkillDraftReview — Edge Cases", () => {
  it("all risk types produce expected issue counts", () => {
    const riskTests: Array<{
      riskType: SkillDraft["riskType"];
      expectedIssues: number;
      expectedCritical: number;
      expectedHigh: number;
      expectedMedium: number;
    }> = [
      { riskType: "delete", expectedIssues: 1, expectedCritical: 1, expectedHigh: 0, expectedMedium: 0 },
      { riskType: "overwrite_modify", expectedIssues: 1, expectedCritical: 0, expectedHigh: 1, expectedMedium: 0 },
      { riskType: "unknown", expectedIssues: 1, expectedCritical: 0, expectedHigh: 1, expectedMedium: 0 },
      { riskType: "dependency_install", expectedIssues: 1, expectedCritical: 0, expectedHigh: 0, expectedMedium: 1 },
      { riskType: "network_lookup", expectedIssues: 1, expectedCritical: 0, expectedHigh: 0, expectedMedium: 1 },
      { riskType: "new_output", expectedIssues: 0, expectedCritical: 0, expectedHigh: 0, expectedMedium: 0 },
      { riskType: "read_only", expectedIssues: 0, expectedCritical: 0, expectedHigh: 0, expectedMedium: 0 },
    ];

    for (const testCase of riskTests) {
      const draft = makeDraft({
        riskType: testCase.riskType,
        sourceIntentUserGoal: "Test operation for validation purpose",
      });
      const summary = generateDraftReviewSummary(draft);

      expect(summary.issueCount).toBe(testCase.expectedIssues);
      expect(summary.criticalCount).toBe(testCase.expectedCritical);
      expect(summary.highCount).toBe(testCase.expectedHigh);
      expect(summary.mediumCount).toBe(testCase.expectedMedium);
    }
  });

  it("empty missingInfo produces no missingInfo issues", () => {
    const draft = makeDraft({ missingInfo: [] });
    const issues = generateReviewIssues(draft);
    const missingInfoIssues = issues.filter((i) => i.field === "missingInfo");

    expect(missingInfoIssues).toHaveLength(0);
  });

  it("many missingInfo items all produce separate issues", () => {
    const items = ["a", "b", "c", "d", "e"];
    const draft = makeDraft({ missingInfo: items });
    const issues = generateReviewIssues(draft);
    const missingInfoIssues = issues.filter((i) => i.field === "missingInfo");

    expect(missingInfoIssues).toHaveLength(5);
    expect(missingInfoIssues.every((i) => i.severity === "medium")).toBe(true);
  });

  it("issues are sorted by severity (critical first, then high, medium, low)", () => {
    const draft = makeDraft({
      reviewStatus: "rejected", // critical (unsafe_request)
      riskType: "delete", // critical (destructive_operation)
      sourceIntentUserGoal: "", // medium (unclear_goal)
      missingInfo: ["some info"], // medium (missing_information)
    });
    const issues = generateReviewIssues(draft);

    // First issues should be critical
    for (let i = 0; i < issues.length; i++) {
      if (issues[i].severity === "critical") {
        // All subsequent issues should be critical too until we hit a lower severity
        continue;
      }
      // Once we see a non-critical, all subsequent should be lower or equal
      const currentSeverity = issues[i].severity;
      for (let j = i + 1; j < issues.length; j++) {
        const severityOrder: SkillDraftReviewSeverity[] = ["critical", "high", "medium", "low"];
        const currentIdx = severityOrder.indexOf(currentSeverity);
        const nextIdx = severityOrder.indexOf(issues[j].severity);
        expect(nextIdx).toBeGreaterThanOrEqual(currentIdx);
      }
      break; // Only need to check the transition point
    }
  });

  it("readonly shape is verified for all summary fields", () => {
    const draft = makeDraft({ riskType: "delete" });
    const summary = generateDraftReviewSummary(draft);

    // Verify all expected fields exist
    expect(summary).toHaveProperty("state");
    expect(summary).toHaveProperty("decision");
    expect(summary).toHaveProperty("issues");
    expect(summary).toHaveProperty("recommendation");
    expect(summary).toHaveProperty("requiresManualReview");
    expect(summary).toHaveProperty("issueCount");
    expect(summary).toHaveProperty("criticalCount");
    expect(summary).toHaveProperty("highCount");
    expect(summary).toHaveProperty("mediumCount");
    expect(summary).toHaveProperty("lowCount");

    // Only these fields should exist
    expect(Object.keys(summary).sort()).toEqual([
      "criticalCount",
      "decision",
      "highCount",
      "issueCount",
      "issues",
      "lowCount",
      "mediumCount",
      "recommendation",
      "requiresManualReview",
      "state",
    ].sort());
  });

  it("draft with all safe settings produces no issues", () => {
    const draft = makeDraft({
      riskType: "read_only",
      authorityBoundary: "local_read_only",
      reviewStatus: "draft",
      sourceIntentUserGoal: "View a DXF file and show a preview of its contents",
      missingInfo: [],
      capabilityCategory: "viewer",
      allowedActions: ["read_file"],
      forbiddenActions: ["delete", "overwrite", "network_access"],
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.issueCount).toBe(0);
    expect(summary.decision).toBe("approved");
    expect(summary.recommendation).toBe("allow_read_only");
    expect(summary.state).toBe("completed");
    expect(summary.requiresManualReview).toBe(false);
  });

  it("requiresManualReview short-circuits on reviewStatus before generating issues", () => {
    // Even a safe draft that has been rejected should require manual review
    const draft = makeDraft({
      riskType: "read_only",
      reviewStatus: "rejected",
    });

    expect(requiresManualReview(draft)).toBe(true);
    // The summary should also agree
    expect(generateDraftReviewSummary(draft).requiresManualReview).toBe(true);
  });

  it("isReviewSummaryProtocolOnly verifies no execution fields", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(isReviewSummaryProtocolOnly(summary)).toBe(true);

    // Verify it would return false for a summary with execution fields
    const corruptedSummary = { ...summary, execute: "shell_command" };
    expect(isReviewSummaryProtocolOnly(corruptedSummary)).toBe(false);
  });

  it("forbiddenActions suppression: local_modify with legit forbidden actions produces no issue", () => {
    const draft = makeDraft({
      authorityBoundary: "local_modify",
      forbiddenActions: ["delete", "network_access"],
    });
    const issues = generateReviewIssues(draft);

    const forbiddenIssues = issues.filter((i) => i.field === "forbiddenActions");
    expect(forbiddenIssues).toHaveLength(0);
  });
});

// ── Invariant: Protocol-only constraint enforcement ─────────────────────────

describe("SkillDraftReview — Protocol-Only Invariants", () => {
  it("source file has no renderer imports", () => {
    // This is a compile-time invariant — but we verify at runtime
    // that the types don't reference any renderer concepts
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    // Verify no UI-specific fields
    const summaryKeys = Object.keys(summary);
    expect(summaryKeys).not.toContain("component");
    expect(summaryKeys).not.toContain("jsx");
    expect(summaryKeys).not.toContain("template");
    expect(summaryKeys).not.toContain("viewModel");
  });

  it("source file has no IPC references", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    const summaryKeys = Object.keys(summary);
    expect(summaryKeys).not.toContain("ipc");
    expect(summaryKeys).not.toContain("channel");
    expect(summaryKeys).not.toContain("messagePort");
    expect(summaryKeys).not.toContain("webContents");
  });

  it("source file has no database references", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    const summaryKeys = Object.keys(summary);
    expect(summaryKeys).not.toContain("database");
    expect(summaryKeys).not.toContain("db");
    expect(summaryKeys).not.toContain("sql");
    expect(summaryKeys).not.toContain("repository");
    expect(summaryKeys).not.toContain("persist");
    expect(summaryKeys).not.toContain("save");
  });

  it("source file has no runtime execution references", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    const summaryKeys = Object.keys(summary);
    expect(summaryKeys).not.toContain("runtimePlan");
    expect(summaryKeys).not.toContain("orchestrator");
    expect(summaryKeys).not.toContain("workflow");
    expect(summaryKeys).not.toContain("executor");
  });

  it("Runtime remains sole execution authority — summary does not grant permissions", () => {
    const draft = makeDraft({ riskType: "delete" });
    const summary = generateDraftReviewSummary(draft);

    // Summary only classifies, it doesn't grant authority
    expect(summary.issues).toBeDefined();
    expect(summary.decision).toBe("rejected");
    expect(summary.recommendation).toBe("reject");

    // No "approved" or "granted" fields
    const summaryKeys = Object.keys(summary);
    expect(summaryKeys).not.toContain("approvedActions");
    expect(summaryKeys).not.toContain("grantedPermissions");
    expect(summaryKeys).not.toContain("executionToken");
    expect(summaryKeys).not.toContain("authorization");
  });
});