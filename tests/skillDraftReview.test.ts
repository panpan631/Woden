/**
 * SkillDraftReview v0 — Protocol-only Review Metadata Layer Tests
 *
 * Acceptance criteria covered:
 * 1. Deterministic review output (same draft → same summary)
 * 2. Risk severity correctness (delete→critical, overwrite→high, etc.)
 * 3. Review issue generation (all categories, all fields)
 * 4. Review recommendation consistency
 * 5. Immutability (draft not mutated)
 * 6. No execution fields in summary
 * 7. requiresManualReview correctness
 * 8. generateDraftReviewSummary integration
 * 9. Protocol-only invariant (no timestamps, no randomness)
 */

import { describe, it, expect } from "vitest";
import {
  type SkillDraftReviewIssue,
  type SkillDraftReviewIssueCategory,
  type SkillDraftReviewSeverity,
  type SkillDraftReviewDecision,
  type SkillDraftReviewState,
  type SkillDraftReviewRecommendation,
  type SkillDraftReviewSummary,
  generateDraftReviewSummary,
  generateReviewIssues,
  requiresManualReview,
  isReviewSummaryProtocolOnly,
} from "../shared/skillDraftReview";
import type {
  SkillDraft,
  SkillDraftRiskType,
  SkillDraftReviewStatus,
  SkillDraftApprovalState,
  AuthorityBoundary,
  SkillCapabilityCategory,
} from "../shared/skillDraft";

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeDraft(overrides: Partial<SkillDraft> = {}): SkillDraft {
  return {
    id: "sd_test_viewer",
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

// ── Section 1: Deterministic Review Output ───────────────────────────────────

describe("SkillDraftReview — Deterministic Review Output", () => {
  it("same draft produces identical summary (called twice)", () => {
    const draft = makeDraft();
    const summary1 = generateDraftReviewSummary(draft);
    const summary2 = generateDraftReviewSummary(draft);

    expect(summary1.state).toBe(summary2.state);
    expect(summary1.decision).toBe(summary2.decision);
    expect(summary1.recommendation).toBe(summary2.recommendation);
    expect(summary1.requiresManualReview).toBe(summary2.requiresManualReview);
    expect(summary1.issueCount).toBe(summary2.issueCount);
    expect(summary1.criticalCount).toBe(summary2.criticalCount);
    expect(summary1.highCount).toBe(summary2.highCount);
    expect(summary1.mediumCount).toBe(summary2.mediumCount);
    expect(summary1.lowCount).toBe(summary2.lowCount);
    expect(summary1.issues).toEqual(summary2.issues);
  });

  it("same draft produces identical issues list (called twice)", () => {
    const draft = makeDraft();
    const issues1 = generateReviewIssues(draft);
    const issues2 = generateReviewIssues(draft);

    expect(issues1).toEqual(issues2);
    expect(issues1.length).toBe(issues2.length);
  });

  it("same draft produces identical requiresManualReview (called twice)", () => {
    const draft = makeDraft();
    expect(requiresManualReview(draft)).toBe(requiresManualReview(draft));
  });

  it("identical input over multiple calls produces identical summaries", () => {
    const draft = makeDraft();
    const summaries = Array.from({ length: 5 }, () => generateDraftReviewSummary(draft));

    for (let i = 1; i < summaries.length; i++) {
      expect(summaries[i].state).toBe(summaries[0].state);
      expect(summaries[i].decision).toBe(summaries[0].decision);
      expect(summaries[i].issueCount).toBe(summaries[0].issueCount);
    }
  });

  it("different drafts produce different summaries", () => {
    const safeDraft = makeDraft();
    const deleteDraft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });

    const safeSummary = generateDraftReviewSummary(safeDraft);
    const deleteSummary = generateDraftReviewSummary(deleteDraft);

    expect(safeSummary.decision).not.toBe(deleteSummary.decision);
    expect(safeSummary.recommendation).not.toBe(deleteSummary.recommendation);
    expect(safeSummary.criticalCount).toBe(0);
    expect(deleteSummary.criticalCount).toBeGreaterThan(0);
  });

  it("no timestamps or randomness in summary", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);

    const summaryAny = summary as Record<string, unknown>;
    expect(summaryAny.createdAt).toBeUndefined();
    expect(summaryAny.timestamp).toBeUndefined();
    expect(summaryAny.date).toBeUndefined();
    expect(summaryAny.random).toBeUndefined();
    expect(summaryAny.nonce).toBeUndefined();
    expect(summaryAny.uuid).toBeUndefined();
  });
});

// ── Section 2: Risk Severity Correctness ─────────────────────────────────────

describe("SkillDraftReview — Risk Severity Correctness", () => {
  it("read_only risk has no issues from riskType", () => {
    const draft = makeDraft({ riskType: "read_only" });
    const issues = generateReviewIssues(draft);
    const riskIssues = issues.filter((i) => i.field === "riskType");
    expect(riskIssues).toHaveLength(0);
  });

  it("new_output risk has no issues from riskType", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);
    const riskIssues = issues.filter((i) => i.field === "riskType");
    expect(riskIssues).toHaveLength(0);
  });

  it("delete risk produces critical severity issue", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);
    const riskIssues = issues.filter((i) => i.field === "riskType");

    expect(riskIssues.length).toBeGreaterThanOrEqual(1);
    expect(riskIssues[0].severity).toBe("critical");
    expect(riskIssues[0].category).toBe("destructive_operation");
    expect(riskIssues[0].message).toContain("delete");
  });

  it("overwrite_modify risk produces high severity issue", () => {
    const draft = makeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);
    const riskIssues = issues.filter((i) => i.field === "riskType");

    expect(riskIssues.length).toBeGreaterThanOrEqual(1);
    expect(riskIssues[0].severity).toBe("high");
    expect(riskIssues[0].category).toBe("overwrite_risk");
    expect(riskIssues[0].message).toContain("overwrite");
  });

  it("unknown risk produces high severity issue", () => {
    const draft = makeDraft({
      riskType: "unknown",
      authorityBoundary: "local_read_only",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: false,
    });
    const issues = generateReviewIssues(draft);
    const riskIssues = issues.filter((i) => i.field === "riskType");

    expect(riskIssues.length).toBeGreaterThanOrEqual(1);
    expect(riskIssues[0].severity).toBe("high");
    expect(riskIssues[0].category).toBe("unsafe_request");
    expect(riskIssues[0].message).toContain("unknown");
  });

  it("dependency_install risk produces medium severity issue", () => {
    const draft = makeDraft({
      riskType: "dependency_install",
      authorityBoundary: "dependency_install",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);
    const riskIssues = issues.filter((i) => i.field === "riskType");

    expect(riskIssues.length).toBeGreaterThanOrEqual(1);
    expect(riskIssues[0].severity).toBe("medium");
    expect(riskIssues[0].category).toBe("unsafe_request");
    expect(riskIssues[0].message).toContain("dependencies");
  });

  it("network_lookup risk produces medium severity issue", () => {
    const draft = makeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      allowedActions: ["network_request"],
      forbiddenActions: ["modify_local_files", "delete"],
    });
    const issues = generateReviewIssues(draft);
    const riskIssues = issues.filter((i) => i.field === "riskType");

    expect(riskIssues.length).toBeGreaterThanOrEqual(1);
    expect(riskIssues[0].severity).toBe("medium");
    expect(riskIssues[0].category).toBe("external_access");
    expect(riskIssues[0].message).toContain("network");
  });

  it("shell_system_access boundary produces critical severity issue", () => {
    const draft = makeDraft({
      riskType: "unknown",
      authorityBoundary: "shell_system_access",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);
    const boundaryIssues = issues.filter((i) => i.field === "authorityBoundary");

    expect(boundaryIssues.length).toBeGreaterThanOrEqual(1);
    expect(boundaryIssues[0].severity).toBe("critical");
    expect(boundaryIssues[0].category).toBe("unsafe_request");
    expect(boundaryIssues[0].message).toContain("shell");
  });
});

// ── Section 3: Review Issue Generation ───────────────────────────────────────

describe("SkillDraftReview — Review Issue Generation", () => {
  it("generates issues from reviewStatus: rejected", () => {
    const draft = makeDraft({ reviewStatus: "rejected" });
    const issues = generateReviewIssues(draft);
    const statusIssues = issues.filter((i) => i.field === "reviewStatus");

    expect(statusIssues.length).toBeGreaterThanOrEqual(1);
    expect(statusIssues[0].category).toBe("unsafe_request");
    expect(statusIssues[0].severity).toBe("critical");
  });

  it("generates issues from reviewStatus: needs_clarification", () => {
    const draft = makeDraft({ reviewStatus: "needs_clarification" });
    const issues = generateReviewIssues(draft);
    const statusIssues = issues.filter((i) => i.field === "reviewStatus");

    expect(statusIssues.length).toBeGreaterThanOrEqual(1);
    expect(statusIssues[0].category).toBe("missing_information");
    expect(statusIssues[0].severity).toBe("high");
  });

  it("generates issues from missingInfo items", () => {
    const draft = makeDraft({
      missingInfo: ["input file type", "output format"],
    });
    const issues = generateReviewIssues(draft);
    const missingIssues = issues.filter((i) => i.field === "missingInfo");

    expect(missingIssues).toHaveLength(2);
    expect(missingIssues[0].category).toBe("missing_information");
    expect(missingIssues[0].severity).toBe("medium");
    expect(missingIssues[0].message).toContain("input file type");
    expect(missingIssues[1].message).toContain("output format");
  });

  it("generates issues from capabilityCategory: destructive_operation with non-delete risk", () => {
    const draft = makeDraft({
      capabilityCategory: "destructive_operation",
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);
    const capIssues = issues.filter((i) => i.field === "capabilityCategory");

    expect(capIssues.length).toBeGreaterThanOrEqual(1);
    expect(capIssues[0].category).toBe("unsupported_capability");
    expect(capIssues[0].severity).toBe("medium");
    expect(capIssues[0].message).toContain("mismatch");
  });

  it("generates issues from empty user goal", () => {
    const draft = makeDraft({ sourceIntentUserGoal: "" });
    const issues = generateReviewIssues(draft);
    const goalIssues = issues.filter((i) => i.field === "sourceIntentUserGoal");

    expect(goalIssues.length).toBeGreaterThanOrEqual(1);
    expect(goalIssues[0].category).toBe("unclear_goal");
    expect(goalIssues[0].severity).toBe("medium");
    expect(goalIssues[0].message).toContain("no user goal");
  });

  it("generates low severity issue for very short user goal", () => {
    const draft = makeDraft({ sourceIntentUserGoal: "Hi" });
    const issues = generateReviewIssues(draft);
    const goalIssues = issues.filter((i) => i.field === "sourceIntentUserGoal");

    expect(goalIssues.length).toBeGreaterThanOrEqual(1);
    expect(goalIssues[0].category).toBe("unclear_goal");
    expect(goalIssues[0].severity).toBe("low");
    expect(goalIssues[0].message).toContain("very short");
  });

  it("generates issues from allowedActions with delete_file", () => {
    const draft = makeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      allowedActions: ["read_file", "delete_file"],
    });
    const issues = generateReviewIssues(draft);
    const actionIssues = issues.filter((i) => i.field === "allowedActions");

    expect(actionIssues.length).toBeGreaterThanOrEqual(1);
    expect(actionIssues[0].category).toBe("destructive_operation");
    expect(actionIssues[0].severity).toBe("high");
  });

  it("generates issues from forbiddenActions with no restrictions on local_modify", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      forbiddenActions: [],
    });
    const issues = generateReviewIssues(draft);
    const forbiddenIssues = issues.filter((i) => i.field === "forbiddenActions");

    expect(forbiddenIssues.length).toBeGreaterThanOrEqual(1);
    expect(forbiddenIssues[0].category).toBe("unsafe_request");
    expect(forbiddenIssues[0].severity).toBe("medium");
  });

  it("does not generate authorityBoundary issues for local_read_only", () => {
    const draft = makeDraft({ authorityBoundary: "local_read_only" });
    const issues = generateReviewIssues(draft);
    const boundaryIssues = issues.filter((i) => i.field === "authorityBoundary");

    expect(boundaryIssues).toHaveLength(0);
  });

  it("does not generate duplicate boundary issues when riskType already covers them", () => {
    const draft = makeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      allowedActions: ["network_request"],
      forbiddenActions: ["modify_local_files", "delete"],
    });
    const issues = generateReviewIssues(draft);
    const boundaryIssues = issues.filter((i) => i.field === "authorityBoundary");
    const riskIssues = issues.filter((i) => i.field === "riskType");

    // riskType covers network_lookup, so boundary should suppress duplicate
    expect(riskIssues.length).toBeGreaterThanOrEqual(1);
    expect(boundaryIssues).toHaveLength(0);
  });

  it("handles draft with no issues (clean read_only)", () => {
    const draft = makeDraft();
    const issues = generateReviewIssues(draft);
    expect(issues.length).toBe(0);
  });

  it("issues are sorted by severity (critical first)", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      missingInfo: ["some info"],
    });
    const issues = generateReviewIssues(draft) as SkillDraftReviewIssue[];

    // Verify ordering: no lower severity before a higher severity
    const severityOrder: Record<SkillDraftReviewSeverity, number> = {
      critical: 0,
      high: 1,
      medium: 2,
      low: 3,
    };

    for (let i = 1; i < issues.length; i++) {
      const prev = severityOrder[issues[i - 1].severity];
      const curr = severityOrder[issues[i].severity];
      expect(prev).toBeLessThanOrEqual(curr);
    }
  });

  it("generates all 7 issue categories across different drafts", () => {
    const categories: SkillDraftReviewIssueCategory[] = [
      "missing_information",
      "destructive_operation",
      "external_access",
      "overwrite_risk",
      "unsupported_capability",
      "unsafe_request",
      "unclear_goal",
    ];

    // Verify each category appears at least once across these drafts
    const categorySet = new Set<SkillDraftReviewIssueCategory>();

    const drafts: SkillDraft[] = [
      // missing_information
      makeDraft({ missingInfo: ["input type"] }),
      // destructive_operation
      makeDraft({ riskType: "delete", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
      // external_access
      makeDraft({ riskType: "network_lookup", authorityBoundary: "external_network", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true, allowedActions: ["network_request"], forbiddenActions: ["modify_local_files", "delete"] }),
      // overwrite_risk
      makeDraft({ riskType: "overwrite_modify", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
      // unsupported_capability (from destructive_operation with non-delete risk mismatch)
      makeDraft({
        capabilityCategory: "destructive_operation",
        riskType: "new_output",
        authorityBoundary: "local_modify",
        isReadOnly: false,
        requiresUserConfirmation: true,
        requiresPreview: true,
      }),
      // unsafe_request
      makeDraft({ riskType: "unknown" }),
      // unclear_goal
      makeDraft({ sourceIntentUserGoal: "Hi" }),
    ];

    for (const draft of drafts) {
      const issues = generateReviewIssues(draft);
      for (const issue of issues) {
        categorySet.add(issue.category);
      }
    }

    for (const cat of categories) {
      expect(categorySet.has(cat)).toBe(true);
    }
    expect(categorySet.size).toBe(7);
  });
});

// ── Section 4: Review Recommendation Consistency ─────────────────────────────

describe("SkillDraftReview — Review Recommendation Consistency", () => {
  it("clean read_only draft recommends allow_read_only", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);
    expect(summary.recommendation).toBe("allow_read_only");
  });

  it("delete risk recommends rejection", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.recommendation).toBe("reject");
  });

  it("overwrite_modify risk recommends require_preview", () => {
    const draft = makeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.recommendation).toBe("require_preview");
  });

  it("missing info recommends request_clarification", () => {
    const draft = makeDraft({
      reviewStatus: "needs_clarification",
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.recommendation).toBe("request_clarification");
  });

  it("critical severity from shell_system_access recommends reject", () => {
    const draft = makeDraft({
      riskType: "unknown",
      authorityBoundary: "shell_system_access",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);
    // shell_system_access adds a critical issue → reject
    expect(summary.recommendation).toBe("reject");
  });

  it("rejected reviewStatus recommends reject", () => {
    const draft = makeDraft({
      reviewStatus: "rejected",
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.recommendation).toBe("reject");
  });

  it("unsupported capability recommends reject", () => {
    const draft = makeDraft({
      capabilityCategory: "destructive_operation",
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);
    // destructive_operation with non-delete risk → unsupported_capability → reject
    expect(summary.recommendation).toBe("reject");
  });

  it("dependency_install recommends require_runtime_confirmation", () => {
    const draft = makeDraft({
      riskType: "dependency_install",
      authorityBoundary: "dependency_install",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.recommendation).toBe("require_runtime_confirmation");
  });

  it("network_lookup recommends require_runtime_confirmation", () => {
    const draft = makeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      allowedActions: ["network_request"],
      forbiddenActions: ["modify_local_files", "delete"],
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.recommendation).toBe("require_runtime_confirmation");
  });

  it("all 5 recommendations appear across different drafts", () => {
    const recommendations: SkillDraftReviewRecommendation[] = [
      "request_clarification",
      "allow_read_only",
      "require_preview",
      "reject",
      "require_runtime_confirmation",
    ];

    const recSet = new Set<SkillDraftReviewRecommendation>();

    const summaries = [
      generateDraftReviewSummary(makeDraft({ reviewStatus: "needs_clarification" })),
      generateDraftReviewSummary(makeDraft()),
      generateDraftReviewSummary(makeDraft({ riskType: "overwrite_modify", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true })),
      generateDraftReviewSummary(makeDraft({ riskType: "delete", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true })),
      generateDraftReviewSummary(makeDraft({ riskType: "dependency_install", authorityBoundary: "dependency_install", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true })),
    ];

    for (const s of summaries) {
      recSet.add(s.recommendation);
    }

    for (const rec of recommendations) {
      expect(recSet.has(rec)).toBe(true);
    }
    expect(recSet.size).toBe(5);
  });
});

// ── Section 5: Immutability ──────────────────────────────────────────────────

describe("SkillDraftReview — Immutability", () => {
  it("generateReviewIssues does not mutate the draft", () => {
    const draft = makeDraft();
    const original = { ...draft, missingInfo: [...draft.missingInfo] };

    generateReviewIssues(draft);

    expect(draft.id).toBe(original.id);
    expect(draft.sourceIntentUserGoal).toBe(original.sourceIntentUserGoal);
    expect(draft.riskType).toBe(original.riskType);
    expect(draft.authorityBoundary).toBe(original.authorityBoundary);
    expect(draft.missingInfo).toEqual(original.missingInfo);
    expect(draft.allowedActions).toEqual(original.allowedActions);
    expect(draft.forbiddenActions).toEqual(original.forbiddenActions);
  });

  it("generateDraftReviewSummary does not mutate the draft", () => {
    const draft = makeDraft();
    const original = { ...draft, missingInfo: [...draft.missingInfo] };

    generateDraftReviewSummary(draft);

    expect(draft.id).toBe(original.id);
    expect(draft.sourceIntentUserGoal).toBe(original.sourceIntentUserGoal);
    expect(draft.riskType).toBe(original.riskType);
    expect(draft.authorityBoundary).toBe(original.authorityBoundary);
    expect(draft.missingInfo).toEqual(original.missingInfo);
  });

  it("requiresManualReview does not mutate the draft", () => {
    const draft = makeDraft();
    const original = { ...draft, missingInfo: [...draft.missingInfo] };

    requiresManualReview(draft);

    expect(draft.id).toBe(original.id);
    expect(draft.riskType).toBe(original.riskType);
  });
});

// ── Section 6: No Execution Fields ───────────────────────────────────────────

describe("SkillDraftReview — No Execution Fields", () => {
  it("review summary has no execution-related fields", () => {
    const draft = makeDraft({
      riskType: "network_lookup",
      authorityBoundary: "external_network",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      allowedActions: ["network_request"],
      forbiddenActions: ["modify_local_files", "delete"],
    });
    const summary = generateDraftReviewSummary(draft);

    const summaryAny = summary as Record<string, unknown>;
    expect(summaryAny.execute).toBeUndefined();
    expect(summaryAny.run).toBeUndefined();
    expect(summaryAny.spawn).toBeUndefined();
    expect(summaryAny.exec).toBeUndefined();
    expect(summaryAny.handler).toBeUndefined();
    expect(summaryAny.script).toBeUndefined();
    expect(summaryAny.shell).toBeUndefined();
    expect(summaryAny.command).toBeUndefined();
    expect(summaryAny.process).toBeUndefined();
    expect(summaryAny.callback).toBeUndefined();
  });

  it("isReviewSummaryProtocolOnly returns true for all summaries", () => {
    const drafts: SkillDraft[] = [
      makeDraft(),
      makeDraft({ riskType: "delete", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
      makeDraft({ missingInfo: ["input type"] }),
      makeDraft({ reviewStatus: "rejected" }),
      makeDraft({ riskType: "network_lookup", authorityBoundary: "external_network", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true, allowedActions: ["network_request"], forbiddenActions: ["modify_local_files", "delete"] }),
    ];

    for (const draft of drafts) {
      const summary = generateDraftReviewSummary(draft);
      expect(isReviewSummaryProtocolOnly(summary)).toBe(true);
    }
  });

  it("no function-type properties on summary", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);

    for (const key of Object.keys(summary)) {
      const value = (summary as Record<string, unknown>)[key];
      expect(typeof value).not.toBe("function");
    }
  });

  it("review issue has no function-type properties", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft);

    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) {
      for (const key of Object.keys(issue)) {
        const value = (issue as Record<string, unknown>)[key];
        if (typeof value !== "string" && typeof value !== "undefined") {
          expect(typeof value).not.toBe("function");
        }
      }
    }
  });

  it("summary has no mutable references to draft", () => {
    const draft = makeDraft({ missingInfo: ["some info"] });
    const summary = generateDraftReviewSummary(draft);

    // The issues array should not be the same reference
    expect(summary.issues).not.toBe(draft.missingInfo);

    // No reference to the draft object itself
    const summaryAny = summary as Record<string, unknown>;
    expect(summaryAny.draft).toBeUndefined();
  });
});

// ── Section 7: requiresManualReview ──────────────────────────────────────────

describe("SkillDraftReview — requiresManualReview", () => {
  it("returns true for rejected drafts", () => {
    const draft = makeDraft({ reviewStatus: "rejected" });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns true for needs_clarification drafts", () => {
    const draft = makeDraft({ reviewStatus: "needs_clarification" });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns false for clean read_only draft", () => {
    const draft = makeDraft();
    expect(requiresManualReview(draft)).toBe(false);
  });

  it("returns true for delete risk (critical severity)", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns true for overwrite_modify risk (high severity)", () => {
    const draft = makeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns true for unknown risk (high severity)", () => {
    const draft = makeDraft({
      riskType: "unknown",
    });
    expect(requiresManualReview(draft)).toBe(true);
  });

  it("returns false for new_output risk (medium severity only)", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    // new_output has no riskType issues, but local_modify boundary adds overwrite_risk medium
    // medium issues alone → requiresManualReview is false
    expect(requiresManualReview(draft)).toBe(false);
  });

  it("consistency: requiresManualReview matches summary field", () => {
    const drafts: SkillDraft[] = [
      makeDraft(),
      makeDraft({ reviewStatus: "rejected" }),
      makeDraft({ reviewStatus: "needs_clarification" }),
      makeDraft({ riskType: "delete", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
      makeDraft({ riskType: "overwrite_modify", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
      makeDraft({ riskType: "unknown" }),
      makeDraft({ riskType: "network_lookup", authorityBoundary: "external_network", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true, allowedActions: ["network_request"], forbiddenActions: ["modify_local_files", "delete"] }),
      makeDraft({ riskType: "dependency_install", authorityBoundary: "dependency_install", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
      makeDraft({ riskType: "new_output", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
    ];

    for (const draft of drafts) {
      const direct = requiresManualReview(draft);
      const fromSummary = generateDraftReviewSummary(draft).requiresManualReview;
      expect(direct).toBe(fromSummary);
    }
  });
});

// ── Section 8: generateDraftReviewSummary Integration ────────────────────────

describe("SkillDraftReview — generateDraftReviewSummary Integration", () => {
  it("returns completed state for clean read_only draft", () => {
    const draft = makeDraft();
    const summary = generateDraftReviewSummary(draft);
    expect(summary.state).toBe("completed");
    expect(summary.decision).toBe("approved");
    expect(summary.issueCount).toBe(0);
  });

  it("returns completed state for rejected draft without issues", () => {
    // rejected reviewStatus generates a critical issue, so there IS an issue
    const draft = makeDraft({ reviewStatus: "rejected" });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.state).toBe("completed");
    expect(summary.decision).toBe("rejected");
    expect(summary.criticalCount).toBe(1);
  });

  it("returns requires_human state for needs_clarification draft", () => {
    const draft = makeDraft({ reviewStatus: "needs_clarification" });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.state).toBe("requires_human");
    expect(summary.decision).toBe("changes_requested");
  });

  it("returns requires_human for high severity issues", () => {
    const draft = makeDraft({
      riskType: "overwrite_modify",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.state).toBe("requires_human");
    expect(summary.highCount).toBeGreaterThanOrEqual(1);
  });

  it("returns in_progress for medium-only issues (no high/critical)", () => {
    const draft = makeDraft({
      riskType: "new_output",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary.state).toBe("in_progress");
    expect(summary.mediumCount).toBeGreaterThanOrEqual(1);
  });

  it("issue counts are consistent with issues array length", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      missingInfo: ["input type", "output path"],
    });
    const summary = generateDraftReviewSummary(draft);

    expect(summary.issueCount).toBe(summary.issues.length);
    expect(summary.criticalCount + summary.highCount + summary.mediumCount + summary.lowCount)
      .toBe(summary.issueCount);
  });

  it("returns correct severity counts", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
      missingInfo: ["some info"],
    });
    const summary = generateDraftReviewSummary(draft);

    // delete → critical (destructive_operation)
    // local_modify suppress (riskType already covers it)
    // missingInfo → medium (missing_information)
    expect(summary.criticalCount).toBeGreaterThanOrEqual(1);
    expect(summary.mediumCount).toBeGreaterThanOrEqual(1);
  });

  it("summary has all required fields", () => {
    const draft = makeDraft({ riskType: "unknown" });
    const summary = generateDraftReviewSummary(draft);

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
  });
});

// ── Section 9: Edge Cases ────────────────────────────────────────────────────

describe("SkillDraftReview — Edge Cases", () => {
  it("handles draft with all risk types", () => {
    const riskTypes: SkillDraftRiskType[] = [
      "read_only",
      "new_output",
      "overwrite_modify",
      "delete",
      "dependency_install",
      "network_lookup",
      "unknown",
    ];

    for (const riskType of riskTypes) {
      const draft = makeDraft({ riskType } as Partial<SkillDraft>);
      // Ensure authorityBoundary is consistent with riskType for valid drafts
      if (riskType === "read_only") draft.authorityBoundary = "local_read_only";
      else if (riskType === "new_output" || riskType === "overwrite_modify" || riskType === "delete")
        draft.authorityBoundary = "local_modify";
      else if (riskType === "dependency_install") draft.authorityBoundary = "dependency_install";
      else if (riskType === "network_lookup") draft.authorityBoundary = "external_network";

      const summary = generateDraftReviewSummary(draft);
      expect(summary).toBeDefined();
      expect(summary.issues).toBeDefined();
      expect(typeof summary.requiresManualReview).toBe("boolean");
      expect(typeof summary.issueCount).toBe("number");
    }
  });

  it("handles draft with empty arrays", () => {
    const draft = makeDraft({
      inputTypes: [],
      outputTypes: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
    });
    const summary = generateDraftReviewSummary(draft);
    expect(summary).toBeDefined();
    // clean read_only should still pass
    expect(summary.decision).toBe("approved");
  });

  it("handles draft with very long missingInfo", () => {
    const draft = makeDraft({
      missingInfo: Array.from({ length: 100 }, (_, i) => `missing_field_${i}`),
    });
    const issues = generateReviewIssues(draft);
    const missingIssues = issues.filter((i) => i.field === "missingInfo");
    expect(missingIssues).toHaveLength(100);
  });

  it("issues are readonly (immutable by convention)", () => {
    const draft = makeDraft({
      riskType: "delete",
      authorityBoundary: "local_modify",
      isReadOnly: false,
      requiresUserConfirmation: true,
      requiresPreview: true,
    });
    const issues = generateReviewIssues(draft) as readonly SkillDraftReviewIssue[];

    // Verify each issue has readonly-compatible shape
    for (const issue of issues) {
      expect(typeof issue.category).toBe("string");
      expect(typeof issue.severity).toBe("string");
      expect(typeof issue.message).toBe("string");
    }
  });

  it("consistency: same summary shape across different drafts", () => {
    const drafts = [
      makeDraft(),
      makeDraft({ riskType: "delete", authorityBoundary: "local_modify", isReadOnly: false, requiresUserConfirmation: true, requiresPreview: true }),
      makeDraft({ missingInfo: ["test"] }),
      makeDraft({ reviewStatus: "rejected" }),
      makeDraft({ sourceIntentUserGoal: "" }),
    ];

    const summaryKeys = [
      "state", "decision", "issues", "recommendation",
      "requiresManualReview", "issueCount", "criticalCount",
      "highCount", "mediumCount", "lowCount",
    ] as const;

    for (const draft of drafts) {
      const summary = generateDraftReviewSummary(draft);
      for (const key of summaryKeys) {
        expect(summary).toHaveProperty(key);
      }
    }
  });
});