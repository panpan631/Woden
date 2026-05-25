/**
 * SkillDraftFlowTimeline — display-only visual timeline of review flow states.
 *
 * Shows all 6 possible flow states as a linear timeline, with the current
 * state highlighted and completed states visually marked.
 *
 * Flow order:
 *   1. draft_created
 *   2. needs_clarification   (optional loop)
 *   3. ready_for_review
 *   4. review_completed
 *   5. runtime_confirmation_required   (optional gateway)
 *   6. rejected                        (terminal, shown orphaned)
 *
 * ════════════════════════════════════════════════════════════════════
 * Display-only: no execution, no IPC, no side effects.
 * No "Execute", "Run", "Deploy", "Publish", or "Install" wording.
 * ════════════════════════════════════════════════════════════════════
 */

import type { SkillDraftReviewFlowState } from "../../../shared/skillDraftReviewFlow";
import { cn } from "../../lib/utils";

// ── Timeline Step Order ──────────────────────────────────────────────────────

/**
 * Canonical order of flow states in the timeline.
 * This defines the visual progression from left to right / top to bottom.
 */
const FLOW_STEPS: SkillDraftReviewFlowState[] = [
  "draft_created",
  "needs_clarification",
  "ready_for_review",
  "review_completed",
  "runtime_confirmation_required",
  "rejected",
];

// ── Step Display Config ──────────────────────────────────────────────────────

const STEP_CONFIG: Record<
  SkillDraftReviewFlowState,
  { label: string; icon: string; description: string }
> = {
  draft_created: {
    label: "Draft Created",
    icon: "○",
    description: "Skill draft has been created and is awaiting review setup",
  },
  needs_clarification: {
    label: "Needs Clarification",
    icon: "?",
    description: "Draft is missing information or requires clarification",
  },
  ready_for_review: {
    label: "Ready for Review",
    icon: "→",
    description: "Draft is complete and ready for human review",
  },
  review_completed: {
    label: "Review Completed",
    icon: "✓",
    description: "Human review has completed with a decision",
  },
  runtime_confirmation_required: {
    label: "Runtime Confirmation",
    icon: "⚠",
    description: "Runtime must confirm before proceeding further",
  },
  rejected: {
    label: "Rejected",
    icon: "✕",
    description: "Draft has been rejected — terminal state",
  },
};

// ── Step Status Helpers ──────────────────────────────────────────────────────

type StepStatus = "completed" | "current" | "pending" | "skipped" | "terminal";

function getStepStatus(
  step: SkillDraftReviewFlowState,
  currentState: SkillDraftReviewFlowState,
): StepStatus {
  // Rejected is the terminal state — if current, show as terminal
  if (step === "rejected") {
    if (step === currentState) return "terminal";
    // Rejected is never "completed" in the happy path
    return "pending";
  }

  // runtime_confirmation_required is a gateway
  if (step === "runtime_confirmation_required") {
    if (step === currentState) return "current";
    // Has it been passed?
    return "pending";
  }

  // needs_clarification is optional — only "completed" if current or passed
  if (step === "needs_clarification") {
    if (step === currentState) return "current";
    return "pending";
  }

  // Linear check for other states
  if (step === currentState) return "current";

  const stepIndex = FLOW_STEPS.indexOf(step);
  const currentIndex = FLOW_STEPS.indexOf(currentState);

  if (currentState === "rejected") {
    // All non-terminal steps before rejected are "skipped"
    return "skipped";
  }

  if (stepIndex < currentIndex) return "completed";
  return "pending";
}

// ── Horizontal Timeline ──────────────────────────────────────────────────────

export interface SkillDraftFlowTimelineProps {
  /** The current flow state. */
  currentState: SkillDraftReviewFlowState;
  /** If true, render in compact (horizontal) mode. Default: true for horizontal. */
  compact?: boolean;
  className?: string;
}

/**
 * Visual timeline showing the progression of flow states.
 *
 * Renders as a horizontal step indicator when compact (default),
 * or as a vertical timeline list when compact is false.
 */
export function SkillDraftFlowTimeline({
  currentState,
  compact = true,
  className,
}: SkillDraftFlowTimelineProps) {
  if (compact) {
    return (
      <HorizontalTimeline currentState={currentState} className={className} />
    );
  }

  return (
    <VerticalTimeline currentState={currentState} className={className} />
  );
}

// ── Horizontal Timeline (compact) ────────────────────────────────────────────

function HorizontalTimeline({
  currentState,
  className,
}: {
  currentState: SkillDraftReviewFlowState;
  className?: string;
}) {
  // Filter to a reasonable set for horizontal display (skip optional steps visually)
  const displaySteps: SkillDraftReviewFlowState[] = [
    "draft_created",
    "ready_for_review",
    "review_completed",
    "rejected",
  ];

  return (
    <nav
      aria-label="Review flow progress"
      className={cn("flex items-center gap-0", className)}
    >
      {displaySteps.map((step, index) => {
        const status = getStepStatus(step, currentState);
        const config = STEP_CONFIG[step];
        const isLast = index === displaySteps.length - 1;

        return (
          <div key={step} className="flex items-center">
            {/* Step indicator */}
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-medium leading-none border",
                // Status styles
                status === "completed" &&
                  "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800",
                status === "current" &&
                  "bg-blue-50 text-blue-700 border-blue-300 ring-1 ring-blue-300 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-700",
                status === "pending" &&
                  "bg-gray-50 text-gray-400 border-gray-200 dark:bg-gray-800 dark:text-gray-500 dark:border-gray-700",
                status === "skipped" &&
                  "bg-red-50 text-red-400 border-red-200 line-through dark:bg-red-950/20 dark:text-red-500 dark:border-red-800",
                status === "terminal" &&
                  "bg-red-100 text-red-700 border-red-300 ring-1 ring-red-300 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800",
              )}
            >
              <span className="text-[10px]">{config.icon}</span>
              <span>{config.label}</span>
            </div>

            {/* Connector line */}
            {!isLast && (
              <div
                className={cn(
                  "w-6 h-px mx-1",
                  status === "completed"
                    ? "bg-green-300 dark:bg-green-700"
                    : "bg-gray-200 dark:bg-gray-700",
                )}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}

// ── Vertical Timeline ────────────────────────────────────────────────────────

function VerticalTimeline({
  currentState,
  className,
}: {
  currentState: SkillDraftReviewFlowState;
  className?: string;
}) {
  return (
    <div
      aria-label="Review flow detailed timeline"
      className={cn("space-y-0", className)}
    >
      {FLOW_STEPS.map((step, index) => {
        const status = getStepStatus(step, currentState);
        const config = STEP_CONFIG[step];
        const isLast = index === FLOW_STEPS.length - 1;

        return (
          <div key={step} className="flex items-stretch">
            {/* Timeline column */}
            <div className="flex flex-col items-center mr-3">
              {/* Connector line above */}
              {index > 0 && (
                <div
                  className={cn(
                    "w-px h-4",
                    status === "completed"
                      ? "bg-green-300 dark:bg-green-700"
                      : status === "current"
                        ? "bg-blue-300 dark:bg-blue-700"
                        : "bg-gray-200 dark:bg-gray-700",
                  )}
                />
              )}

              {/* Step dot */}
              <div
                className={cn(
                  "flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold border-2 shrink-0",
                  status === "completed" &&
                    "bg-green-100 text-green-700 border-green-400 dark:bg-green-900/30 dark:text-green-400 dark:border-green-600",
                  status === "current" &&
                    "bg-blue-100 text-blue-700 border-blue-500 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-500",
                  status === "pending" &&
                    "bg-gray-100 text-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-500 dark:border-gray-600",
                  status === "skipped" &&
                    "bg-red-50 text-red-400 border-red-300 dark:bg-red-950/20 dark:text-red-500 dark:border-red-700",
                  status === "terminal" &&
                    "bg-red-100 text-red-700 border-red-500 dark:bg-red-950/30 dark:text-red-400 dark:border-red-500",
                )}
              >
                {config.icon}
              </div>

              {/* Connector line below */}
              {!isLast && (
                <div
                  className={cn(
                    "w-px flex-1 min-h-[24px]",
                    status === "completed"
                      ? "bg-green-300 dark:bg-green-700"
                      : status === "current" &&
                          ["draft_created", "needs_clarification", "ready_for_review"].includes(step)
                        ? "bg-blue-300 dark:bg-blue-700"
                        : "bg-gray-200 dark:bg-gray-700",
                  )}
                />
              )}
            </div>

            {/* Step content */}
            <div
              className={cn(
                "pb-4 pt-0.5",
                isLast && "pb-0",
              )}
            >
              <div
                className={cn(
                  "text-xs font-medium",
                  status === "completed" && "text-green-700 dark:text-green-400",
                  status === "current" && "text-blue-700 dark:text-blue-400 font-semibold",
                  status === "pending" && "text-gray-400 dark:text-gray-500",
                  status === "skipped" && "text-red-400 dark:text-red-500 line-through",
                  status === "terminal" && "text-red-700 dark:text-red-400 font-semibold",
                )}
              >
                {config.label}
              </div>
              <div
                className={cn(
                  "text-[10px] mt-0.5",
                  status === "current"
                    ? "text-blue-600 dark:text-blue-300"
                    : "text-gray-400 dark:text-gray-500",
                )}
              >
                {config.description}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Flow Step Helper ─────────────────────────────────────────────────────────

export interface SkillDraftFlowStepSummaryProps {
  /** The current flow state. */
  currentState: SkillDraftReviewFlowState;
  className?: string;
}

/**
 * Compact single-line summary of the current flow step.
 * Shows the current step icon, label, and "step X of Y" counter.
 */
export function SkillDraftFlowStepSummary({
  currentState,
  className,
}: SkillDraftFlowStepSummaryProps) {
  const config = STEP_CONFIG[currentState];
  const currentIndex = FLOW_STEPS.indexOf(currentState) + 1;
  const totalSteps = FLOW_STEPS.length;

  return (
    <div
      data-testid="flow-step-summary"
      className={cn(
        "inline-flex items-center gap-2 text-xs text-[var(--color-text-muted)]",
        className,
      )}
    >
      <span className="text-sm">{config.icon}</span>
      <span className="font-medium text-[var(--color-text-primary)]">
        {config.label}
      </span>
      <span className="text-gray-400 dark:text-gray-500">
        ({currentIndex} of {totalSteps})
      </span>
    </div>
  );
}