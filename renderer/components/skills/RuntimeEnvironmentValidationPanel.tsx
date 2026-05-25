/**
 * RuntimeEnvironmentValidationPanel — UI-only environment validation preview
 *
 * Displays a read-only snapshot of environment validation state.
 * This is a UI preview panel — NO real environment detection occurs here.
 * Real validation happens at Runtime execution time.
 *
 * Renderer-only — no IPC, no Runtime execution, no filesystem access.
 */
import { useMemo } from "react";
import type { RuntimeEnvironmentValidation } from "../../../shared/runtimeEnvironmentValidation";
import { getRuntimeEnvironmentValidationSummary } from "../../../shared/runtimeEnvironmentValidation";
import { WodenSection } from "../ui/woden-section";
import { cn } from "../../lib/utils";

// ── Status icon component ───────────────────────────────────────────────────

interface StatusDotProps {
  status: "ready" | "warning" | "blocked" | "unknown";
}

function StatusDot({ status }: StatusDotProps) {
  const colorMap: Record<string, string> = {
    ready: "bg-emerald-500",
    warning: "bg-amber-400",
    blocked: "bg-red-500",
    unknown: "bg-zinc-300",
  };

  return (
    <span
      className={cn(
        "inline-block h-2 w-2 rounded-full shrink-0",
        colorMap[status] ?? "bg-zinc-300",
      )}
      aria-hidden="true"
    />
  );
}

// ── Status label component ──────────────────────────────────────────────────

interface StatusLabelProps {
  status: "ready" | "warning" | "blocked" | "unknown";
}

function StatusLabel({ status }: StatusLabelProps) {
  const labelMap: Record<string, string> = {
    ready: "就绪",
    warning: "需注意",
    blocked: "阻塞",
    unknown: "未检测",
  };

  const colorMap: Record<string, string> = {
    ready: "text-emerald-600 bg-emerald-50 border-emerald-200",
    warning: "text-amber-600 bg-amber-50 border-amber-200",
    blocked: "text-red-600 bg-red-50 border-red-200",
    unknown: "text-zinc-500 bg-zinc-50 border-zinc-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight",
        colorMap[status] ?? "text-zinc-500 bg-zinc-50 border-zinc-200",
      )}
    >
      {labelMap[status] ?? "未知"}
    </span>
  );
}

// ── Overall status banner ───────────────────────────────────────────────────

interface OverallBannerProps {
  validation: RuntimeEnvironmentValidation;
}

function OverallBanner({ validation }: OverallBannerProps) {
  const bgMap: Record<string, string> = {
    ready: "bg-emerald-50 border-emerald-200 text-emerald-800",
    warning: "bg-amber-50 border-amber-200 text-amber-800",
    blocked: "bg-red-50 border-red-200 text-red-800",
    unknown: "bg-zinc-50 border-zinc-200 text-zinc-600",
  };

  const iconMap: Record<string, string> = {
    ready: "✓",
    warning: "!",
    blocked: "✕",
    unknown: "?",
  };

  const summary = getRuntimeEnvironmentValidationSummary(validation);

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border p-3 text-xs",
        bgMap[validation.overallStatus] ?? "bg-zinc-50 border-zinc-200 text-zinc-600",
      )}
    >
      <span className="mt-0.5 font-mono text-sm leading-none shrink-0">
        {iconMap[validation.overallStatus] ?? "?"}
      </span>
      <div className="min-w-0">
        <p className="font-medium">{summary}</p>
        {validation.overallSummary && (
          <p className="mt-0.5 opacity-75">{validation.overallSummary}</p>
        )}
      </div>
    </div>
  );
}

// ── Validation item row ─────────────────────────────────────────────────────

interface ValidationItemRowProps {
  item: RuntimeEnvironmentValidation["items"][number];
}

function ValidationItemRow({ item }: ValidationItemRowProps) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-zinc-100 bg-white p-3 text-xs">
      {/* Status dot */}
      <div className="mt-1 shrink-0">
        <StatusDot status={item.status} />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-800">{item.label}</span>
          <StatusLabel status={item.status} />
          {item.required && (
            <span className="text-[10px] text-zinc-400">（必需）</span>
          )}
        </div>
        <p className="text-zinc-600">{item.summary}</p>
        {item.detail && (
          <p className="text-zinc-400">{item.detail}</p>
        )}
        {!item.required && item.canContinue && (
          <p className="text-[10px] text-zinc-400">可继续预览</p>
        )}
      </div>
    </div>
  );
}

// ── Props ───────────────────────────────────────────────────────────────────

export interface RuntimeEnvironmentValidationPanelProps {
  /** The environment validation snapshot to display */
  validation: RuntimeEnvironmentValidation;
  /** Optional CSS class name */
  className?: string;
}

// ── Main component ──────────────────────────────────────────────────────────

/**
 * RuntimeEnvironmentValidationPanel — displays a read-only environment
 * validation preview panel.
 *
 * This is UI-only. NO real environment detection happens here.
 * The panel shows preview/placeholder state only.
 *
 * Labeling rules:
 * - Uses safe wording: 环境预览, 检查状态, 需要确认, 可继续预览, 当前未检测
 * - NO execution-implying labels: 执行, 运行, Run, Execute, Install, Auto-run
 */
export function RuntimeEnvironmentValidationPanel({
  validation,
  className,
}: RuntimeEnvironmentValidationPanelProps) {
  return (
    <WodenSection
      title="环境预览"
      subtitle="检查状态 — 后续 Runtime 确认前会校验"
      bordered
      className={className}
    >
      <div className="space-y-3">
        {/* Overall status banner */}
        <OverallBanner validation={validation} />

        {/* Individual validation items */}
        <div className="space-y-2">
          {validation.items.map((item) => (
            <ValidationItemRow key={item.id} item={item} />
          ))}
        </div>

        {/* Safe wording footer */}
        <p className="text-[10px] text-zinc-400 italic">
          当前为环境预览，不涉及实际执行。真实环境检测将在 Runtime 确认时进行。
        </p>
      </div>
    </WodenSection>
  );
}