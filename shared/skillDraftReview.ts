/**
 * SkillDraftReview v0 — Protocol-only Review Metadata Layer
 *
 * Pure review-layer protocol types for representing human-reviewable
 * draft analysis before runtime execution.
 *
 * This layer sits between SkillDraft and the future Review UI.
 * It provides deterministic review metadata derived purely from
 * the SkillDraft's existing fields — no AI, no execution, no IPC.
 *
 * ════════════════════════════════════════════════════════════════════
 * Authority Boundaries
 * ════════════════════════════════════════════════════════════════════
 * Review analysis is derived from the SkillDraft's authorityBoundary,
 * riskType, capabilityCategory, and other protocol fields. It does NOT
 * grant authority — it only describes and classifies what the draft
 * claims it needs.
 *
 * ════════════════════════════════════════════════════════════════════
 * Ownership: shared/ only
 * ════════════════════════════════════════════════════════════════════
 * Not allowed in: renderer/, main/, scripts/, database/
 *
 * ════════════════════════════════════════════════════════════════════
 * Protocol-only
 * ════════════════════════════════════════════════════════════════════
 * - No renderer UI
 * - No IPC
 * - No execution
 * - No runtime orchestration
 * - No registry integration
 * - No database writes
 * - No workflow engine behavior
 */

import type { SkillDraft } from "./skillDraft";

// ── Review Issue Categories ──────────────────────────────────────────────────

/**
 * Categories for review issues.
 *
 * Each category represents a class of concern that may require
 * human attention before the draft proceeds to execution.
 */
export type SkillDraftReviewIssueCategory =
  | "missing_information"
  | "destructive_operation"
  | "external_access"
  | "overwrite_risk"
  | "unsupported_capability"
  | "unsafe_request"
  | "unclear_goal";

// ── Review Severity ──────────────────────────────────────────────────────────

/**
 * Severity levels for review issues.
 *
 * - low:    Informational, no blocking concern
 * - medium:  May require attention before proceeding
 * - high:    Should be reviewed before execution
 * - critical: Must be resolved before any action is taken
 */
export type SkillDraftReviewSeverity = "low" | "medium" | "high" | "critical";

// ── Review Decisions ─────────────────────────────────────────────────────────

/**
 * Decision resulting from a review.
 *
 * - approved:         Draft is safe to proceed
 * - rejected:         Draft cannot proceed in its current form
 * - changes_requested: Draft needs clarification or modification
 */
export type SkillDraftReviewDecision =
  | "approved"
  | "rejected"
  | "changes_requested";

// ── Review State ─────────────────────────────────────────────────────────────

/**
 * State representing where the review is in its lifecycle.
 *
 * - pending:          Review has not started
 * - in_progress:      Review is being conducted
 * - completed:        Review is finished with a decision
 * - requires_human:   Automated review indicates manual review needed
 */
export type SkillDraftReviewState =
  | "pending"
  | "in_progress"
  | "completed"
  | "requires_human";

// ── Review Recommendations ───────────────────────────────────────────────────

/**
 * Recommendations that the review layer produces.
 *
 * These are pure metadata signals for the future Review UI to interpret.
 * No action is taken — this is protocol-only classification.
 *
 * - request_clarification:     More information needed from the user
 * - allow_read_only:           Safe to execute as read-only
 * - require_preview:           A preview must be shown before execution
 * - reject:                    Draft is unsafe or invalid and should not proceed
 * - require_runtime_confirmation: Runtime must confirm before taking action
 */
export type SkillDraftReviewRecommendation =
  | "request_clarification"
  | "allow_read_only"
  | "require_preview"
  | "reject"
  | "require_runtime_confirmation";

// ── Review Issue ─────────────────────────────────────────────────────────────

/**
 * A single review issue found during draft analysis.
 *
 * Each issue has:
 * - category: The class of concern
 * - severity: How important this issue is
 * - message:  Human-readable description of the issue
 * - field:    Optional reference to which SkillDraft field triggered it
 */
export interface SkillDraftReviewIssue {
  readonly category: SkillDraftReviewIssueCategory;
  readonly severity: SkillDraftReviewSeverity;
  readonly message: string;
  readonly field?: string;
}

// ── Review Summary ───────────────────────────────────────────────────────────

/**
 * Aggregated review output for a SkillDraft.
 *
 * Contains all issues found, the derived decision, the current review
 * state, and a recommendation for the future Review UI.
 *
 * ALL fields are derived deterministically from the SkillDraft.
 * No timestamps, no randomness, no external state.
 */
export interface SkillDraftReviewSummary {
  /** Current state of the review lifecycle. */
  readonly state: SkillDraftReviewState;

  /** The decision derived from the review analysis. */
  readonly decision: SkillDraftReviewDecision;

  /** All issues found during review, ordered by severity (critical first). */
  readonly issues: readonly SkillDraftReviewIssue[];

  /** The primary recommendation for the future Review UI. */
  readonly recommendation: SkillDraftReviewRecommendation;

  /** Whether manual human review is required before proceeding. */
  readonly requiresManualReview: boolean;

  /** The total count of issues found. */
  readonly issueCount: number;

  /** The count of critical-severity issues. */
  readonly criticalCount: number;

  /** The count of high-severity issues. */
  readonly highCount: number;

  /** The count of medium-severity issues. */
  readonly mediumCount: number;

  /** The count of low-severity issues. */
  readonly lowCount: number;
}

// ── Severity ordering helper (for sorting) ───────────────────────────────────

const SEVERITY_ORDER: Record<SkillDraftReviewSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function compareSeverity(a: SkillDraftReviewSeverity, b: SkillDraftReviewSeverity): number {
  return SEVERITY_ORDER[a] - SEVERITY_ORDER[b];
}

// ── Issue generation helpers ─────────────────────────────────────────────────

/**
 * Generate review issues from a SkillDraft's reviewStatus field.
 *
 * Rules:
 * - "rejected" → "unsafe_request" issue at critical severity
 * - "needs_clarification" → "missing_information" issue at high severity
 * - "draft" → no issue from this category
 */
function generateReviewStatusIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [];

  if (draft.reviewStatus === "rejected") {
    issues.push({
      category: "unsafe_request",
      severity: "critical",
      message: "Draft has been rejected and cannot proceed to execution",
      field: "reviewStatus",
    });
  }

  if (draft.reviewStatus === "needs_clarification") {
    issues.push({
      category: "missing_information",
      severity: "high",
      message: "Draft requires clarification before it can be reviewed",
      field: "reviewStatus",
    });
  }

  return issues;
}

/**
 * Generate review issues from a SkillDraft's missingInfo field.
 *
 * Each missing information item produces a separate issue.
 */
function generateMissingInfoIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  return draft.missingInfo.map((info) => ({
    category: "missing_information" as SkillDraftReviewIssueCategory,
    severity: "medium" as SkillDraftReviewSeverity,
    message: `Missing information: ${info}`,
    field: "missingInfo",
  }));
}

/**
 * Generate review issues from a SkillDraft's riskType field.
 *
 * Rules:
 * - "delete" → "destructive_operation" at critical severity
 * - "overwrite_modify" → "overwrite_risk" at high severity
 * - "unknown" → "unsafe_request" at high severity
 * - "dependency_install" → "unsafe_request" at medium severity
 * - "network_lookup" → "external_access" at medium severity
 * - "new_output" → no issue (expected behavior)
 * - "read_only" → no issue (safe behavior)
 */
function generateRiskTypeIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [];

  switch (draft.riskType) {
    case "delete":
      issues.push({
        category: "destructive_operation",
        severity: "critical",
        message: "Draft will delete files — this is a destructive operation",
        field: "riskType",
      });
      break;
    case "overwrite_modify":
      issues.push({
        category: "overwrite_risk",
        severity: "high",
        message: "Draft may overwrite or modify existing files",
        field: "riskType",
      });
      break;
    case "unknown":
      issues.push({
        category: "unsafe_request",
        severity: "high",
        message: "Draft risk type is unknown — cannot assess safety automatically",
        field: "riskType",
      });
      break;
    case "dependency_install":
      issues.push({
        category: "unsafe_request",
        severity: "medium",
        message: "Draft will install dependencies — this modifies the system environment",
        field: "riskType",
      });
      break;
    case "network_lookup":
      issues.push({
        category: "external_access",
        severity: "medium",
        message: "Draft requires network access to external resources",
        field: "riskType",
      });
      break;
    case "new_output":
    case "read_only":
      // No issues for safe risk types
      break;
  }

  return issues;
}

/**
 * Generate review issues from a SkillDraft's authorityBoundary field.
 *
 * Rules:
 * - "shell_system_access" → "unsafe_request" at critical severity
 * - "external_network" → "external_access" at medium severity (already handled by riskType if network_lookup)
 * - "dependency_install" → "unsafe_request" at medium severity (already handled by riskType)
 * - "local_modify" → "overwrite_risk" at medium severity (unless already handled by riskType)
 * - "local_read_only" → no issue
 */
function generateAuthorityBoundaryIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [];

  switch (draft.authorityBoundary) {
    case "shell_system_access":
      issues.push({
        category: "unsafe_request",
        severity: "critical",
        message: "Draft requests system-level shell access — this is a high-risk operation",
        field: "authorityBoundary",
      });
      break;
    case "external_network":
      // Only add if riskType didn't already flag it
      if (draft.riskType !== "network_lookup") {
        issues.push({
          category: "external_access",
          severity: "medium",
          message: "Draft requires network access to external resources",
          field: "authorityBoundary",
        });
      }
      break;
    case "dependency_install":
      // Only add if riskType didn't already flag it
      if (draft.riskType !== "dependency_install") {
        issues.push({
          category: "unsafe_request",
          severity: "medium",
          message: "Draft will install dependencies — this modifies the system environment",
          field: "authorityBoundary",
        });
      }
      break;
    case "local_modify":
      // Only add overwrite risk if riskType didn't already flag it
      if (draft.riskType !== "overwrite_modify" && draft.riskType !== "delete") {
        issues.push({
          category: "overwrite_risk",
          severity: "medium",
          message: "Draft has authority to modify local files",
          field: "authorityBoundary",
        });
      }
      break;
    case "local_read_only":
      // No issue for the safest boundary
      break;
  }

  return issues;
}

/**
 * Generate review issues from a SkillDraft's capabilityCategory field.
 *
 * Rules:
 * - "destructive_operation" capability with no matching riskType → issue
 * - "network_lookup" capability with inconsistent authorityBoundary → issue
 * - Other categories → no issue from capabilityCategory alone
 */
function generateCapabilityIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [];

  // If the capability is destructive_operation but riskType doesn't match,
  // flag the inconsistency
  if (
    draft.capabilityCategory === "destructive_operation" &&
    draft.riskType !== "delete"
  ) {
    issues.push({
      category: "unsupported_capability",
      severity: "medium",
      message: "Draft capability is destructive_operation but risk type is not 'delete' — possible mismatch",
      field: "capabilityCategory",
    });
  }

  return issues;
}

/**
 * Generate review issues from a SkillDraft's sourceIntentUserGoal field.
 *
 * Rules:
 * - If the goal is empty or too short to be meaningful → "unclear_goal" at medium severity
 */
function generateGoalIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [];
  const goal = draft.sourceIntentUserGoal.trim();

  if (goal.length === 0) {
    issues.push({
      category: "unclear_goal",
      severity: "medium",
      message: "Draft has no user goal defined",
      field: "sourceIntentUserGoal",
    });
  } else if (goal.length < 10) {
    issues.push({
      category: "unclear_goal",
      severity: "low",
      message: `Draft user goal is very short ("${goal}") — may lack sufficient detail`,
      field: "sourceIntentUserGoal",
    });
  }

  return issues;
}

/**
 * Generate review issues from a SkillDraft's allowedActions field.
 *
 * Rules:
 * - If draft allows "delete_file" or "delete" (and riskType is not "delete") → "destructive_operation"
 * - If draft allows "network_request" (and authorityBoundary is not external_network) → "external_access"
 */
function generateActionIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [];

  if (
    draft.allowedActions.includes("delete_file") &&
    draft.riskType !== "delete"
  ) {
    issues.push({
      category: "destructive_operation",
      severity: "high",
      message: "Draft allows file deletion actions",
      field: "allowedActions",
    });
  }

  if (
    draft.allowedActions.includes("network_request") &&
    draft.authorityBoundary !== "external_network" &&
    draft.authorityBoundary !== "dependency_install"
  ) {
    issues.push({
      category: "external_access",
      severity: "medium",
      message: "Draft allows network requests outside its authority boundary",
      field: "allowedActions",
    });
  }

  return issues;
}

/**
 * Generate review issues from a SkillDraft's forbiddenActions field.
 *
 * If forbidden actions are missing for sensitive operations, flag it.
 */
function generateForbiddenActionsIssues(draft: SkillDraft): SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [];

  // If a draft has local_modify but no explicit forbidden actions
  if (
    draft.authorityBoundary === "local_modify" &&
    draft.forbiddenActions.length === 0
  ) {
    issues.push({
      category: "unsafe_request",
      severity: "medium",
      message: "Draft with local modification authority has no explicit forbidden actions",
      field: "forbiddenActions",
    });
  }

  return issues;
}

// ── generateReviewIssues ─────────────────────────────────────────────────────

/**
 * Generate all review issues for a SkillDraft by analyzing its protocol fields.
 *
 * Issues are generated from:
 * - reviewStatus
 * - missingInfo
 * - riskType
 * - authorityBoundary
 * - capabilityCategory
 * - sourceIntentUserGoal
 * - allowedActions
 * - forbiddenActions
 *
 * Results are deterministic and sorted by severity (critical first).
 * The draft is NOT mutated.
 *
 * @param draft - The SkillDraft to analyze
 * @returns An array of SkillDraftReviewIssue, sorted by severity
 */
export function generateReviewIssues(draft: SkillDraft): readonly SkillDraftReviewIssue[] {
  const issues: SkillDraftReviewIssue[] = [
    ...generateReviewStatusIssues(draft),
    ...generateMissingInfoIssues(draft),
    ...generateRiskTypeIssues(draft),
    ...generateAuthorityBoundaryIssues(draft),
    ...generateCapabilityIssues(draft),
    ...generateGoalIssues(draft),
    ...generateActionIssues(draft),
    ...generateForbiddenActionsIssues(draft),
  ];

  // Sort by severity (critical first) while preserving category order within same severity
  issues.sort((a, b) => compareSeverity(a.severity, b.severity));

  return issues;
}

// ── Derive recommendation from issues ────────────────────────────────────────

/**
 * Derive the primary recommendation from a set of review issues.
 *
 * Priority ordering:
 * 1. Any critical issue → "reject"
 * 2. missing_information issues → "request_clarification"
 * 3. destructive_operation → "require_runtime_confirmation"
 * 4. overwrite_risk → "require_preview"
 * 5. external_access → "require_runtime_confirmation"
 * 6. unsupported_capability → "reject"
 * 7. unsafe_request → "require_runtime_confirmation"
 * 8. unclear_goal → "request_clarification"
 * 9. No issues → "allow_read_only"
 *
 * @param issues - The review issues to evaluate
 * @returns The primary recommendation
 */
function deriveRecommendation(
  issues: readonly SkillDraftReviewIssue[]
): SkillDraftReviewRecommendation {
  if (issues.length === 0) {
    return "allow_read_only";
  }

  // Check for critical issues first
  const hasCritical = issues.some((i) => i.severity === "critical");
  if (hasCritical) {
    return "reject";
  }

  // Check for unsupported capability
  const hasUnsupported = issues.some(
    (i) => i.category === "unsupported_capability"
  );
  if (hasUnsupported) {
    return "reject";
  }

  // Check for missing information
  const hasMissingInfo = issues.some(
    (i) => i.category === "missing_information"
  );
  if (hasMissingInfo) {
    return "request_clarification";
  }

  // Check for unclear goal
  const hasUnclearGoal = issues.some((i) => i.category === "unclear_goal");
  if (hasUnclearGoal) {
    return "request_clarification";
  }

  // Check for destructive operations
  const hasDestructive = issues.some(
    (i) => i.category === "destructive_operation"
  );
  if (hasDestructive) {
    return "require_runtime_confirmation";
  }

  // Check for overwrite risk
  const hasOverwrite = issues.some((i) => i.category === "overwrite_risk");
  if (hasOverwrite) {
    return "require_preview";
  }

  // Check for external access
  const hasExternalAccess = issues.some(
    (i) => i.category === "external_access"
  );
  if (hasExternalAccess) {
    return "require_runtime_confirmation";
  }

  // Check for unsafe request (non-critical)
  const hasUnsafe = issues.some((i) => i.category === "unsafe_request");
  if (hasUnsafe) {
    return "require_runtime_confirmation";
  }

  // Fallback: if there are issues but none matched above, require confirmation
  return "require_runtime_confirmation";
}

// ── Derive decision from issues ──────────────────────────────────────────────

/**
 * Derive the review decision from a set of review issues.
 *
 * Rules:
 * - Any critical issue → "rejected"
 * - Any unsupported capability → "rejected"
 * - Missing information or unclear goal → "changes_requested"
 * - Any high-severity issue → "changes_requested"
 * - No issues or only low/medium informational issues → "approved"
 *
 * @param issues - The review issues to evaluate
 * @returns The derived decision
 */
function deriveDecision(
  issues: readonly SkillDraftReviewIssue[]
): SkillDraftReviewDecision {
  if (issues.length === 0) {
    return "approved";
  }

  // Critical issues always result in rejection
  const hasCritical = issues.some((i) => i.severity === "critical");
  if (hasCritical) {
    return "rejected";
  }

  // Unsupported capability results in rejection
  const hasUnsupported = issues.some(
    (i) => i.category === "unsupported_capability"
  );
  if (hasUnsupported) {
    return "rejected";
  }

  // Missing information or unclear goal results in changes_requested
  const needsClarification = issues.some(
    (i) =>
      i.category === "missing_information" || i.category === "unclear_goal"
  );
  if (needsClarification) {
    return "changes_requested";
  }

  // High severity issues result in changes_requested
  const hasHigh = issues.some((i) => i.severity === "high");
  if (hasHigh) {
    return "changes_requested";
  }

  // Only low/medium informational issues → approved
  return "approved";
}

// ── Derive review state ──────────────────────────────────────────────────────

/**
 * Derive the review state from issues and the draft's reviewStatus.
 *
 * Rules:
 * - If draft.reviewStatus is "rejected" → "completed"
 * - If draft.reviewStatus is "needs_clarification" → "requires_human"
 * - If decision is "rejected" → "completed"
 * - If decision is "changes_requested" → "requires_human"
 * - If there are any high or critical issues → "requires_human"
 * - If there are medium issues and recommendation is not allow_read_only → "in_progress"
 * - Otherwise → "completed"
 *
 * @param draft - The SkillDraft being reviewed
 * @param issues - The review issues found
 * @param decision - The derived decision
 * @returns The derived review state
 */
function deriveState(
  draft: SkillDraft,
  issues: readonly SkillDraftReviewIssue[],
  decision: SkillDraftReviewDecision
): SkillDraftReviewState {
  // If the draft itself says it's rejected, review is done
  if (draft.reviewStatus === "rejected") {
    return "completed";
  }

  // If the draft needs clarification, human must be involved
  if (draft.reviewStatus === "needs_clarification") {
    return "requires_human";
  }

  // If decision is rejection, review is complete
  if (decision === "rejected") {
    return "completed";
  }

  // If changes were requested, human input is needed
  if (decision === "changes_requested") {
    return "requires_human";
  }

  // High or critical issues require human review
  const hasHighOrCritical = issues.some(
    (i) => i.severity === "high" || i.severity === "critical"
  );
  if (hasHighOrCritical) {
    return "requires_human";
  }

  // Medium issues mean review is in progress (not yet complete)
  const hasMedium = issues.some((i) => i.severity === "medium");
  if (hasMedium) {
    return "in_progress";
  }

  // No significant issues → review is complete
  return "completed";
}

// ── Derive requiresManualReview ──────────────────────────────────────────────

/**
 * Determine if a SkillDraft requires manual human review.
 *
 * Returns true if:
 * - reviewStatus is "rejected" or "needs_clarification"
 * - There are any critical or high severity issues
 * - decision is "rejected" or "changes_requested"
 *
 * @param draft - The SkillDraft to check
 * @param issues - The review issues found (pre-computed)
 * @param decision - The derived decision (pre-computed)
 * @returns Whether manual review is required
 */
function deriveRequiresManualReview(
  draft: SkillDraft,
  issues: readonly SkillDraftReviewIssue[],
  decision: SkillDraftReviewDecision
): boolean {
  // Rejected drafts always need human review
  if (draft.reviewStatus === "rejected") {
    return true;
  }

  // Drafts needing clarification require human input
  if (draft.reviewStatus === "needs_clarification") {
    return true;
  }

  // Critical or high severity issues require human review
  const hasHighOrCritical = issues.some(
    (i) => i.severity === "high" || i.severity === "critical"
  );
  if (hasHighOrCritical) {
    return true;
  }

  // Rejected or changes_requested decisions need human involvement
  if (decision === "rejected" || decision === "changes_requested") {
    return true;
  }

  return false;
}

// ── Count helpers ────────────────────────────────────────────────────────────

function countBySeverity(
  issues: readonly SkillDraftReviewIssue[],
  severity: SkillDraftReviewSeverity
): number {
  return issues.filter((i) => i.severity === severity).length;
}

// ── generateDraftReviewSummary ───────────────────────────────────────────────

/**
 * Generate a complete review summary for a SkillDraft.
 *
 * This is the primary entry point for review analysis. It:
 * 1. Generates all issues by analyzing the draft's protocol fields
 * 2. Derives the decision from the issues
 * 3. Derives the review state from the draft and issues
 * 4. Derives the primary recommendation
 * 5. Determines whether manual review is required
 *
 * All outputs are deterministic — identical drafts produce identical
 * summaries. No timestamps, no randomness, no external state.
 *
 * The draft is NOT mutated.
 *
 * @param draft - The SkillDraft to review
 * @returns A deterministic SkillDraftReviewSummary
 */
export function generateDraftReviewSummary(draft: SkillDraft): SkillDraftReviewSummary {
  const issues = generateReviewIssues(draft) as SkillDraftReviewIssue[];
  const decision = deriveDecision(issues);
  const recommendation = deriveRecommendation(issues);
  const state = deriveState(draft, issues, decision);
  const requiresManualReview = deriveRequiresManualReview(draft, issues, decision);

  const criticalCount = countBySeverity(issues, "critical");
  const highCount = countBySeverity(issues, "high");
  const mediumCount = countBySeverity(issues, "medium");
  const lowCount = countBySeverity(issues, "low");

  return {
    state,
    decision,
    issues,
    recommendation,
    requiresManualReview,
    issueCount: issues.length,
    criticalCount,
    highCount,
    mediumCount,
    lowCount,
  };
}

// ── requiresManualReview ─────────────────────────────────────────────────────

/**
 * Convenience function to check if a SkillDraft requires manual human review.
 *
 * This is equivalent to calling generateDraftReviewSummary and checking
 * the requiresManualReview field, but is more efficient when only the
 * boolean result is needed.
 *
 * Deterministic: identical draft → same result.
 *
 * @param draft - The SkillDraft to check
 * @returns true if manual review is required, false otherwise
 */
export function requiresManualReview(draft: SkillDraft): boolean {
  // Quick short-circuit checks that don't need full issue generation
  if (draft.reviewStatus === "rejected") {
    return true;
  }
  if (draft.reviewStatus === "needs_clarification") {
    return true;
  }

  // Generate issues for full analysis
  const issues = generateReviewIssues(draft);
  const decision = deriveDecision(issues);

  return deriveRequiresManualReview(draft, issues, decision);
}

// ── Invariant: no execution fields ───────────────────────────────────────────

/**
 * Verify that a SkillDraftReviewSummary contains no execution-related fields.
 *
 * This is a compile-time and runtime invariant check.
 * It returns true if the summary is protocol-only (no execution fields).
 *
 * @param summary - The review summary to verify
 * @returns true if the summary contains no execution fields
 */
export function isReviewSummaryProtocolOnly(
  summary: SkillDraftReviewSummary
): boolean {
  const keys = Object.keys(summary) as (keyof SkillDraftReviewSummary)[];

  for (const key of keys) {
    const value = summary[key];
    if (typeof value === "function") {
      return false;
    }
  }

  // Check that specific execution-related keys are not present
  const executionKeys = [
    "execute",
    "run",
    "spawn",
    "exec",
    "handler",
    "script",
    "shell",
    "command",
    "process",
    "callback",
  ] as const;

  for (const execKey of executionKeys) {
    if (execKey in summary) {
      return false;
    }
  }

  return true;
}