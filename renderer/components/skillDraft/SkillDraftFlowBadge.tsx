/**
 * SkillDraftFlowBadge — display-only badge for SkillDraft review flow states.
 *
 * Color-coded visual indicators for each of the 6 flow states:
 * - draft_created:                  Initial state — blue/gray
 * - needs_clarification:            Needs more info — purple
 * - ready_for_review:               Ready for human review — blue
 * - review_completed:               Review finished — green
 * - runtime_confirmation_required:  Runtime confirmation needed — amber
 * - rejected:                       Terminal state — red
 *
 * ════════════════════════════════════════════════════════════════════
 * Display-only: no execution, no IPC, no side effects.
 * No "Execute", "Run", "Deploy", "Publish", or "Install" wording.
 * ════════════════════════════════════════════════════════════════════
 */

import type { SkillDraftReviewFlowState } from "../../../shared/skillDraftReviewFlow";
import { cn } from "../../lib/utils";

// ── Flow State Display Config ────────────────────────────────────────────────

const FLOW_STATE_CONFIG: Record<SkillDraftReviewFlowState, { label: string; className: string; icon: string }> = {
  draft_created: {
    label: "Draft Created",
    className:
      "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800",
    icon: "○",
  },
  needs_clarification: {
    label: "Needs Clarification",
    className:
      "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800",
    icon: "?",
  },
  ready_for_review: {
    label: "Ready for Review",
    className:
      "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800",
    icon: "→",
  },
  review_completed: {
    label: "Review Completed",
    className:
      "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800",
    icon: "✓",
  },
  runtime_confirmation_required: {
    label: "Runtime Confirmation Required",
    className:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
    icon: "⚠",
  },
  rejected: {
    label: "Rejected",
    className:
      "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800",
    icon: "✕",
  },
};

// ── Props ────────────────────────────────────────────────────────────────────

export interface SkillDraftFlowBadgeProps {
  /** The flow state to display. */
  state: SkillDraftReviewFlowState;
  /** Optional: show as a larger "current state" badge with extra prominence. */
  current?: boolean;
  /** Optional: show as a smaller inline badge. */
  small?: boolean;
  className?: string;
}

// ── SkillDraftFlowBadge ──────────────────────────────────────────────────────

/**
 * Display badge for a SkillDraft review flow state.
 *
 * Pure display-only component — no execution, no IPC, no side effects.
 * Renders a color-coded badge with icon and human-readable label.
 *
 * @param props.state - The flow state to display
 * @param props.current - If true, renders with extra prominence (for "current state" display)
 * @param props.small - If true, renders in a compact inline size
 */
export function SkillDraftFlowBadge({
  state,
  current = false,
  small = false,
  className,
}: SkillDraftFlowBadgeProps) {
  const config = FLOW_STATE_CONFIG[state];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border font-medium leading-none",
        // Base sizing
        small ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]",
        // Current state prominence
        current && "ring-2 ring-offset-1 ring-[var(--color-ring)]",
        // Color config
        config.className,
        className,
      )}
      aria-current={current ? "step" : undefined}
    >
      <span className={cn("text-[11px]", small && "text-[9px]")}>
        {config.icon}
      </span>
      {config.label}
    </span>
  );
}

// ── Terminal State Indicator ─────────────────────────────────────────────────

export interface SkillDraftTerminalIndicatorProps {
  state: SkillDraftReviewFlowState;
  className?: string;
}

/**
 * Shows a visual indicator if the given state is terminal.
 *
 * Only renders when state is "rejected" — the sole terminal state.
 * Renders nothing for non-terminal states.
 */
export function SkillDraftTerminalIndicator({
  state,
  className,
}: SkillDraftTerminalIndicatorProps) {
  if (state !== "rejected") {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700 border border-red-200",
        "dark:bg-red-950/20 dark:text-red-400 dark:border-red-800",
        className,
      )}
    >
      <span>⛔</span>
      Terminal — no further transitions
    </span>
  );
}

// ── Runtime Confirmation Indicator ───────────────────────────────────────────

export interface SkillDraftRuntimeConfirmationIndicatorProps {
  state: SkillDraftReviewFlowState;
  className?: string;
}

/**
 * Shows a visual indicator if the flow is in runtime_confirmation_required state.
 *
 * This is metadata-only — it signals that the Runtime must confirm before
 * the draft proceeds, but this component does NOT trigger any execution.
 *
 * Only renders when state is "runtime_confirmation_required".
 * Renders nothing for other states.
 */
export function SkillDraftRuntimeConfirmationIndicator({
  state,
  className,
}: SkillDraftRuntimeConfirmationIndicatorProps) {
  if (state !== "runtime_confirmation_required") {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700 border border-amber-200",
        "dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-800",
        className,
      )}
    >
      <span>⚠</span>
      Confirmation required — Runtime must confirm before proceeding
    </span>
  );
}