/**
 * SkillDraftIssueList — renderer-only issue display list.
 *
 * Presents review issues with severity badge, category, message, and
 * optional field reference. Read-only — no actions, no execution.
 *
 * Protocol-only — no IPC, no side effects.
 */

import type { SkillDraftReviewIssue } from "../../../shared/skillDraftReview";
import { SkillDraftSeverityBadge } from "./SkillDraftSummaryBadge";
import { cn } from "../../lib/utils";

// ── Category labels ──────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  missing_information: "Missing Information",
  destructive_operation: "Destructive Operation",
  external_access: "External Access",
  overwrite_risk: "Overwrite Risk",
  unsupported_capability: "Unsupported Capability",
  unsafe_request: "Unsafe Request",
  unclear_goal: "Unclear Goal",
};

function formatCategory(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replace(/_/g, " ");
}

// ── Separator line color by severity ─────────────────────────────────────────

const SEVERITY_BORDER: Record<string, string> = {
  critical: "border-l-red-500",
  high: "border-l-orange-400",
  medium: "border-l-yellow-400",
  low: "border-l-blue-400",
};

// ── Props ────────────────────────────────────────────────────────────────────

export interface SkillDraftIssueListProps {
  issues: readonly SkillDraftReviewIssue[];
  /** Maximum number of issues to show. Undefined = show all. */
  maxIssues?: number;
  className?: string;
}

export interface SkillDraftIssueListItemProps {
  issue: SkillDraftReviewIssue;
  /** Whether to dim low-severity issues visually. */
  dimLowSeverity?: boolean;
}

// ── Single Issue Item ────────────────────────────────────────────────────────

export function SkillDraftIssueListItem({ issue, dimLowSeverity = true }: SkillDraftIssueListItemProps) {
  const showDimmed = dimLowSeverity && issue.severity === "low";

  return (
    <div
      className={cn(
        "flex items-start gap-3 border-l-2 pl-3 py-2",
        SEVERITY_BORDER[issue.severity] ?? "border-l-gray-300",
        showDimmed && "opacity-60",
      )}
    >
      {/* Severity badge */}
      <div className="shrink-0 pt-0.5">
        <SkillDraftSeverityBadge severity={issue.severity} />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-0.5">
        {/* Category + field */}
        <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
          <span className="font-medium">{formatCategory(issue.category)}</span>
          {issue.field && (
            <>
              <span className="text-[var(--color-text-muted)]">·</span>
              <code className="rounded bg-[var(--color-hover)] px-1 py-0.5 font-mono text-[10px]">
                {issue.field}
              </code>
            </>
          )}
        </div>

        {/* Message */}
        <p className="text-xs text-[var(--color-text-primary)] leading-relaxed">
          {issue.message}
        </p>
      </div>
    </div>
  );
}

// ── Issue List ───────────────────────────────────────────────────────────────

export function SkillDraftIssueList({ issues, maxIssues, className }: SkillDraftIssueListProps) {
  const displayIssues = maxIssues !== undefined ? issues.slice(0, maxIssues) : issues;
  const overflowCount = maxIssues !== undefined ? Math.max(0, issues.length - maxIssues) : 0;

  if (issues.length === 0) {
    return (
      <div className={cn("text-xs text-[var(--color-text-muted)] italic", className)}>
        No issues found
      </div>
    );
  }

  return (
    <div className={cn("space-y-0.5", className)}>
      {displayIssues.map((issue, index) => (
        <SkillDraftIssueListItem
          key={`${issue.category}-${issue.field ?? "unknown"}-${index}`}
          issue={issue}
        />
      ))}
      {overflowCount > 0 && (
        <p className="pt-1 text-[11px] text-[var(--color-text-muted)]">
          +{overflowCount} more issue{overflowCount !== 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}