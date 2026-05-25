/**
 * SkillDraftSummaryBadge — renderer-only display badge for review metadata.
 *
 * Communicates severity, recommendation, and review state with
 * color-coded visual indicators.
 *
 * Protocol-only — no execution, no IPC, no side effects.
 */

import type { SkillDraftReviewSeverity, SkillDraftReviewRecommendation, SkillDraftReviewState, SkillDraftReviewDecision } from "../../../shared/skillDraftReview";
import { cn } from "../../lib/utils";

// ── Severity Badge ───────────────────────────────────────────────────────────

const SEVERITY_CONFIG: Record<SkillDraftReviewSeverity, { label: string; className: string }> = {
  critical: {
    label: "CRITICAL",
    className: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800",
  },
  high: {
    label: "HIGH",
    className: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800",
  },
  medium: {
    label: "MEDIUM",
    className: "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800",
  },
  low: {
    label: "LOW",
    className: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800",
  },
};

export interface SkillDraftSeverityBadgeProps {
  severity: SkillDraftReviewSeverity;
  className?: string;
}

export function SkillDraftSeverityBadge({ severity, className }: SkillDraftSeverityBadgeProps) {
  const config = SEVERITY_CONFIG[severity];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none",
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  );
}

// ── Recommendation Badge ─────────────────────────────────────────────────────

const RECOMMENDATION_CONFIG: Record<SkillDraftReviewRecommendation, { label: string; className: string; icon: string }> = {
  request_clarification: {
    label: "Needs Clarification",
    className: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800",
    icon: "?",
  },
  allow_read_only: {
    label: "Safe to Run",
    className: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800",
    icon: "✓",
  },
  require_preview: {
    label: "Preview Required",
    className: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800",
    icon: "👁",
  },
  reject: {
    label: "Reject",
    className: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800",
    icon: "✕",
  },
  require_runtime_confirmation: {
    label: "Runtime Confirmation",
    className: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
    icon: "⚠",
  },
};

export interface SkillDraftRecommendationBadgeProps {
  recommendation: SkillDraftReviewRecommendation;
  className?: string;
}

export function SkillDraftRecommendationBadge({ recommendation, className }: SkillDraftRecommendationBadgeProps) {
  const config = RECOMMENDATION_CONFIG[recommendation];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-none",
        config.className,
        className,
      )}
    >
      <span className="text-[11px]">{config.icon}</span>
      {config.label}
    </span>
  );
}

// ── Review State Badge ───────────────────────────────────────────────────────

const STATE_CONFIG: Record<SkillDraftReviewState, { label: string; className: string }> = {
  pending: {
    label: "Pending",
    className: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700",
  },
  in_progress: {
    label: "In Progress",
    className: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800",
  },
  completed: {
    label: "Completed",
    className: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800",
  },
  requires_human: {
    label: "Needs Human Review",
    className: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
  },
};

export interface SkillDraftStateBadgeProps {
  state: SkillDraftReviewState;
  className?: string;
}

export function SkillDraftStateBadge({ state, className }: SkillDraftStateBadgeProps) {
  const config = STATE_CONFIG[state];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-none",
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  );
}

// ── Decision Badge ───────────────────────────────────────────────────────────

const DECISION_CONFIG: Record<SkillDraftReviewDecision, { label: string; className: string }> = {
  approved: {
    label: "Approved",
    className: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800",
  },
  changes_requested: {
    label: "Changes Requested",
    className: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800",
  },
};

export interface SkillDraftDecisionBadgeProps {
  decision: SkillDraftReviewDecision;
  className?: string;
}

export function SkillDraftDecisionBadge({ decision, className }: SkillDraftDecisionBadgeProps) {
  const config = DECISION_CONFIG[decision];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-none",
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  );
}