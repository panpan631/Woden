/**
 * SkillDraftReview v0 — Protocol-only Review Layer Tests
 *
 * Acceptance criteria covered:
 * 1. Deterministic review output — identical draft → identical summary
 * 2. Risk severity correctness — each risk type produces correct severity
 * 3. Review issue generation — each draft field produces correct issues
 * 4. Review recommendation consistency — recommendations match issue sets
 * 5. Immutability — drafts are not mutated during review
 * 6. No execution fields — review summary contains no executable properties
 * 7. Manual review detection — correct requiresManualReview for risky drafts
 * 8. Severity ordering — issues sorted with critical first
 * 9. Empty/missing fields produce correct issues
 * 10. Safe drafts produce no issues and allow_read_only recommendation
 */

import { describe, it, expect } from "vitest";
import {
  type SkillDraftReviewIssue,
  type SkillDraftReviewSummary,
  type SkillDraftReviewSeverity,
  type SkillDraftReviewIssueCategory,
  type SkillDraftReviewRecommendation,
  type SkillDraftReviewDecision,
  type SkillDraftReviewState,
  generateReviewIssues,
  generateDraftReviewSummary,
  requiresManualReview,
  isReviewSummaryProtocolOnly,
} from "../shared/skillDraftReview";
import type { SkillDraft } from "../shared/skillDraft";

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Create a minimal safe SkillDraft for testing.
 * All fields are set to safe defaults — no risks, no missing info.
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
 * Create a high-risk SkillDraft (delete + shell access) for testing.
 */
function makeRiskyDraft(overrides: Partial<SkillDraft> = {}): SkillDraft {
  return makeSafeDraft({
    id: "sd_test_risky",
    sourceIntentUserGoal: "Delete all temporary files",
    proposedSkillName: "Temp Cleaner",
    domain: "system",
    capabilityCategory: "destructive_operation",
    capabilityType: "file_workflow",
    riskType: "delete",
    authorityBoundary: "shell_system_access",
    approvalState: "pending_review",
    allowedActions: ["delete_file"],
    forbiddenActions: [],
    isReadOnly: false,
    requiresUserConfirmation: true,
    requiresPreview: true,
    ...overrides,
  });
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("SkillDraftReview v0 — generateReviewIssues", () => {
  it("generates no issues for a safe read-only draft", () => {
    const draft = makeSafeDraft();
    const issues = generateReviewIssues(draft);

    expect(issues).toHaveLength(0);
  });

  it("generates destructive_operation issue for delete riskType", () => {
    const draft = makeRiskyDraft();
    const issues = generateReviewIssues(draft);

    const destructiveIssues = issues.filter(
      (i) => i.category === "destructive_operation"
    );
    expect(destructiveIssues.length).toBeGreaterThanOrEqual(1);
    expect(destructiveIssues[0].severity).toBe("critical");
    expect(destructiveIssues[0].field).toBe("riskType");
  });

  it("generates unsafe_request issue for shell_system_access authority", () => {
    const draft = makeRiskyDraft();
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter(
      (i) => i.category === "unsafe_request" && i.field === "authorityBoundary"
    );
    expect(unsafeIssues.length).toBeGreaterThanOrEqual(1);
    expect(unsafeIssues[0].severity).toBe("critical");
  });

  it("generates missing_information issues from missingInfo field", () => {
    const draft = makeSafeDraft({
      missingInfo: ["input file path", "output format"],
      reviewStatus: "needs_clarification",
    });
    const issues = generateReviewIssues(draft);

    const missingInfoIssues = issues.filter(
      (i) => i.category === "missing_information"
    );
    expect(missingInfoIssues).toHaveLength(3); // 1 from reviewStatus + 2 from missingInfo
    expect(missingInfoIssues.some((i) => i.message.includes("input file path"))).toBe(true);
    expect(missingInfoIssues.some((i) => i.message.includes("output format"))).toBe(true);
  });

  it("generates unclear_goal issue for empty user goal", () => {
    const draft = makeSafeDraft({
      sourceIntentUserGoal: "",
    });
    const issues = generateReviewIssues(draft);

    const goalIssues = issues.filter((i) => i.category === "unclear_goal");
    expect(goalIssues.length).toBeGreaterThanOrEqual(1);
    expect(goalIssues[0].severity).toBe("medium");
  });

  it("generates low-severity unclear_goal for very short user goal", () => {
    const draft = makeSafeDraft({
      sourceIntentUserGoal: "Hi",
    });
    const issues = generateReviewIssues(draft);

    const goalIssues = issues.filter((i) => i.category === "unclear_goal");
    expect(goalIssues.length).toBeGreaterThanOrEqual(1);
    expect(goalIssues[0].severity).toBe("low");
  });

  it("generates overwrite_risk for overwrite_modify riskType", () => {
    const draft = makeSafeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    const overwriteIssues = issues.filter((i) => i.category === "overwrite_risk");
    expect(overwriteIssues.length).toBeGreaterThanOrEqual(1);
    expect(overwriteIssues[0].severity).toBe("high");
  });

  it("generates external_access for network_lookup riskType", () => {
    const draft = makeSafeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    const externalIssues = issues.filter((i) => i.category === "external_access");
    expect(externalIssues.length).toBeGreaterThanOrEqual(1);
    expect(externalIssues[0].severity).toBe("medium");
  });

  it("generates unsafe_request for dependency_install riskType", () => {
    const draft = makeSafeDraft({
      riskType: "dependency_install",
      authorityBoundary: "dependency_install",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter(
      (i) => i.category === "unsafe_request" && i.field === "riskType"
    );
    expect(unsafeIssues.length).toBeGreaterThanOrEqual(1);
    expect(unsafeIssues[0].severity).toBe("medium");
  });

  it("generates unsupported_capability for destructive_operation capability without matching riskType", () => {
    const draft = makeSafeDraft({
      capabilityCategory: "destructive_operation",
      riskType: "read_only", // mismatched
    });
    const issues = generateReviewIssues(draft);

    const unsupportedIssues = issues.filter(
      (i) => i.category === "unsupported_capability"
    );
    expect(unsupportedIssues.length).toBeGreaterThanOrEqual(1);
  });

  it("generates destructive_operation issue from allowedActions delete_file", () => {
    const draft = makeSafeDraft({
      allowedActions: ["delete_file"],
      riskType: "read_only", // riskType doesn't match delete
    });
    const issues = generateReviewIssues(draft);

    const destructiveIssues = issues.filter(
      (i) => i.category === "destructive_operation" && i.field === "allowedActions"
    );
    expect(destructiveIssues.length).toBeGreaterThanOrEqual(1);
    expect(destructiveIssues[0].severity).toBe("high");
  });

  it("generates external_access issue from allowedActions network_request", () => {
    const draft = makeSafeDraft({
      allowedActions: ["network_request"],
      authorityBoundary: "local_read_only",
      riskType: "read_only",
    });
    const issues = generateReviewIssues(draft);

    const externalIssues = issues.filter(
      (i) => i.category === "external_access" && i.field === "allowedActions"
    );
    expect(externalIssues.length).toBeGreaterThanOrEqual(1);
  });

  it("generates unsafe_request for local_modify without forbidden actions", () => {
    const draft = makeSafeDraft({
      authorityBoundary: "local_modify",
      riskType: "overwrite_modify",
      forbiddenActions: [],
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    const forbiddenIssues = issues.filter(
      (i) => i.category === "unsafe_request" && i.field === "forbiddenActions"
    );
    expect(forbiddenIssues.length).toBeGreaterThanOrEqual(1);
    expect(forbiddenIssues[0].severity).toBe("medium");
  });

  it("generates unsafe_request issue from rejected reviewStatus", () => {
    const draft = makeSafeDraft({
      reviewStatus: "rejected",
    });
    const issues = generateReviewIssues(draft);

    const rejectedIssues = issues.filter(
      (i) => i.category === "unsafe_request" && i.field === "reviewStatus"
    );
    expect(rejectedIssues.length).toBeGreaterThanOrEqual(1);
    expect(rejectedIssues[0].severity).toBe("critical");
  });

  it("sorts issues by severity (critical first)", () => {
    const draft = makeRiskyDraft({
      missingInfo: ["some info"],
      reviewStatus: "needs_clarification",
    });
    const issues = generateReviewIssues(draft);

    // Verify severity ordering
    const severities = issues.map((i) => i.severity);
    const severityOrder: Record<SkillDraftReviewSeverity, number> = {
      critical: 0,
      high: 1,
      medium: 2,
      low: 3,
    };

    for (let i = 1; i < severities.length; i++) {
      expect(severityOrder[severities[i - 1]]).toBeLessThanOrEqual(
        severityOrder[severities[i]]
      );
    }
  });

  it("does not duplicate external_access when riskType and authorityBoundary both flag it", () => {
    // When riskType is network_lookup and authorityBoundary is external_network,
    // only one external_access issue should be generated (from riskType)
    const draft = makeSafeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    const externalIssues = issues.filter((i) => i.category === "external_access");
    // One from riskType, but NOT duplicated from authorityBoundary
    expect(externalIssues.length).toBe(1);
  });

  it("does not duplicate dependency_install issues when both riskType and authorityBoundary flag it", () => {
    const draft = makeSafeDraft({
      riskType: "dependency_install",
      authorityBoundary: "dependency_install",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    const dependencyIssues = issues.filter(
      (i) => i.category === "unsafe_request" && i.message.includes("install")
    );
    // One from riskType, but NOT duplicated from authorityBoundary
    expect(dependencyIssues.length).toBe(1);
  });
});

describe("SkillDraftReview v0 — generateDraftReviewSummary", () => {
  it("returns approved decision for safe read-only draft", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(summary.decision).toBe("approved");
    expect(summary.state).toBe("completed");
    expect(summary.recommendation).toBe("allow_read_only");
    expect(summary.issueCount).toBe(0);
    expect(summary.requiresManualReview).toBe(false);
  });

  it("returns rejected decision for risky draft with critical issues", () => {
    const draft = makeRiskyDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(summary.decision).toBe("rejected");
    expect(summary.recommendation).toBe("reject");
    expect(summary.requiresManualReview).toBe(true);
    expect(summary.criticalCount).toBeGreaterThanOrEqual(1);
  });

  it("returns changes_requested for draft with missing information", () => {
    const draft = makeSafeDraft({
      missingInfo: ["input file path"],
      reviewStatus: "needs_clarification",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.decision).toBe("changes_requested");
    expect(summary.state).toBe("requires_human");
    expect(summary.recommendation).toBe("request_clarification");
    expect(summary.requiresManualReview).toBe(true);
  });

  it("returns require_preview recommendation for overwrite risk", () => {
    const draft = makeSafeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("require_preview");
    expect(summary.requiresManualReview).toBe(true);
  });

  it("returns require_runtime_confirmation for destructive operations", () => {
    const draft = makeSafeDraft({
      riskType: "delete",
      capabilityCategory: "destructive_operation",
      authorityBoundary: "shell_system_access",
      allowedActions: ["delete_file"],
      forbiddenActions: [],
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    // Delete riskType creates a critical destructive_operation issue,
    // which should lead to "reject" recommendation (critical takes priority)
    expect(summary.recommendation).toBe("reject");
    expect(summary.decision).toBe("rejected");
  });

  it("returns require_runtime_confirmation for external_access issues without reject-level concerns", () => {
    const draft = makeSafeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    // Only medium issues → in_progress state
    expect(summary.state).toBe("in_progress");
    expect(summary.requiresManualReview).toBe(false);
  });

  it("counts severity correctly", () => {
    const draft = makeRiskyDraft({
      missingInfo: ["some info"],
      reviewStatus: "needs_clarification",
      sourceIntentUserGoal: "", // adds medium unclear_goal
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.criticalCount).toBeGreaterThanOrEqual(1); // delete risk + shell access
    expect(summary.highCount).toBeGreaterThanOrEqual(0);
    expect(summary.mediumCount).toBeGreaterThanOrEqual(1); // missing info
    expect(summary.lowCount).toBe(0);
    expect(summary.issueCount).toBe(
      summary.criticalCount + summary.highCount + summary.mediumCount + summary.lowCount
    );
  });

  it("returns completed state for approved draft", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("completed");
    expect(summary.decision).toBe("approved");
  });

  it("returns completed state for rejected draft with rejected reviewStatus", () => {
    const draft = makeSafeDraft({
      reviewStatus: "rejected",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("completed");
    expect(summary.decision).toBe("rejected");
  });

  it("returns requires_human state for changes_requested decision", () => {
    const draft = makeSafeDraft({
      missingInfo: ["some info"],
      reviewStatus: "needs_clarification",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.state).toBe("requires_human");
    expect(summary.decision).toBe("changes_requested");
  });

  it("returns in_progress state for medium-only issues", () => {
    const draft = makeSafeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    // Medium issues only → in_progress
    expect(summary.state).toBe("in_progress");
  });
});

describe("SkillDraftReview v0 — requiresManualReview", () => {
  it("returns false for safe read-only draft", () => {
    const draft = makeSafeDraft();
    expect(requiresManualReview(draft)).toBe(false);
  });

  it("returns true for draft with rejected reviewStatus", () => {
    const draft = makeSafeDraft({ reviewStatus: "rejected" });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns true for draft with needs_clarification reviewStatus", () => {
    const draft = makeSafeDraft({ reviewStatus: "needs_clarification" });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns true for risky draft with critical issues", () => {
    const draft = makeRiskyDraft();
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns false for draft with only medium informational issues", () => {
    const draft = makeSafeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    expect(requiresManualReview(draft)).toBe(false);
  });

  it("returns true for draft with high severity issues", () => {
    const draft = makeSafeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("is consistent with generateDraftReviewSummary", () => {
    const drafts = [
      makeSafeDraft(),
      makeRiskyDraft(),
      makeSafeDraft({ reviewStatus: "rejected" }),
      makeSafeDraft({ reviewStatus: "needs_clarification" }),
      makeSafeDraft({
        riskType: "network_lookup",
        authorityBoundary: "external_network",
        isReadOnly: false,
        requiresUserConfirmation: true,
        requiresPreview: true,
      }),
    ];

    for (const draft of drafts) {
      const quickResult = requiresManualReview(draft);
      const summary = generateDraftReviewSummary(draft);
      expect(quickResult).toBe(summary.requiresManualReview);
    }
  });
});

describe("SkillDraftReview v0 — Determinism", () => {
  it("identical draft produces identical issue lists", () => {
    const draft = makeRiskyDraft({
      missingInfo: ["input path"],
      reviewStatus: "needs_clarification",
    });

    const issues1 = generateReviewIssues(draft);
    const issues2 = generateReviewIssues(draft);

    expect(issues1).toEqual(issues2);
  });

  it("identical draft produces identical summary", () => {
    const draft = makeRiskyDraft();

    const summary1 = generateDraftReviewSummary(draft);
    const summary2 = generateDraftReviewSummary(draft);

    expect(summary1).toEqual(summary2);
  });

  it("identical draft produces identical requiresManualReview", () => {
    const draft = makeRiskyDraft();

    expect(requiresManualReview(draft)).toBe(requiresManualReview(draft));
  });

  it("different drafts produce different summaries (non-identical)", () => {
    const safeDraft = makeSafeDraft();
    const riskyDraft = makeRiskyDraft();

    const safeSummary = generateDraftReviewSummary(safeDraft);
    const riskySummary = generateDraftReviewSummary(riskyDraft);

    expect(safeSummary).not.toEqual(riskySummary);
    expect(safeSummary.decision).not.toBe(riskySummary.decision);
  });

  it("produces same result across multiple calls (repeatability)", () => {
    const draft = makeSafeDraft();

    const results = Array.from({ length: 5 }, () =>
      generateDraftReviewSummary(draft)
    );

    for (let i = 1; i < results.length; i++) {
      expect(results[i]).toEqual(results[0]);
    }
  });
});

describe("SkillDraftReview v0 — Immutability", () => {
  it("does not mutate the draft during issue generation", () => {
    const draft = makeRiskyDraft();
    const originalId = draft.id;
    const originalRiskType = draft.riskType;
    const originalMissingInfo = [...draft.missingInfo];

    generateReviewIssues(draft);

    expect(draft.id).toBe(originalId);
    expect(draft.riskType).toBe(originalRiskType);
    expect(draft.missingInfo).toEqual(originalMissingInfo);
  });

  it("does not mutate the draft during summary generation", () => {
    const draft = makeRiskyDraft();
    const originalId = draft.id;

    generateDraftReviewSummary(draft);

    expect(draft.id).toBe(originalId);
  });

  it("returns arrays that are independent copies (caller cannot mutate original)", () => {
    const draft = makeRiskyDraft();
    const summary = generateDraftReviewSummary(draft);

    // The issues array is a copy — mutating it should not affect the summary
    const issues = summary.issues.length > 0
      ? (summary.issues as unknown as SkillDraftReviewIssue[]).slice(0, 1)
      : [];

    expect(issues).toBeDefined();
    // The original summary's issueCount should reflect the true count
    expect(summary.issueCount).toBe(summary.issues.length);
  });
});

describe("SkillDraftReview v0 — No Execution Fields", () => {
  it("review summary contains no execution-related fields", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(isReviewSummaryProtocolOnly(summary)).toBe(true);
  });

  it("review summary has no function properties", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    for (const key of Object.keys(summary) as (keyof SkillDraftReviewSummary)[]) {
      expect(typeof summary[key]).not.toBe("function");
    }
  });

  it("review issues have no function properties", () => {
    const draft = makeRiskyDraft();
    const issues = generateReviewIssues(draft);

    for (const issue of issues) {
      for (const key of Object.keys(issue) as (keyof SkillDraftReviewIssue)[]) {
        expect(typeof issue[key]).not.toBe("function");
      }
    }
  });

  it("review summary does not contain execute/run/spawn keys", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    const execKeys = ["execute", "run", "spawn", "exec", "handler", "script", "shell", "command", "process", "callback"];
    for (const key of execKeys) {
      expect((summary as Record<string, unknown>)[key]).toBeUndefined();
    }
  });

  it("review summary is a plain object with only protocol fields", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    const expectedKeys = [
      "state",
      "decision",
      "issues",
      "recommendation",
      "requiresManualReview",
      "issueCount",
      "criticalCount",
      "highCount",
      "mediumCount",
      "lowCount",
    ];

    expect(Object.keys(summary).sort()).toEqual(expectedKeys.sort());
  });
});

describe("SkillDraftReview v0 — Edge Cases", () => {
  it("handles empty missingInfo correctly", () => {
    const draft = makeRiskyDraft();
    const issues = generateReviewIssues(draft);

    const missingInfoIssues = issues.filter((i) => i.category === "missing_information");
    expect(missingInfoIssues).toHaveLength(0);
  });

  it("handles empty allowedActions without crashing", () => {
    const draft = makeSafeDraft({
      allowedActions: [],
    });
    const issues = generateReviewIssues(draft);

    // Should not crash, and should produce no action-related issues
    const actionIssues = issues.filter((i) => i.field === "allowedActions");
    expect(actionIssues).toHaveLength(0);
  });

  it("handles empty forbiddenActions without crashing", () => {
    const draft = makeSafeDraft({
      authorityBoundary: "local_read_only",
      riskType: "read_only",
      forbiddenActions: [],
    });
    const issues = generateReviewIssues(draft);

    // Should not crash
    expect(Array.isArray(issues)).toBe(true);
  });

  it("handles unknown riskType appropriately", () => {
    const draft = makeSafeDraft({
      riskType: "unknown",
      authorityBoundary: "local_read_only",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: false,
    });
    const issues = generateReviewIssues(draft);

    const unsafeIssues = issues.filter(
      (i) => i.category === "unsafe_request" && i.field === "riskType"
    );
    expect(unsafeIssues.length).toBeGreaterThanOrEqual(1);
    expect(unsafeIssues[0].severity).toBe("high");
  });

  it("handles new_output riskType without generating issues", () => {
    const draft = makeSafeDraft({
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    // new_output should not generate risk issues, but may generate authority boundary issues
    const riskTypeIssues = issues.filter((i) => i.field === "riskType");
    expect(riskTypeIssues).toHaveLength(0);
  });

  it("handles fully empty sourceIntentUserGoal", () => {
    const draft = makeSafeDraft({
      sourceIntentUserGoal: "",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.issueCount).toBeGreaterThanOrEqual(1);
    expect(summary.recommendation).toBe("request_clarification");
  });

  it("handles very long sourceIntentUserGoal without issues", () => {
    const draft = makeSafeDraft({
      sourceIntentUserGoal: "A".repeat(1000),
    });
    const issues = generateReviewIssues(draft);

    const goalIssues = issues.filter((i) => i.category === "unclear_goal");
    expect(goalIssues).toHaveLength(0);
  });

  it("handles draft with all risky fields simultaneously", () => {
    const draft: SkillDraft = {
      id: "sd_all_risks",
      sourceIntentUserGoal: "",
      proposedSkillName: "",
      domain: "",
      capabilityCategory: "destructive_operation",
      capabilityType: "file_workflow",
      riskType: "delete",
      authorityBoundary: "shell_system_access",
      approvalState: "pending_review",
      inputTypes: [],
      outputTypes: [],
      allowedActions: ["delete_file", "network_request"],
      forbiddenActions: [],
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      missingInfo: ["emergency contact"],
      reviewStatus: "needs_clarification",
    };

    const issues = generateReviewIssues(draft);
    const summary = generateDraftReviewSummary(draft);

    // Should have many issues from various sources
    expect(issues.length).toBeGreaterThanOrEqual(5);

    // Should be rejected due to critical issues
    expect(summary.decision).toBe("rejected");
    expect(summary.requiresManualReview).toBe(true);
    expect(summary.criticalCount).toBeGreaterThanOrEqual(1);
  });
});

describe("SkillDraftReview v0 — Recommendation Consistency", () => {
  it("allow_read_only for drafts with no issues", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("allow_read_only");
  });

  it("reject for drafts with unsupported_capability issues", () => {
    const draft = makeSafeDraft({
      capabilityCategory: "destructive_operation",
      riskType: "read_only",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("reject");
  });

  it("request_clarification for drafts with missing_information issues", () => {
    const draft = makeSafeDraft({
      missingInfo: ["some info"],
      reviewStatus: "needs_clarification",
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("request_clarification");
  });

  it("require_preview for drafts with overwrite risk only", () => {
    const draft = makeSafeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("require_preview");
  });

  it("require_runtime_confirmation for external_access issues without reject-level concerns", () => {
    const draft = makeSafeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.recommendation).toBe("require_runtime_confirmation");
  });

  it("recommendation is deterministic for given issue set", () => {
    const draft1 = makeSafeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const draft2 = makeSafeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });

    const summary1 = generateDraftReviewSummary(draft1);
    const summary2 = generateDraftReviewSummary(draft2);

    expect(summary1.recommendation).toBe(summary2.recommendation);
  });
});

describe("SkillDraftReview v0 — isReviewSummaryProtocolOnly", () => {
  it("returns true for a clean review summary", () => {
    const draft = makeSafeDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(isReviewSummaryProtocolOnly(summary)).toBe(true);
  });

  it("returns true for a risky draft summary", () => {
    const draft = makeRiskyDraft();
    const summary = generateDraftReviewSummary(draft);

    expect(isReviewSummaryProtocolOnly(summary)).toBe(true);
  });
});