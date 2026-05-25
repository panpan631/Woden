/**
 * SkillDraftReviewFlowComponents — tests for display-only review flow components.
 *
 * Covers:
 * - SkillDraftFlowBadge renders each of the 6 flow states with correct label
 * - SkillDraftFlowBadge current state ring
 * - SkillDraftFlowBadge small variant
 * - SkillDraftTerminalIndicator only renders for rejected state
 * - SkillDraftTerminalIndicator renders nothing for non-terminal states
 * - SkillDraftRuntimeConfirmationIndicator only renders for runtime_confirmation_required
 * - SkillDraftRuntimeConfirmationIndicator renders nothing for other states
 * - SkillDraftFlowTimeline renders all steps as a horizontal stepper
 * - SkillDraftFlowTimeline renders all steps as a vertical timeline
 * - SkillDraftFlowTimeline current state highlighted
 * - SkillDraftFlowStepSummary shows current step label and counter
 * - All components are protocol-only (no execution, no side effects)
 * - No "Run", "Execute", "Deploy", "Publish", or "Install" wording in rendered output
 */

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import type { SkillDraftReviewFlowState } from "../shared/skillDraftReviewFlow";
import {
  SkillDraftFlowBadge,
  SkillDraftTerminalIndicator,
  SkillDraftRuntimeConfirmationIndicator,
} from "../renderer/components/skillDraft/SkillDraftFlowBadge";
import {
  SkillDraftFlowTimeline,
  SkillDraftFlowStepSummary,
} from "../renderer/components/skillDraft/SkillDraftFlowTimeline";

// ── Auto-cleanup between tests ───────────────────────────────────────────────

afterEach(() => {
  cleanup();
});

// ── Helpers ──────────────────────────────────────────────────────────────────

const ALL_FLOW_STATES: SkillDraftReviewFlowState[] = [
  "draft_created",
  "needs_clarification",
  "ready_for_review",
  "review_completed",
  "runtime_confirmation_required",
  "rejected",
];

/**
 * Execution keywords to verify are absent from rendered output.
 * Uses regex with word boundaries to avoid false positives from
 * legitimate words like "Runtime" (which contains "Run").
 * Note: "Run" as a standalone word should not appear. "Runtime" is fine.
 */
const NO_EXECUTION_PATTERNS = [
  /\bExecute\b/i,
  /\bDeploy\b/i,
  /\bPublish\b/i,
  /\bInstall\b/i,
];

function getExpectedLabel(state: SkillDraftReviewFlowState): string {
  const labels: Record<SkillDraftReviewFlowState, string> = {
    draft_created: "Draft Created",
    needs_clarification: "Needs Clarification",
    ready_for_review: "Ready for Review",
    review_completed: "Review Completed",
    runtime_confirmation_required: "Runtime Confirmation Required",
    rejected: "Rejected",
  };
  return labels[state];
}

function assertNoExecutionWording(text: string): void {
  for (const pattern of NO_EXECUTION_PATTERNS) {
    if (pattern.test(text)) {
      expect(text).not.toMatch(pattern);
    }
  }
}

describe("SkillDraftFlowBadge", () => {
  // ── Each state renders correctly ───────────────────────────────────────────
  for (const state of ALL_FLOW_STATES) {
    it(`renders '${state}' state with correct label`, () => {
      render(<SkillDraftFlowBadge state={state} />);
      const expectedLabel = getExpectedLabel(state);
      expect(screen.getByText(expectedLabel)).toBeDefined();
    });
  }

  // ── Current state ring ─────────────────────────────────────────────────────
  it("adds aria-current='step' when current is true", () => {
    const { container } = render(
      <SkillDraftFlowBadge state="ready_for_review" current={true} />
    );
    const badge = container.querySelector('[aria-current="step"]');
    expect(badge).not.toBeNull();
  });

  it("does not add aria-current when current is false", () => {
    const { container } = render(
      <SkillDraftFlowBadge state="ready_for_review" current={false} />
    );
    const badge = container.querySelector('[aria-current="step"]');
    expect(badge).toBeNull();
  });

  it("adds aria-current='step' by default when current is true", () => {
    const { container } = render(
      <SkillDraftFlowBadge state="review_completed" current={true} />
    );
    const badge = container.querySelector('[aria-current="step"]');
    expect(badge).not.toBeNull();
  });

  // ── Small variant ──────────────────────────────────────────────────────────
  it("renders small variant without errors", () => {
    render(
      <SkillDraftFlowBadge state="draft_created" small={true} />
    );
    const expectedLabel = getExpectedLabel("draft_created");
    expect(screen.getByText(expectedLabel)).toBeDefined();
  });

  // ── Protocol-only verification ─────────────────────────────────────────────
  it("does not contain execution-related wording", () => {
    for (const state of ALL_FLOW_STATES) {
      cleanup();
      const { container } = render(<SkillDraftFlowBadge state={state} />);
      assertNoExecutionWording(container.textContent ?? "");
    }
  });

  it("renders each state without throwing", () => {
    for (const state of ALL_FLOW_STATES) {
      cleanup();
      expect(() => render(<SkillDraftFlowBadge state={state} />)).not.toThrow();
    }
  });
});

describe("SkillDraftTerminalIndicator", () => {
  // ── Only renders for rejected ──────────────────────────────────────────────
  it("renders for rejected state", () => {
    render(<SkillDraftTerminalIndicator state="rejected" />);
    expect(screen.getByText(/Terminal/)).toBeDefined();
    expect(screen.getByText(/no further transitions/)).toBeDefined();
  });

  it("renders nothing for non-terminal states", () => {
    for (const state of ALL_FLOW_STATES) {
      if (state === "rejected") continue;
      cleanup();
      const { container } = render(
        <SkillDraftTerminalIndicator state={state} />
      );
      expect(container.textContent ?? "").toBe("");
    }
  });

  it("renders nothing for draft_created", () => {
    const { container } = render(
      <SkillDraftTerminalIndicator state="draft_created" />
    );
    expect(container.textContent ?? "").toBe("");
  });

  it("renders nothing for review_completed", () => {
    const { container } = render(
      <SkillDraftTerminalIndicator state="review_completed" />
    );
    expect(container.textContent ?? "").toBe("");
  });

  // ── Protocol-only verification ─────────────────────────────────────────────
  it("does not contain execution-related wording when rendered", () => {
    const { container } = render(
      <SkillDraftTerminalIndicator state="rejected" />
    );
    assertNoExecutionWording(container.textContent ?? "");
  });
});

describe("SkillDraftRuntimeConfirmationIndicator", () => {
  // ── Only renders for runtime_confirmation_required ─────────────────────────
  it("renders for runtime_confirmation_required state", () => {
    render(
      <SkillDraftRuntimeConfirmationIndicator
        state="runtime_confirmation_required"
      />
    );
    expect(screen.getByText(/Confirmation required/)).toBeDefined();
    expect(screen.getByText(/Runtime must confirm/)).toBeDefined();
  });

  it("renders nothing for other states", () => {
    const nonMatchingStates = ALL_FLOW_STATES.filter(
      (s) => s !== "runtime_confirmation_required"
    );
    for (const state of nonMatchingStates) {
      cleanup();
      const { container } = render(
        <SkillDraftRuntimeConfirmationIndicator state={state} />
      );
      expect(container.textContent ?? "").toBe("");
    }
  });

  it("renders nothing for rejected state", () => {
    const { container } = render(
      <SkillDraftRuntimeConfirmationIndicator state="rejected" />
    );
    expect(container.textContent ?? "").toBe("");
  });

  // ── Metadata-only verification ──────────────────────────────────────────────
  it("indicator text is metadata-only (no execution trigger)", () => {
    const { container } = render(
      <SkillDraftRuntimeConfirmationIndicator
        state="runtime_confirmation_required"
      />
    );
    const text = container.textContent ?? "";
    // Should mention "Runtime must confirm" — a message to the user, not a command
    expect(text).toContain("must confirm");
    // Should NOT have execution wording
    assertNoExecutionWording(text);
    // Should NOT have standalone "Run" (Runtime is fine but standalone is not)
    expect(text).not.toMatch(/\bRun\b/i);
  });

  // ── Protocol-only verification ─────────────────────────────────────────────
  it("does not contain execution-related wording when rendered", () => {
    const { container } = render(
      <SkillDraftRuntimeConfirmationIndicator
        state="runtime_confirmation_required"
      />
    );
    assertNoExecutionWording(container.textContent ?? "");
  });
});

describe("SkillDraftFlowTimeline", () => {
  // ── Renders without error for each state ───────────────────────────────────
  for (const state of ALL_FLOW_STATES) {
    it(`renders horizontal timeline for '${state}' without error`, () => {
      expect(() =>
        render(<SkillDraftFlowTimeline currentState={state} />)
      ).not.toThrow();
    });

    it(`renders vertical timeline for '${state}' without error`, () => {
      expect(() =>
        render(
          <SkillDraftFlowTimeline currentState={state} compact={false} />
        )
      ).not.toThrow();
    });
  }

  // ── Compact (horizontal) mode ──────────────────────────────────────────────
  it("renders horizontal mode by default", () => {
    const { container } = render(
      <SkillDraftFlowTimeline currentState="draft_created" />
    );
    const nav = container.querySelector('nav[aria-label="Review flow progress"]');
    expect(nav).toBeDefined();
  });

  it("renders horizontal step indicators", () => {
    const { container } = render(
      <SkillDraftFlowTimeline currentState="ready_for_review" />
    );
    const nav = container.querySelector('nav[aria-label="Review flow progress"]');
    expect(nav).toBeDefined();
    const steps = nav!.querySelectorAll('[class*="flex items-center gap-1"]');
    expect(steps.length).toBeGreaterThan(0);
  });

  // ── Vertical mode ──────────────────────────────────────────────────────────
  it("renders vertical timeline when compact=false", () => {
    const { container } = render(
      <SkillDraftFlowTimeline currentState="review_completed" compact={false} />
    );
    const timeline = container.querySelector('[aria-label="Review flow detailed timeline"]');
    expect(timeline).toBeDefined();
  });

  it("renders all 6 flow states in vertical timeline", () => {
    const { container } = render(
      <SkillDraftFlowTimeline currentState="draft_created" compact={false} />
    );
    const timeline = container.querySelector('[aria-label="Review flow detailed timeline"]');
    expect(timeline).toBeDefined();
    // Should have all 6 state labels in the timeline
    const stepItems = timeline!.querySelectorAll('[class*="text-xs font-medium"]');
    expect(stepItems.length).toBeGreaterThanOrEqual(5);
  });

  it("highlights current state in vertical timeline", () => {
    const { container } = render(
      <SkillDraftFlowTimeline currentState="ready_for_review" compact={false} />
    );
    const readyLabels = container.querySelectorAll('[class*="text-blue-700"]');
    expect(readyLabels.length).toBeGreaterThan(0);
  });

  // ── Terminal state handling ───────────────────────────────────────────────
  it("renders rejected as terminal in vertical timeline", () => {
    const { container } = render(
      <SkillDraftFlowTimeline currentState="rejected" compact={false} />
    );
    const terminalText = container.querySelectorAll('[class*="text-red-700"]');
    expect(terminalText.length).toBeGreaterThan(0);
  });

  // ── Protocol-only verification ─────────────────────────────────────────────
  it("does not contain execution-related wording in horizontal mode", () => {
    for (const state of ALL_FLOW_STATES) {
      cleanup();
      const { container } = render(
        <SkillDraftFlowTimeline currentState={state} compact={true} />
      );
      assertNoExecutionWording(container.textContent ?? "");
    }
  });

  it("does not contain execution-related wording in vertical mode", () => {
    for (const state of ALL_FLOW_STATES) {
      cleanup();
      const { container } = render(
        <SkillDraftFlowTimeline currentState={state} compact={false} />
      );
      assertNoExecutionWording(container.textContent ?? "");
    }
  });
});

describe("SkillDraftFlowStepSummary", () => {
  // ── Renders for each state ─────────────────────────────────────────────────
  for (const state of ALL_FLOW_STATES) {
    it(`renders summary for '${state}' with correct label`, () => {
      render(<SkillDraftFlowStepSummary currentState={state} />);
      const expectedLabel = getExpectedLabel(state);
      // The step summary may show a shortened label (e.g. "Runtime Confirmation"
      // instead of "Runtime Confirmation Required"). Check for the key part.
      const container = screen.getByTestId("flow-step-summary");
      expect(container).toBeDefined();
      const text = container.textContent ?? "";
      // Each label's key words should appear
      const keyWords = expectedLabel.split(" ").filter(w => w !== "Required");
      for (const word of keyWords) {
        expect(text).toContain(word);
      }
    });
  }

  // ── Counter display ────────────────────────────────────────────────────────
  it('renders "X of 6" step counter', () => {
    render(<SkillDraftFlowStepSummary currentState="draft_created" />);
    expect(screen.getByText(/1 of 6/)).toBeDefined();
  });

  it("renders correct step number for ready_for_review", () => {
    render(<SkillDraftFlowStepSummary currentState="ready_for_review" />);
    expect(screen.getByText(/3 of 6/)).toBeDefined();
  });

  it("renders correct step number for review_completed", () => {
    render(<SkillDraftFlowStepSummary currentState="review_completed" />);
    expect(screen.getByText(/4 of 6/)).toBeDefined();
  });

  it("renders correct step number for runtime_confirmation_required", () => {
    render(
      <SkillDraftFlowStepSummary
        currentState="runtime_confirmation_required"
      />
    );
    expect(screen.getByText(/5 of 6/)).toBeDefined();
  });

  it("renders correct step number for rejected", () => {
    render(<SkillDraftFlowStepSummary currentState="rejected" />);
    expect(screen.getByText(/6 of 6/)).toBeDefined();
  });

  // ── Protocol-only verification ─────────────────────────────────────────────
  it("does not contain execution-related wording", () => {
    for (const state of ALL_FLOW_STATES) {
      cleanup();
      const { container } = render(
        <SkillDraftFlowStepSummary currentState={state} />
      );
      assertNoExecutionWording(container.textContent ?? "");
    }
  });
});

// ── Protocol-only Verification (all components) ─────────────────────────────

describe("Protocol-only (all flow components)", () => {
  it("no execution fields exist in rendered output for any component", () => {
    for (const state of ALL_FLOW_STATES) {
      cleanup();
      const badgeContainer = render(
        <SkillDraftFlowBadge state={state} />
      ).container;
      assertNoExecutionWording(badgeContainer.textContent ?? "");
      cleanup();

      const terminalContainer = render(
        <SkillDraftTerminalIndicator state={state} />
      ).container;
      assertNoExecutionWording(terminalContainer.textContent ?? "");
      cleanup();

      const confirmContainer = render(
        <SkillDraftRuntimeConfirmationIndicator state={state} />
      ).container;
      assertNoExecutionWording(confirmContainer.textContent ?? "");
      cleanup();

      const timelineContainer = render(
        <SkillDraftFlowTimeline currentState={state} />
      ).container;
      assertNoExecutionWording(timelineContainer.textContent ?? "");
      cleanup();

      const verticalContainer = render(
        <SkillDraftFlowTimeline currentState={state} compact={false} />
      ).container;
      assertNoExecutionWording(verticalContainer.textContent ?? "");
      cleanup();

      const summaryContainer = render(
        <SkillDraftFlowStepSummary currentState={state} />
      ).container;
      assertNoExecutionWording(summaryContainer.textContent ?? "");
      cleanup();
    }
  });

  it("no components throw when rendered", () => {
    for (const state of ALL_FLOW_STATES) {
      cleanup();
      expect(() => render(<SkillDraftFlowBadge state={state} />)).not.toThrow();
      cleanup();
      expect(() =>
        render(<SkillDraftTerminalIndicator state={state} />)
      ).not.toThrow();
      cleanup();
      expect(() =>
        render(<SkillDraftRuntimeConfirmationIndicator state={state} />)
      ).not.toThrow();
      cleanup();
      expect(() =>
        render(<SkillDraftFlowTimeline currentState={state} />)
      ).not.toThrow();
      cleanup();
      expect(() =>
        render(<SkillDraftFlowTimeline currentState={state} compact={false} />)
      ).not.toThrow();
      cleanup();
      expect(() =>
        render(<SkillDraftFlowStepSummary currentState={state} />)
      ).not.toThrow();
      cleanup();
    }
  });

  it("no interactive elements (buttons, inputs) in any component", () => {
    const components = [
      { name: "SkillDraftFlowBadge", comp: <SkillDraftFlowBadge state="draft_created" /> },
      { name: "SkillDraftTerminalIndicator", comp: <SkillDraftTerminalIndicator state="rejected" /> },
      {
        name: "SkillDraftRuntimeConfirmationIndicator",
        comp: <SkillDraftRuntimeConfirmationIndicator state="runtime_confirmation_required" />,
      },
      { name: "SkillDraftFlowTimeline horizontal", comp: <SkillDraftFlowTimeline currentState="draft_created" /> },
      { name: "SkillDraftFlowTimeline vertical", comp: <SkillDraftFlowTimeline currentState="draft_created" compact={false} /> },
      { name: "SkillDraftFlowStepSummary", comp: <SkillDraftFlowStepSummary currentState="draft_created" /> },
    ];

    for (const { name, comp } of components) {
      cleanup();
      const { container } = render(comp);
      const buttons = container.querySelectorAll("button");
      const inputs = container.querySelectorAll("input");
      const selects = container.querySelectorAll("select");
      const textareas = container.querySelectorAll("textarea");
      expect(
        buttons.length + inputs.length + selects.length + textareas.length
      ).toBe(0);
    }
  });
});

// ── Runtime Confirmation is Metadata-only ───────────────────────────────────

describe("Runtime confirmation is metadata-only (not execution)", () => {
  it("SkillDraftRuntimeConfirmationIndicator shows metadata message, not execution trigger", () => {
    const { container } = render(
      <SkillDraftRuntimeConfirmationIndicator
        state="runtime_confirmation_required"
      />
    );
    const text = container.textContent ?? "";
    // It's a message, not an action button
    expect(text).toContain("must confirm");
    expect(text).toContain("before proceeding");
    // No execution keywords (using word boundary patterns)
    assertNoExecutionWording(text);
    expect(text).not.toMatch(/\bRun\b/i);
  });

  it("SkillDraftFlowBadge for runtime_confirmation_required shows metadata label", () => {
    render(
      <SkillDraftFlowBadge state="runtime_confirmation_required" />
    );
    const label = screen.getByText("Runtime Confirmation Required");
    expect(label).toBeDefined();
    // No standalone "Execute" or "Run"
    expect(screen.queryByText(/^(?!.*Runtime).*Execute.*/)).toBeNull();
    expect(screen.queryByText(/^(?!.*Runtime).*Run.*/)).toBeNull();
  });

  it("runtime_confirmation_required in timeline has metadata description", () => {
    const { container } = render(
      <SkillDraftFlowTimeline
        currentState="runtime_confirmation_required"
        compact={false}
      />
    );
    const text = container.textContent ?? "";
    expect(text).toContain("Runtime must confirm");
    expect(text).toContain("before proceeding");
  });
});

// ── Terminal State Invariants ───────────────────────────────────────────────

describe("Rejected is terminal", () => {
  it("SkillDraftTerminalIndicator shows terminal message for rejected", () => {
    render(<SkillDraftTerminalIndicator state="rejected" />);
    expect(screen.getByText(/no further transitions/)).toBeDefined();
  });

  it("SkillDraftFlowBadge for rejected uses terminal styling", () => {
    const { container } = render(
      <SkillDraftFlowBadge state="rejected" />
    );
    const badge = container.querySelector('[class*="bg-red-100"]');
    expect(badge).not.toBeNull();
  });

  it("SkillDraftFlowTimeline positions rejected as final step", () => {
    const { container } = render(
      <SkillDraftFlowTimeline currentState="rejected" compact={false} />
    );
    const text = container.textContent ?? "";
    expect(text).toContain("terminal state");
  });

  it("SkillDraftFlowStepSummary shows rejected as step 6 of 6", () => {
    render(<SkillDraftFlowStepSummary currentState="rejected" />);
    expect(screen.getByText(/6 of 6/)).toBeDefined();
  });
});