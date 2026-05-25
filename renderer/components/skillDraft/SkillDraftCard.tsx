/**
 * SkillDraftCard — renderer-only display card for a SkillDraft.
 *
 * Shows all protocol fields in a structured card layout:
 * - skillName / userGoal
 * - capabilityType / riskType
 * - authorityBoundary / approvalState
 * - requiresConfirmation / requiresPreview
 * - input/output types
 * - allowed/forbidden actions
 * - missingInfo / reviewStatus
 *
 * Protocol-only — no execution, no IPC, no side effects.
 */

import type { SkillDraft } from "../../../shared/skillDraft";
import { cn } from "../../lib/utils";

// ── Field display helpers ────────────────────────────────────────────────────

const RISK_LABELS: Record<string, string> = {
  read_only: "Read Only",
  new_output: "New Output",
  overwrite_modify: "Overwrite / Modify",
  delete: "Delete",
  dependency_install: "Dependency Install",
  network_lookup: "Network Lookup",
  unknown: "Unknown",
};

const RISK_COLORS: Record<string, string> = {
  read_only: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400",
  new_output: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400",
  overwrite_modify: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400",
  delete: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400",
  dependency_install: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400",
  network_lookup: "bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400",
  unknown: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-400",
};

const BOUNDARY_LABELS: Record<string, string> = {
  local_read_only: "Local Read Only",
  local_modify: "Local Modify",
  external_network: "External Network",
  dependency_install: "Dependency Install",
  shell_system_access: "Shell / System Access",
};

const APPROVAL_LABELS: Record<string, { label: string; className: string }> = {
  pending_review: {
    label: "Pending Review",
    className: "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400",
  },
  approved: {
    label: "Approved",
    className: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400",
  },
  changes_requested: {
    label: "Changes Requested",
    className: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400",
  },
};

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-none",
        className,
      )}
    >
      {children}
    </span>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 text-xs">
      <span className="shrink-0 w-[120px] text-[var(--color-text-muted)] font-medium">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function TagList({ items, emptyText = "None" }: { items: readonly string[]; emptyText?: string }) {
  if (items.length === 0) {
    return <span className="italic text-[var(--color-text-muted)]">{emptyText}</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((item) => (
        <span
          key={item}
          className="inline-flex items-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 text-[10px] text-[var(--color-text-primary)]"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

// ── Props ────────────────────────────────────────────────────────────────────

export interface SkillDraftCardProps {
  draft: SkillDraft;
  /** Whether to show the compact variant (fewer fields). */
  compact?: boolean;
  className?: string;
}

// ── SkillDraftCard ───────────────────────────────────────────────────────────

export function SkillDraftCard({ draft, compact = false, className }: SkillDraftCardProps) {
  const riskLabel = RISK_LABELS[draft.riskType] ?? draft.riskType;
  const riskColor = RISK_COLORS[draft.riskType] ?? "bg-gray-100 text-gray-700";
  const boundaryLabel = BOUNDARY_LABELS[draft.authorityBoundary] ?? draft.authorityBoundary;
  const approvalConfig = APPROVAL_LABELS[draft.approvalState] ?? { label: draft.approvalState, className: "" };

  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 space-y-3",
        className,
      )}
    >
      {/* ── Header: Name + Status badges ── */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
            {draft.proposedSkillName || "Unnamed Skill"}
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">
            {draft.sourceIntentUserGoal}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge className={riskColor}>{riskLabel}</Badge>
          <Badge className={approvalConfig.className}>{approvalConfig.label}</Badge>
        </div>
      </div>

      {/* ── Compact mode: show fewer fields ── */}
      {compact ? (
        <div className="space-y-1.5">
          <FieldRow label="Capability">
            <span className="text-[var(--color-text-primary)]">{draft.capabilityType}</span>
          </FieldRow>
          <FieldRow label="Authority">
            <span className="text-[var(--color-text-primary)]">{boundaryLabel}</span>
          </FieldRow>
          <FieldRow label="Preview / Confirm">
            <span className="text-[var(--color-text-primary)]">
              {draft.requiresPreview ? "Preview required" : "No preview needed"}
              {" · "}
              {draft.requiresUserConfirmation ? "Confirmation required" : "Auto-proceed"}
            </span>
          </FieldRow>
        </div>
      ) : (
        /* ── Full mode: all fields ── */
        <div className="space-y-2">
          {/* Metadata fields */}
          <div className="grid grid-cols-2 gap-2">
            <FieldRow label="Capability">
              <span className="text-[var(--color-text-primary)]">{draft.capabilityType}</span>
            </FieldRow>
            <FieldRow label="Capability Category">
              <span className="text-[var(--color-text-primary)]">{draft.capabilityCategory}</span>
            </FieldRow>
            <FieldRow label="Authority Boundary">
              <span className="text-[var(--color-text-primary)]">{boundaryLabel}</span>
            </FieldRow>
            <FieldRow label="Domain">
              <span className="text-[var(--color-text-primary)]">{draft.domain || "—"}</span>
            </FieldRow>
            <FieldRow label="Review Status">
              <span className="text-[var(--color-text-primary)]">{draft.reviewStatus}</span>
            </FieldRow>
            <FieldRow label="Read Only">
              <span className="text-[var(--color-text-primary)]">{draft.isReadOnly ? "Yes" : "No"}</span>
            </FieldRow>
          </div>

          {/* Confirmation / Preview */}
          <FieldRow label="Requires Confirmation">
            <span className="text-[var(--color-text-primary)]">
              {draft.requiresUserConfirmation ? "Yes — user must confirm before execution" : "No — auto-proceed"}
            </span>
          </FieldRow>
          <FieldRow label="Requires Preview">
            <span className="text-[var(--color-text-primary)]">
              {draft.requiresPreview ? "Yes — preview must be shown before execution" : "No"}
            </span>
          </FieldRow>

          {/* Input / Output Types */}
          <FieldRow label="Input Types">
            <TagList items={draft.inputTypes} />
          </FieldRow>
          <FieldRow label="Output Types">
            <TagList items={draft.outputTypes} />
          </FieldRow>

          {/* Allowed / Forbidden Actions */}
          <FieldRow label="Allowed Actions">
            <TagList items={draft.allowedActions} />
          </FieldRow>
          <FieldRow label="Forbidden Actions">
            <TagList items={draft.forbiddenActions} emptyText="None explicitly forbidden" />
          </FieldRow>

          {/* Missing Info */}
          <FieldRow label="Missing Info">
            <TagList items={draft.missingInfo} emptyText="No missing information" />
          </FieldRow>

          {/* ID (always last, informational) */}
          <FieldRow label="Draft ID">
            <code className="text-[10px] font-mono text-[var(--color-text-muted)]">{draft.id}</code>
          </FieldRow>
        </div>
      )}
    </div>
  );
}