/**
 * SkillDraftReviewPanel — renderer-only review panel for SkillDraft review summaries.
 *
 * Composes SkillDraftCard, SkillDraftIssueList, and SummaryBadge
 * into a cohesive review surface.
 *
 * Displays:
 * - skillName / userGoal
 * - capabilityType / riskType
 * - authorityBoundary / approvalState
 * - reviewStatus / reviewState
 * - review issues with severity
 * - recommendation
 * - requiresConfirmation / requiresPreview
 *
 * Protocol-only — no execution, no IPC, no side effects.
 * No "Run Skill" button. No execution buttons.
 */

import type { SkillDraft } from "../../../shared/skillDraft";
import type { SkillDraftReviewSummary } from "../../../shared/skillDraftReview";
import { SkillDraftCard } from "./SkillDraftCard";
import { SkillDraftIssueList } from "./SkillDraftIssueList";
import {
  SkillDraftStateBadge,
  SkillDraftDecisionBadge,
  SkillDraftRecommendationBadge,
} from "./SkillDraftSummaryBadge";
import { cn } from "../../lib/utils";

// ── Props ────────────────────────────────────────────────────────────────────

export interface SkillDraftReviewPanelProps {
  draft: SkillDraft;
  summary: SkillDraftReviewSummary;
  /** Maximum issues shown before +N overflow. Undefined = show all. */
  maxIssues?: number;
  /** Whether to show the draft card in compact mode. */
  compactDraft?: boolean;
  className?: string;
}

// ── Count badge helper ───────────────────────────────────────────────────────

function CountBadge({ count, label }: { count: number; label: string }) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
        label === "critical" && "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
        label === "high" && "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
        label === "medium" && "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
        label === "low" && "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
      )}
    >
      {count} {label}
    </span>
  );
}

// ── ReviewPanel ──────────────────────────────────────────────────────────────

export function SkillDraftReviewPanel({
  draft,
  summary,
  maxIssues,
  compactDraft = false,
  className,
}: SkillDraftReviewPanelProps) {
  const hasIssues = summary.issueCount > 0;

  return (
    <div className={cn("space-y-4", className)}>
      {/* ── Section: Draft Details ── */}
      <div>
        <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
          Draft Details
        </h4>
        <SkillDraftCard draft={draft} compact={compactDraft} />
      </div>

      {/* ── Section: Review Summary ── */}
      <div>
        <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
          Review Summary
        </h4>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 space-y-3">
          {/* Top row: State, Decision, Recommendation */}
          <div className="flex flex-wrap items-center gap-2">
            <SkillDraftStateBadge state={summary.state} />
            <SkillDraftDecisionBadge decision={summary.decision} />
            <SkillDraftRecommendationBadge recommendation={summary.recommendation} />
          </div>

          {/* Manual review indicator */}
          {summary.requiresManualReview && (
            <p className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium">
              <span>⚠</span>
              <span>This draft requires manual human review before any action can be taken.</span>
            </p>
          )}

          {/* Issue counts */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[var(--color-text-muted)] font-medium">
              {summary.issueCount} issue{summary.issueCount !== 1 ? "s" : ""}:
            </span>
            <CountBadge count={summary.criticalCount} label="critical" />
            <CountBadge count={summary.highCount} label="high" />
            <CountBadge count={summary.mediumCount} label="medium" />
            <CountBadge count={summary.lowCount} label="low" />
          </div>
        </div>
      </div>

      {/* ── Section: Review Issues ── */}
      {hasIssues && (
        <div>
          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
            Issues
          </h4>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3">
            <SkillDraftIssueList issues={summary.issues} maxIssues={maxIssues} />
          </div>
        </div>
      )}
    </div>
  );
}