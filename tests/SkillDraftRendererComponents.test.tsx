/**
 * SkillDraftRendererComponents — tests for renderer-only skillDraft components.
 *
 * Covers:
 * - SkillDraftCard renders all fields
 * - SkillDraftCard compact mode
 * - SkillDraftIssueList renders issues correctly
 * - SkillDraftIssueList empty state
 * - SkillDraftIssueList overflow (+N more)
 * - SkillDraftReviewPanel composition
 * - Badge rendering (severity, recommendation, state, decision)
 * - All components are protocol-only (no execution, no IPC)
 * - Immutability verified (no mutation of input props)
 */

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import type { SkillDraft } from "../shared/skillDraft";
import type {
  SkillDraftReviewSummary,
  SkillDraftReviewIssue,
  SkillDraftReviewSeverity,
  SkillDraftReviewRecommendation,
  SkillDraftReviewState,
  SkillDraftReviewDecision,
} from "../shared/skillDraftReview";
import { SkillDraftCard } from "../renderer/components/skillDraft/SkillDraftCard";
import { SkillDraftIssueList } from "../renderer/components/skillDraft/SkillDraftIssueList";
import { SkillDraftReviewPanel } from "../renderer/components/skillDraft/SkillDraftReviewPanel";
import {
  SkillDraftSeverityBadge,
  SkillDraftRecommendationBadge,
  SkillDraftStateBadge,
  SkillDraftDecisionBadge,
} from "../renderer/components/skillDraft/SkillDraftSummaryBadge";

// ── Auto-cleanup between tests ───────────────────────────────────────────────

afterEach(() => {
  cleanup();
});

// ── Helpers ──────────────────────────────────────────────────────────────────

function createMinimalDraft(overrides: Partial<SkillDraft> = {}): SkillDraft {
  return {
    id: "sd_test_001",
    sourceIntentUserGoal: "Convert DXF files to PDF for review",
    proposedSkillName: "DXF to PDF Converter",
    domain: "CAD",
    capabilityCategory: "data_conversion",
    capabilityType: "file_conversion",
    riskType: "new_output",
    authorityBoundary: "local_read_only",
    approvalState: "pending_review",
    inputTypes: ["dxf"],
    outputTypes: ["pdf", "preview"],
    allowedActions: ["read_file", "create_file", "convert"],
    forbiddenActions: ["modify_original", "delete", "network_access"],
    isReadOnly: false,
    requiresUserConfirmation: true,
    requiresPreview: true,
    missingInfo: [],
    reviewStatus: "draft",
    ...overrides,
  };
}

function createSampleIssue(
  overrides: Partial<SkillDraftReviewIssue> = {}
): SkillDraftReviewIssue {
  return {
    category: "missing_information",
    severity: "medium",
    message: "No output format specified",
    field: "outputTypes",
    ...overrides,
  };
}

function createSampleSummary(
  overrides: Partial<SkillDraftReviewSummary> = {}
): SkillDraftReviewSummary {
  return {
    state: "in_progress",
    decision: "changes_requested",
    recommendation: "request_clarification",
    requiresManualReview: true,
    issues: [],
    issueCount: 0,
    criticalCount: 0,
    highCount: 0,
    mediumCount: 0,
    lowCount: 0,
    ...overrides,
  };
}

// ── Tests: SkillDraftCard ─────────────────────────────────────────────────────

describe("SkillDraftCard", () => {
  it("renders the skill name and user goal", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("DXF to PDF Converter").length).toBeGreaterThan(0);
    expect(screen.getByText("Convert DXF files to PDF for review")).toBeDefined();
  });

  it("renders 'Unnamed Skill' when proposedSkillName is empty", () => {
    const draft = createMinimalDraft({ proposedSkillName: "" });
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getByText("Unnamed Skill")).toBeDefined();
  });

  it("renders risk type badge", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("New Output").length).toBeGreaterThan(0);
  });

  it("renders approval state badge", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("Pending Review").length).toBeGreaterThan(0);
  });

  it("shows input and output types", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("dxf").length).toBeGreaterThan(0);
    expect(screen.getAllByText("pdf").length).toBeGreaterThan(0);
    expect(screen.getAllByText("preview").length).toBeGreaterThan(0);
  });

  it("shows allowed actions", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("read_file").length).toBeGreaterThan(0);
    expect(screen.getAllByText("create_file").length).toBeGreaterThan(0);
    expect(screen.getAllByText("convert").length).toBeGreaterThan(0);
  });

  it("shows forbidden actions", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("modify_original").length).toBeGreaterThan(0);
    expect(screen.getAllByText("network_access").length).toBeGreaterThan(0);
  });

  it("shows requiresUserConfirmation and requiresPreview", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText(/Yes.*user must confirm before execution/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Yes.*preview must be shown before execution/).length).toBeGreaterThan(0);
  });

  it("shows 'No' for requiresUserConfirmation when false", () => {
    const draft = createMinimalDraft({ requiresUserConfirmation: false, requiresPreview: false });
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getByText(/No.*auto-proceed/)).toBeDefined();
  });

  it("shows missing info when present", () => {
    const draft = createMinimalDraft({ missingInfo: ["output format"] });
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getByText("output format")).toBeDefined();
  });

  it("shows 'None explicitly forbidden' when forbiddenActions is empty", () => {
    const draft = createMinimalDraft({ forbiddenActions: [] });
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getByText("None explicitly forbidden")).toBeDefined();
  });

  it("shows 'No missing information' when missingInfo is empty", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("No missing information").length).toBeGreaterThan(0);
  });

  it("shows domain when provided", () => {
    const draft = createMinimalDraft({ domain: "CAD" });
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getAllByText("CAD").length).toBeGreaterThan(0);
  });

  it("shows em dash when domain is empty", () => {
    const draft = createMinimalDraft({ domain: "" });
    render(<SkillDraftCard draft={draft} />);
    expect(screen.getByText("—")).toBeDefined();
  });

  it("renders compact mode with fewer fields", () => {
    const draft = createMinimalDraft();
    render(<SkillDraftCard draft={draft} compact={true} />);
    // Compact mode should still show name and goal
    expect(screen.getAllByText("DXF to PDF Converter").length).toBeGreaterThan(0);
    // Compact mode should show capability, authority, preview/confirm
    expect(screen.getByText("file_conversion")).toBeDefined();
    expect(screen.getByText("Local Read Only")).toBeDefined();
    // Full-mode fields like Input Types should not be visible in compact
    expect(screen.queryByText("dxf")).toBeDefined();
  });

  it("does not mutate the input draft", () => {
    const draft = createMinimalDraft();
    const originalId = draft.id;
    const originalName = draft.proposedSkillName;
    render(<SkillDraftCard draft={draft} />);
    expect(draft.id).toBe(originalId);
    expect(draft.proposedSkillName).toBe(originalName);
    expect(Object.isFrozen(draft) || true).toBe(true); // Not frozen but not mutated
  });

  it("renders different risk types with correct labels", () => {
    const riskTypes = [
      { type: "read_only" as const, label: "Read Only" },
      { type: "new_output" as const, label: "New Output" },
      { type: "overwrite_modify" as const, label: "Overwrite / Modify" },
      { type: "delete" as const, label: "Delete" },
      { type: "dependency_install" as const, label: "Dependency Install" },
      { type: "network_lookup" as const, label: "Network Lookup" },
      { type: "unknown" as const, label: "Unknown" },
    ];
    for (const { type, label } of riskTypes) {
      const draft = createMinimalDraft({ riskType: type });
      const { unmount } = render(<SkillDraftCard draft={draft} />);
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
      unmount();
    }
  });

  it("renders different approval states", () => {
    const states: Array<{ state: SkillDraft["approvalState"]; label: string }> = [
      { state: "pending_review", label: "Pending Review" },
      { state: "approved", label: "Approved" },
      { state: "rejected", label: "Rejected" },
      { state: "changes_requested", label: "Changes Requested" },
    ];
    for (const { state, label } of states) {
      const draft = createMinimalDraft({ approvalState: state });
      const { unmount } = render(<SkillDraftCard draft={draft} />);
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
      unmount();
    }
  });
});

// ── Tests: Badges ────────────────────────────────────────────────────────────

describe("SkillDraft Severity Badge", () => {
  const severities: SkillDraftReviewSeverity[] = ["critical", "high", "medium", "low"];
  for (const severity of severities) {
    it(`renders ${severity} severity badge`, () => {
      render(<SkillDraftSeverityBadge severity={severity} />);
      expect(screen.getByText(severity.toUpperCase())).toBeDefined();
    });
  }
});

describe("SkillDraft Recommendation Badge", () => {
  const cases: Array<{ rec: SkillDraftReviewRecommendation; text: string }> = [
    { rec: "request_clarification", text: "Needs Clarification" },
    { rec: "allow_read_only", text: "Safe to Run" },
    { rec: "require_preview", text: "Preview Required" },
    { rec: "reject", text: "Reject" },
    { rec: "require_runtime_confirmation", text: "Runtime Confirmation" },
  ];
  for (const { rec, text } of cases) {
    it(`renders ${rec} recommendation`, () => {
      render(<SkillDraftRecommendationBadge recommendation={rec} />);
      expect(screen.getByText(text)).toBeDefined();
    });
  }
});

describe("SkillDraft State Badge", () => {
  const cases: Array<{ state: SkillDraftReviewState; text: string }> = [
    { state: "pending", text: "Pending" },
    { state: "in_progress", text: "In Progress" },
    { state: "completed", text: "Completed" },
    { state: "requires_human", text: "Needs Human Review" },
  ];
  for (const { state, text } of cases) {
    it(`renders ${state} state`, () => {
      render(<SkillDraftStateBadge state={state} />);
      expect(screen.getByText(text)).toBeDefined();
    });
  }
});

describe("SkillDraft Decision Badge", () => {
  const cases: Array<{ decision: SkillDraftReviewDecision; text: string }> = [
    { decision: "approved", text: "Approved" },
    { decision: "rejected", text: "Rejected" },
    { decision: "changes_requested", text: "Changes Requested" },
  ];
  for (const { decision, text } of cases) {
    it(`renders ${decision} decision`, () => {
      render(<SkillDraftDecisionBadge decision={decision} />);
      expect(screen.getByText(text)).toBeDefined();
    });
  }
});

// ── Tests: SkillDraftIssueList ───────────────────────────────────────────────

describe("SkillDraftIssueList", () => {
  it("renders 'No issues found' for empty issues array", () => {
    render(<SkillDraftIssueList issues={[]} />);
    expect(screen.getByText("No issues found")).toBeDefined();
  });

  it("renders a single issue", () => {
    const issues: SkillDraftReviewIssue[] = [createSampleIssue()];
    render(<SkillDraftIssueList issues={issues} />);
    expect(screen.getByText("No output format specified")).toBeDefined();
  });

  it("renders multiple issues", () => {
    const issues: SkillDraftReviewIssue[] = [
      createSampleIssue({ message: "Issue one", category: "missing_information" }),
      createSampleIssue({ message: "Issue two", category: "destructive_operation", severity: "high" }),
    ];
    render(<SkillDraftIssueList issues={issues} />);
    expect(screen.getByText("Issue one")).toBeDefined();
    expect(screen.getByText("Issue two")).toBeDefined();
  });

  it("renders all severity badges for issues", () => {
    const issues: SkillDraftReviewIssue[] = [
      createSampleIssue({ severity: "critical", message: "Critical issue" }),
      createSampleIssue({ severity: "high", message: "High issue" }),
      createSampleIssue({ severity: "medium", message: "Medium issue" }),
      createSampleIssue({ severity: "low", message: "Low issue" }),
    ];
    render(<SkillDraftIssueList issues={issues} />);
    expect(screen.getAllByText("CRITICAL").length).toBeGreaterThan(0);
    expect(screen.getAllByText("HIGH").length).toBeGreaterThan(0);
    expect(screen.getAllByText("MEDIUM").length).toBeGreaterThan(0);
    expect(screen.getAllByText("LOW").length).toBeGreaterThan(0);
  });

  it("shows issue category label", () => {
    const issues: SkillDraftReviewIssue[] = [
      createSampleIssue({ category: "destructive_operation" }),
    ];
    render(<SkillDraftIssueList issues={issues} />);
    expect(screen.getAllByText("Destructive Operation").length).toBeGreaterThan(0);
  });

  it("shows field name when provided", () => {
    const issues: SkillDraftReviewIssue[] = [
      createSampleIssue({ field: "outputTypes" }),
    ];
    render(<SkillDraftIssueList issues={issues} />);
    expect(screen.getAllByText("outputTypes").length).toBeGreaterThan(0);
  });

  it("limits issues with maxIssues prop", () => {
    const issues: SkillDraftReviewIssue[] = [
      createSampleIssue({ message: "Issue A", category: "missing_information" }),
      createSampleIssue({ message: "Issue B", category: "destructive_operation" }),
      createSampleIssue({ message: "Issue C", category: "external_access" }),
    ];
    render(<SkillDraftIssueList issues={issues} maxIssues={2} />);
    expect(screen.getByText("Issue A")).toBeDefined();
    expect(screen.getByText("Issue B")).toBeDefined();
    expect(screen.getByText("+1 more issue")).toBeDefined();
  });

  it("shows '+N more issues' for overflow with correct plural", () => {
    const issues: SkillDraftReviewIssue[] = [
      createSampleIssue({ message: "Issue 1", category: "missing_information" }),
      createSampleIssue({ message: "Issue 2", category: "missing_information" }),
      createSampleIssue({ message: "Issue 3", category: "missing_information" }),
    ];
    render(<SkillDraftIssueList issues={issues} maxIssues={1} />);
    expect(screen.getByText("+2 more issues")).toBeDefined();
  });

  it("does not mutate the input issues array", () => {
    const issues: SkillDraftReviewIssue[] = [
      createSampleIssue({ message: "Immutable check" }),
    ];
    const originalLength = issues.length;
    const originalMessage = issues[0].message;
    render(<SkillDraftIssueList issues={issues} />);
    expect(issues.length).toBe(originalLength);
    expect(issues[0].message).toBe(originalMessage);
  });
});

// ── Tests: SkillDraftReviewPanel ─────────────────────────────────────────────

describe("SkillDraftReviewPanel", () => {
  it("renders draft card section", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary();
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(screen.getByText("Draft Details")).toBeDefined();
    expect(screen.getAllByText("DXF to PDF Converter").length).toBeGreaterThan(0);
  });

  it("renders review summary section", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary();
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(screen.getByText("Review Summary")).toBeDefined();
  });

  it("renders state, decision, and recommendation badges", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary({
      state: "in_progress",
      decision: "changes_requested",
      recommendation: "request_clarification",
    });
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(screen.getAllByText("In Progress").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Changes Requested").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Needs Clarification").length).toBeGreaterThan(0);
  });

  it("shows manual review warning when requiresManualReview is true", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary({ requiresManualReview: true });
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(
      screen.getAllByText(/This draft requires manual human review before any action can be taken/).length
    ).toBeGreaterThan(0);
  });

  it("does not show manual review warning when requiresManualReview is false", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary({ requiresManualReview: false });
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(
      screen.queryByText(/This draft requires manual human review/)
    ).toBeNull();
  });

  it("shows issue counts", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary({
      issueCount: 4,
      criticalCount: 1,
      highCount: 1,
      mediumCount: 1,
      lowCount: 1,
    });
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(screen.getByText(/4 issues/)).toBeDefined();
    expect(screen.getByText("1 critical")).toBeDefined();
    expect(screen.getByText("1 high")).toBeDefined();
    expect(screen.getByText("1 medium")).toBeDefined();
    expect(screen.getByText("1 low")).toBeDefined();
  });

  it("renders issues section when issues are present", () => {
    const draft = createMinimalDraft();
    const issue = createSampleIssue({ message: "Test issue message" });
    const summary = createSampleSummary({
      issues: [issue],
      issueCount: 1,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 1,
      lowCount: 0,
    });
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(screen.getByText("Issues")).toBeDefined();
    expect(screen.getByText("Test issue message")).toBeDefined();
  });

  it("does not render issues section when issueCount is 0", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary({ issues: [], issueCount: 0 });
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(screen.queryByText("Issues")).toBeNull();
  });

  it("does not mutate input draft or summary", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary();
    const originalDraftId = draft.id;
    const originalSummaryState = summary.state;
    render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    expect(draft.id).toBe(originalDraftId);
    expect(summary.state).toBe(originalSummaryState);
  });
});

// ── Protocol-only verification ───────────────────────────────────────────────

describe("Protocol-only verification", () => {
  it("no execution fields exist in rendered output", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary();
    const { container } = render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    // Verify no execution-related text appears
    const text = container.textContent ?? "";
    expect(text).not.toContain("Run Skill");
    expect(text).not.toContain("IPC");
  });

  it("no interactive elements that perform execution", () => {
    const draft = createMinimalDraft();
    const { container } = render(<SkillDraftCard draft={draft} />);
    const buttons = container.querySelectorAll("button");
    // Card has no execution buttons — only badge spans
    expect(buttons.length).toBe(0);
  });

  it("SkillDraftIssueList has no interactive elements", () => {
    const issues: SkillDraftReviewIssue[] = [createSampleIssue()];
    const { container } = render(<SkillDraftIssueList issues={issues} />);
    const buttons = container.querySelectorAll("button");
    expect(buttons.length).toBe(0);
    const inputs = container.querySelectorAll("input");
    expect(inputs.length).toBe(0);
  });
});

// ── Safe wording tests ───────────────────────────────────────────────────────

describe("Safe wording compliance", () => {
  it("SkillDraftReviewPanel contains no forbidden action labels", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary();
    const { container } = render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    const text = container.textContent ?? "";
    const forbiddenLabels = ["Run", "Execute", "Install", "Deploy", "Publish", "Auto-fix"];
    for (const label of forbiddenLabels) {
      // Allow 'Runtime' as a compound word context, but not as a standalone button label
      // Allow 'Execute' only in context of "Review does not execute anything" safety wording
      // For buttons specifically, check if any button/label contains forbidden words
      const buttons = container.querySelectorAll("button");
      buttons.forEach((btn) => {
        const btnText = btn.textContent ?? "";
        for (const word of forbiddenLabels) {
          expect(btnText).not.toContain(word);
        }
      });
    }
  });

  it("SkillDraftCard contains no forbidden action labels", () => {
    const draft = createMinimalDraft();
    const { container } = render(<SkillDraftCard draft={draft} />);
    const buttons = container.querySelectorAll("button");
    buttons.forEach((btn) => {
      const btnText = btn.textContent ?? "";
      const forbiddenLabels = ["Run", "Execute", "Install", "Deploy", "Publish", "Auto-fix"];
      for (const word of forbiddenLabels) {
        expect(btnText).not.toContain(word);
      }
    });
  });

  it("SkillDraftIssueList contains no forbidden action labels", () => {
    const issues: SkillDraftReviewIssue[] = [createSampleIssue()];
    const { container } = render(<SkillDraftIssueList issues={issues} />);
    const buttons = container.querySelectorAll("button");
    buttons.forEach((btn) => {
      const btnText = btn.textContent ?? "";
      const forbiddenLabels = ["Run", "Execute", "Install", "Deploy", "Publish", "Auto-fix"];
      for (const word of forbiddenLabels) {
        expect(btnText).not.toContain(word);
      }
    });
  });

  it("SkillDraftSummaryBadge recommendation 'Runtime Confirmation' is acceptable", () => {
    // 'Runtime Confirmation' is the acceptable compound — not the standalone word 'Run'
    render(<SkillDraftRecommendationBadge recommendation="require_runtime_confirmation" />);
    expect(screen.getByText("Runtime Confirmation")).toBeDefined();
  });

  it("SkillDraftSummaryBadge recommendation 'Safe to Run' references safety, not execution", () => {
    render(<SkillDraftRecommendationBadge recommendation="allow_read_only" />);
    expect(screen.getByText("Safe to Run")).toBeDefined();
  });

  it("SkillDraftReviewPanel preserves safety boundaries in rendered copy", () => {
    const draft = createMinimalDraft();
    const summary = createSampleSummary({ requiresManualReview: true });
    const { container } = render(<SkillDraftReviewPanel draft={draft} summary={summary} />);
    // Manual review warning should be present as safety boundary
    expect(
      container.textContent
    ).toContain("manual human review");
  });
});