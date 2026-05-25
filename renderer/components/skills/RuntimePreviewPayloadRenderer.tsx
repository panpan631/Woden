/**
 * RuntimePreviewPayloadRenderer — renders a RuntimePreviewPayload
 *
 * Responsibilities:
 * - Render sections with their items
 * - Render risk level indicator
 * - Render status label
 * - Render estimated outputs
 * - Render confirmation requirement
 * - Render read-only state
 *
 * Uses safe wording only:
 * 预览内容, 结果预览, 需要确认, 风险等级, 输出预览, 当前为预览信息
 *
 * Avoids:
 * Execute, Run, Install, Auto-run, 自动执行, 自动安装
 *
 * Renderer-only — no IPC, no Runtime execution, no filesystem access.
 */
import { useMemo } from "react";
import type { RuntimePreviewPayload, RuntimePreviewItem, RuntimePreviewItemType } from "../../../shared/runtimePreviewPayload";
import {
  getRuntimePreviewStatusLabel,
  getRuntimePreviewRiskLabel,
  hasSensitiveRuntimePreviewRisk,
} from "../../../shared/runtimePreviewPayload";
import { WodenCard } from "../ui/woden-card";
import { WodenSection } from "../ui/woden-section";
import { cn } from "../../lib/utils";

// ── Props ───────────────────────────────────────────────────────────────────

export interface RuntimePreviewPayloadRendererProps {
  /** The payload to render */
  payload: RuntimePreviewPayload;
  /** Optional CSS class name */
  className?: string;
}

// ── Status badge ────────────────────────────────────────────────────────────

interface StatusBadgeProps {
  status: RuntimePreviewPayload["status"];
}

function StatusBadge({ status }: StatusBadgeProps) {
  const label = getRuntimePreviewStatusLabel(status);

  const colorMap: Record<string, string> = {
    preview: "text-blue-600 bg-blue-50 border-blue-200",
    pending_confirmation: "text-amber-600 bg-amber-50 border-amber-200",
    ready: "text-emerald-600 bg-emerald-50 border-emerald-200",
    blocked: "text-red-600 bg-red-50 border-red-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
        colorMap[status] ?? "text-zinc-500 bg-zinc-50 border-zinc-200",
      )}
    >
      {label}
    </span>
  );
}

// ── Risk badge ──────────────────────────────────────────────────────────────

interface RiskBadgeProps {
  riskLevel: RuntimePreviewPayload["riskLevel"];
}

function RiskBadge({ riskLevel }: RiskBadgeProps) {
  const label = getRuntimePreviewRiskLabel(riskLevel);

  const colorMap: Record<string, string> = {
    safe: "text-emerald-600 bg-emerald-50 border-emerald-200",
    review: "text-amber-600 bg-amber-50 border-amber-200",
    sensitive: "text-red-600 bg-red-50 border-red-200",
    unknown: "text-zinc-500 bg-zinc-50 border-zinc-200",
  };

  const iconMap: Record<string, string> = {
    safe: "✓",
    review: "!",
    sensitive: "⚠",
    unknown: "?",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium",
        colorMap[riskLevel] ?? "text-zinc-500 bg-zinc-50 border-zinc-200",
      )}
    >
      <span className="text-xs leading-none">{iconMap[riskLevel] ?? "?"}</span>
      {label}
    </span>
  );
}

// ── Item type icon ──────────────────────────────────────────────────────────

function getItemTypeIcon(type: RuntimePreviewItemType): string {
  switch (type) {
    case "text":
      return "ℹ";
    case "path":
      return "📁";
    case "file":
      return "📄";
    case "action":
      return "→";
    case "warning":
      return "⚠";
    case "status":
      return "●";
  }
}

// ── Item row ────────────────────────────────────────────────────────────────

interface ItemRowProps {
  item: RuntimePreviewItem;
}

function ItemRow({ item }: ItemRowProps) {
  const icon = getItemTypeIcon(item.type);

  return (
    <div className="flex items-start gap-2.5 text-sm">
      <span className="mt-0.5 shrink-0 text-xs leading-none text-[var(--text-secondary)]">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
          {item.label}
        </span>
        <p
          className={cn(
            "text-xs text-[var(--text-primary)] break-words",
            item.highlighted && "font-semibold",
            item.type === "warning" && "text-amber-600",
          )}
        >
          {item.value}
        </p>
        {item.warning && (
          <p className="mt-0.5 text-[11px] text-amber-500">{item.warning}</p>
        )}
      </div>
    </div>
  );
}

// ── Section renderer ────────────────────────────────────────────────────────

interface SectionRendererProps {
  section: RuntimePreviewPayload["sections"][number];
}

function SectionRenderer({ section }: SectionRendererProps) {
  return (
    <WodenCard compact>
      {section.title && (
        <div className="mb-2.5">
          <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
            {section.title}
          </p>
          {section.summary && (
            <p className="text-[11px] text-[var(--text-secondary)] opacity-70">
              {section.summary}
            </p>
          )}
        </div>
      )}
      <div className="space-y-2.5">
        {section.items.map((item) => (
          <ItemRow key={item.id} item={item} />
        ))}
      </div>
    </WodenCard>
  );
}

// ── Estimated outputs ───────────────────────────────────────────────────────

interface EstimatedOutputsProps {
  estimatedOutputs?: string[];
}

function EstimatedOutputs({ estimatedOutputs }: EstimatedOutputsProps) {
  if (!estimatedOutputs || estimatedOutputs.length === 0) return null;

  return (
    <WodenCard compact>
      <p className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
        输出预览
      </p>
      <ul className="space-y-1">
        {estimatedOutputs.map((output, index) => (
          <li key={index} className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
            <span className="text-xs text-emerald-500">✗</span>
            {output}
          </li>
        ))}
      </ul>
    </WodenCard>
  );
}

// ── Confirmation banner ─────────────────────────────────────────────────────

interface ConfirmationBannerProps {
  payload: RuntimePreviewPayload;
}

function ConfirmationBanner({ payload }: ConfirmationBannerProps) {
  if (!payload.requiresConfirmation) return null;
  if (payload.readOnly) return null;

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
      <p className="font-medium">需要确认</p>
      <p className="mt-0.5 text-amber-600">
        请仔细确认上述预览内容后，再进行下一步操作
      </p>
    </div>
  );
}

// ── Read-only banner ────────────────────────────────────────────────────────

interface ReadOnlyBannerProps {
  readOnly: boolean;
}

function ReadOnlyBanner({ readOnly }: ReadOnlyBannerProps) {
  if (!readOnly) return null;

  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
      <p className="font-medium">当前为预览信息</p>
      <p className="mt-0.5">此预览为信息展示，无法进行操作</p>
    </div>
  );
}

// ── Risk warning banner ─────────────────────────────────────────────────────

interface RiskWarningBannerProps {
  payload: RuntimePreviewPayload;
}

function RiskWarningBanner({ payload }: RiskWarningBannerProps) {
  if (!hasSensitiveRuntimePreviewRisk(payload)) return null;

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
      <p className="font-medium">风险等级：{getRuntimePreviewRiskLabel(payload.riskLevel)}</p>
      <p className="mt-0.5 text-red-500">
        当前预览内容涉及敏感操作，请仔细确认
      </p>
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

/**
 * RuntimePreviewPayloadRenderer — renders a complete Runtime Preview Payload.
 *
 * Displays all sections, items, risk level, status, estimated outputs,
 * confirmation requirements, and read-only state.
 *
 * Uses safe wording only. No execution-implying labels.
 */
export function RuntimePreviewPayloadRenderer({
  payload,
  className,
}: RuntimePreviewPayloadRendererProps) {
  const hasSensitive = useMemo(() => hasSensitiveRuntimePreviewRisk(payload), [payload]);

  return (
    <WodenSection
      title={payload.title}
      subtitle="预览内容"
      bordered
      className={className}
    >
      <div className="space-y-3">
        {/* ── Status and Risk badges ──────────────────────────────────── */}
        <div className="flex items-center gap-2">
          <StatusBadge status={payload.status} />
          <RiskBadge riskLevel={payload.riskLevel} />
          {payload.requiresConfirmation && !payload.readOnly && (
            <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-600">
              需要确认
            </span>
          )}
        </div>

        {/* ── Description ─────────────────────────────────────────────── */}
        {payload.description && (
          <p className="text-xs text-[var(--text-secondary)]">
            {payload.description}
          </p>
        )}

        {/* ── Risk warning banner ─────────────────────────────────────── */}
        {hasSensitive && <RiskWarningBanner payload={payload} />}

        {/* ── Sections ────────────────────────────────────────────────── */}
        {payload.sections.map((section) => (
          <SectionRenderer key={section.id} section={section} />
        ))}

        {/* ── Estimated outputs ───────────────────────────────────────── */}
        <EstimatedOutputs estimatedOutputs={payload.estimatedOutputs} />

        {/* ── Confirmation banner ─────────────────────────────────────── */}
        <ConfirmationBanner payload={payload} />

        {/* ── Read-only banner ────────────────────────────────────────── */}
        <ReadOnlyBanner readOnly={payload.readOnly} />

        {/* ── Safe wording footer ─────────────────────────────────────── */}
        <p className="text-[10px] text-[var(--text-secondary)] italic">
          当前为预览信息，不涉及实际执行。
        </p>
      </div>
    </WodenSection>
  );
}