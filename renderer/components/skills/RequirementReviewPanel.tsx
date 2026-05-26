/**
 * RequirementReviewPanel — Requirement Review / Dependency Guidance UI v0
 *
 * Responsibilities:
 * - Render review summary showing overall status
 * - Render individual items with severity and guidance
 * - Show missing/unknown capabilities with explanations
 * - Show install candidate label only as future candidate
 * - Show read-only disclaimer
 *
 * Safe wording uses:
 * - 需求说明
 * - 缺失能力
 * - 建议处理
 * - 当前仅说明问题
 * - 不会安装依赖
 * - 不会修改文件
 * - 可能需要后续安装确认
 * - 可继续预览
 * - 已阻止
 *
 * Avoids:
 * - Install now / Run / Execute / Auto-fix
 * - 自动安装 / 自动执行 / 自动修复 / 立即安装 / 立即运行
 *
 * Renderer-only — no IPC, no Runtime execution.
 */
import { WodenSection } from "../ui/woden-section";
import type {
  RuntimeRequirementReview,
  RuntimeRequirementItem,
  RuntimeRequirementStatus,
  RuntimeRequirementSeverity,
  RuntimeRequirementActionKind,
} from "../../../shared/runtimeRequirementReview";
import {
  getRuntimeRequirementStatusLabel,
  getRuntimeRequirementSeverityLabel,
  getRuntimeRequirementCategoryLabel,
  getRuntimeRequirementActionKindLabel,
  hasBlockingRuntimeRequirement,
} from "../../../shared/runtimeRequirementReview";

// ── Color mapping ─────────────────────────────────────────────────────────

function severityBorderColor(severity: RuntimeRequirementSeverity): string {
  switch (severity) {
    case "blocking": return "border-l-red-500";
    case "warning":  return "border-l-amber-500";
    case "info":     return "border-l-sky-500";
  }
}

function statusDotColor(status: RuntimeRequirementStatus): string {
  switch (status) {
    case "satisfied": return "bg-emerald-500";
    case "warning":   return "bg-amber-500";
    case "blocked":
    case "missing":   return "bg-red-500";
    case "unknown":   return "bg-zinc-400";
  }
}

// ── Status badge ──────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: RuntimeRequirementStatus }) {
  const colorMap: Record<RuntimeRequirementStatus, string> = {
    satisfied: "bg-emerald-100 text-emerald-700 border-emerald-200",
    warning: "bg-amber-100 text-amber-700 border-amber-200",
    blocked: "bg-red-100 text-red-700 border-red-200",
    missing: "bg-red-100 text-red-700 border-red-200",
    unknown: "bg-zinc-100 text-zinc-500 border-zinc-200",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${colorMap[status] ?? "bg-zinc-100 text-zinc-500 border-zinc-200"}`}
    >
      {getRuntimeRequirementStatusLabel(status)}
    </span>
  );
}

// ── Severity badge ────────────────────────────────────────────────────────

function SeverityBadge({ severity }: { severity: RuntimeRequirementSeverity }) {
  const colorMap: Record<RuntimeRequirementSeverity, string> = {
    blocking: "bg-red-50 text-red-600 border-red-100",
    warning: "bg-amber-50 text-amber-600 border-amber-100",
    info: "bg-sky-50 text-sky-600 border-sky-100",
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-xs ${colorMap[severity] ?? "bg-zinc-50 text-zinc-500 border-zinc-100"}`}
    >
      {getRuntimeRequirementSeverityLabel(severity)}
    </span>
  );
}

// ── Install candidate indicator ─────────────────────────────────────────────

function InstallCandidateLabel() {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-violet-50 px-1.5 py-0.5 text-xs text-violet-600 border border-violet-100">
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M8 3v10M3 8h10" strokeLinecap="round" />
      </svg>
      可能需要后续安装确认
    </span>
  );
}

// ── Action kind indicator ───────────────────────────────────────────────────

function ActionKindBadge({ actionKind }: { actionKind: RuntimeRequirementActionKind }) {
  const colorMap: Record<RuntimeRequirementActionKind, string> = {
    guidance: "bg-sky-50 text-sky-600 border-sky-100",
    documentation: "bg-blue-50 text-blue-600 border-blue-100",
    user_action_required: "bg-amber-50 text-amber-600 border-amber-100",
    future_install_candidate: "bg-violet-50 text-violet-600 border-violet-100",
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-xs ${colorMap[actionKind] ?? "bg-zinc-50 text-zinc-500 border-zinc-100"}`}
    >
      {getRuntimeRequirementActionKindLabel(actionKind)}
    </span>
  );
}

// ── Single requirement item card ──────────────────────────────────────────

interface RequirementItemCardProps {
  item: RuntimeRequirementItem;
}

function RequirementItemCard({ item }: RequirementItemCardProps) {
  return (
    <div
      className={`rounded-lg border border-zinc-200 bg-white p-3 pl-3 border-l-2 ${severityBorderColor(item.severity)}`}
    >
      {/* Header row: status dot + label + badges */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`mt-0.5 inline-block h-2 w-2 flex-shrink-0 rounded-full ${statusDotColor(item.status)}`}
          />
          <span className="text-sm font-medium text-zinc-800 truncate">
            {item.label}
          </span>
          <span className="text-xs text-zinc-400 hidden sm:inline">
            {getRuntimeRequirementCategoryLabel(item.category)}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {item.installCandidate && <InstallCandidateLabel />}
          <SeverityBadge severity={item.severity} />
          <StatusBadge status={item.status} />
        </div>
      </div>

      {/* Summary */}
      <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
        {item.summary}
        {item.detail && (
          <span className="ml-1 text-zinc-400">— {item.detail}</span>
        )}
      </p>

      {/* Suggested action */}
      {item.suggestedAction && (
        <div className="mt-2 flex items-center gap-2">
          <ActionKindBadge actionKind={item.actionKind} />
          <span className="text-xs text-zinc-500">
            {item.suggestedAction}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Blocking banner ────────────────────────────────────────────────────────

function BlockingBanner() {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
      <div className="flex items-center gap-2">
        <svg className="h-4 w-4 flex-shrink-0 text-red-500" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6" />
          <path d="M8 5v3M8 11v.01" strokeLinecap="round" />
        </svg>
        <p className="text-xs font-medium text-red-700">
          已阻止 — 部分能力缺失或尚未就绪，当前无法继续。请先参考建议处理说明。
        </p>
      </div>
    </div>
  );
}

// ── Warning banner ─────────────────────────────────────────────────────────

function WarningBanner() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
      <div className="flex items-center gap-2">
        <svg className="h-4 w-4 flex-shrink-0 text-amber-500" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 2L2 14h12L8 2z" strokeLinejoin="round" />
          <path d="M8 6v3M8 11v.01" strokeLinecap="round" />
        </svg>
        <p className="text-xs font-medium text-amber-700">
          需注意 — 部分能力存在问题，建议在继续前关注相关说明。
        </p>
      </div>
    </div>
  );
}

// ── Summary header ─────────────────────────────────────────────────────────

interface SummaryHeaderProps {
  review: RuntimeRequirementReview;
}

function SummaryHeader({ review }: SummaryHeaderProps) {
  const blocked = hasBlockingRuntimeRequirement(review);
  const blockedCount = review.items.filter(
    (i) => i.status === "blocked" || i.status === "missing",
  ).length;
  const warningCount = review.items.filter((i) => i.status === "warning").length;
  const unknownCount = review.items.filter((i) => i.status === "unknown").length;
  const satisfiedCount = review.items.filter((i) => i.status === "satisfied").length;

  return (
    <div className="space-y-3">
      {/* Summary line */}
      <p className="text-sm text-zinc-600">{review.summary}</p>

      {/* Count badges */}
      <div className="flex flex-wrap gap-2">
        {satisfiedCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-600 border border-emerald-100">
            {satisfiedCount} 项已满足
          </span>
        )}
        {warningCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-600 border border-amber-100">
            {warningCount} 项需注意
          </span>
        )}
        {blockedCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-600 border border-red-100">
            {blockedCount} 项缺失/阻塞
          </span>
        )}
        {unknownCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-50 px-2 py-0.5 text-xs text-zinc-500 border border-zinc-100">
            {unknownCount} 项未检测
          </span>
        )}
      </div>

      {/* Blocking banner */}
      {blocked && <BlockingBanner />}

      {/* Warning banner */}
      {!blocked && warningCount > 0 && <WarningBanner />}
    </div>
  );
}

// ── Read-only disclaimer ──────────────────────────────────────────────────

function ReadOnlyDisclaimer() {
  return (
    <div className="rounded-lg border border-sky-100 bg-sky-50/50 px-3 py-2">
      <div className="flex items-start gap-2">
        <svg className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-sky-500" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6" />
          <path d="M8 5v3M8 11v.01" strokeLinecap="round" />
        </svg>
        <div className="space-y-0.5 text-xs text-zinc-500">
          <p>当前仅说明缺失能力与建议处理方式。</p>
          <p>不会安装依赖，不会修改文件，不会执行任何脚本。</p>
        </div>
      </div>
    </div>
  );
}

// ── Empty state ────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="rounded-lg border border-zinc-100 bg-zinc-50/50 px-4 py-6 text-center">
      <p className="text-sm text-zinc-400">当前未执行需求审查</p>
      <p className="mt-1 text-xs text-zinc-300">
        请先执行环境预检以生成需求说明
      </p>
    </div>
  );
}

// ── RequirementReviewPanel (Main Component) ──────────────────────────────

export interface RequirementReviewPanelProps {
  review?: RuntimeRequirementReview;
}

/**
 * RequirementReviewPanel — renders requirement review / dependency guidance.
 *
 * Shows missing/unknown capabilities with explanations and suggested actions.
 * Pure display component — no mutation, no filesystem, no execution.
 */
export function RequirementReviewPanel({ review }: RequirementReviewPanelProps) {
  if (!review || review.items.length === 0) {
    return (
      <WodenSection title="需求审查" bordered>
        <EmptyState />
      </WodenSection>
    );
  }

  return (
    <WodenSection
      title="需求审查"
      bordered
    >
      <div className="space-y-3">
        {/* Summary header */}
        <SummaryHeader review={review} />

        {/* Items list */}
        {review.items.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-500">
              缺失能力 ({review.items.filter((i) => i.status !== "satisfied").length} 项未满足)
            </p>
            <div className="space-y-2">
              {review.items.map((item) => (
                <RequirementItemCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        )}

        {/* Read-only disclaimer */}
        <ReadOnlyDisclaimer />
      </div>
    </WodenSection>
  );
}