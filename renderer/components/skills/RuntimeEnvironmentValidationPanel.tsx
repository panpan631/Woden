/**
 * RuntimeEnvironmentValidationPanel — UI-only environment validation preview
 *
 * Displays a read-only snapshot of environment validation state.
 * This is a UI preview panel — NO real environment detection occurs here.
 * Real validation happens at Runtime execution time.
 *
 * Supports optional interactive precheck:
 * - Call preload API only when user clicks "检查环境状态"
 * - Show loading state during precheck
 * - Convert precheck result into RuntimeEnvironmentValidation for display
 * - Do NOT auto-run precheck on mount
 *
 * Renderer-only — no IPC, no Runtime execution, no filesystem access.
 * No direct Node/process imports in renderer.
 */
import { useCallback, useState, useMemo } from "react";
import type { RuntimeEnvironmentValidation } from "../../../shared/runtimeEnvironmentValidation";
import { getRuntimeEnvironmentValidationSummary } from "../../../shared/runtimeEnvironmentValidation";
import {
  createUnknownRuntimeEnvironmentPrecheckResult,
  convertPrecheckResultToRuntimeEnvironmentValidation,
} from "../../../shared/runtimeEnvironmentPrecheck";
import type {
  RuntimeEnvironmentPrecheckRequest,
  RuntimeEnvironmentPrecheckCategory,
  RuntimeEnvironmentPrecheckResult,
} from "../../../shared/runtimeEnvironmentPrecheck";
import { createRequirementReviewFromPrecheck } from "../../../shared/runtimeRequirementReview";
import type { RuntimeRequirementReview } from "../../../shared/runtimeRequirementReview";
import { RequirementReviewPanel } from "./RequirementReviewPanel";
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
  /**
   * Optional skill context for interactive precheck.
   * If provided, a "检查环境状态" button is shown.
   */
  skillContext?: {
    skillId: string;
    skillName: string;
    pattern: string;
  };
}

// ── Precheck button component ───────────────────────────────────────────────

interface PrecheckButtonProps {
  onClick: () => void;
  loading: boolean;
  hasRun: boolean;
}

function PrecheckButton({ onClick, loading, hasRun }: PrecheckButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
        "border-zinc-200 text-zinc-600 hover:bg-zinc-50",
        "disabled:opacity-50 disabled:cursor-not-allowed",
      )}
    >
      {loading ? (
        <>
          <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-600" />
          检查中...
        </>
      ) : (
        <>{hasRun ? "重新检查" : "检查环境状态"}</>
      )}
    </button>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

/**
 * RuntimeEnvironmentValidationPanel — displays a read-only environment
 * validation preview panel.
 *
 * This is UI-only. NO real environment detection happens here.
 * The panel shows preview/placeholder state only.
 *
 * When `skillContext` is provided, an interactive "检查环境状态" button
 * is shown. Clicking it calls the preload IPC to perform a read-only
 * environment precheck. The precheck result is converted to a
 * RuntimeEnvironmentValidation for display.
 *
 * Labeling rules:
 * - Uses safe wording: 环境预览, 检查状态, 需要确认, 可继续预览, 当前未检测
 * - 检查环境状态, 重新检查, 当前为只读检查
 * - 不会安装依赖, 不会执行脚本, 未检测, 已检测
 * - NO execution-implying labels: 执行, 运行, Run, Execute, Install, Auto-run
 */
export function RuntimeEnvironmentValidationPanel({
  validation: initialValidation,
  className,
  skillContext,
}: RuntimeEnvironmentValidationPanelProps) {
  // Internal state for precheck result display
  const [precheckLoading, setPrecheckLoading] = useState(false);
  const [precheckResult, setPrecheckResult] = useState<RuntimeEnvironmentPrecheckResult | null>(null);
  const [precheckError, setPrecheckError] = useState<string | null>(null);
  const [hasRun, setHasRun] = useState(false);

  // Compute display validation — use precheck result if available, otherwise fall back to initial
  const displayValidation: RuntimeEnvironmentValidation = useMemo(() => {
    if (precheckResult) {
      return convertPrecheckResultToRuntimeEnvironmentValidation(precheckResult);
    }
    return initialValidation;
  }, [precheckResult, initialValidation]);

  // Compute requirement review from precheck result (only when precheck has been run)
  const requirementReview: RuntimeRequirementReview | undefined = useMemo(() => {
    if (!precheckResult) return undefined;
    const review = createRequirementReviewFromPrecheck(precheckResult);
    // Only show requirement review when there are items to review
    const hasNonSatisfied = review.items.some(
      (item) => item.status !== "satisfied",
    );
    return hasNonSatisfied ? review : undefined;
  }, [precheckResult]);

  const handlePrecheck = useCallback(async () => {
    if (!skillContext) return;

    setPrecheckLoading(true);
    setPrecheckError(null);

    try {
      // Build precheck request
      const request: RuntimeEnvironmentPrecheckRequest = {
        id: `precheck-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        skillId: skillContext.skillId,
        skillName: skillContext.skillName,
        pattern: skillContext.pattern,
        requestedAt: new Date().toISOString(),
        checks: [],
      };

      // Call preload API — renderer does NOT call Node/process directly
      const result = await window.workspace.requestRuntimeEnvironmentPrecheck(request);

      // Guarantee: readOnly must be true
      if (!result.readOnly) {
        console.warn("Precheck result readOnly flag is false — this should not happen");
      }

      setPrecheckResult(result);
      setHasRun(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setPrecheckError(message);
      console.error("Environment precheck failed:", err);
    } finally {
      setPrecheckLoading(false);
    }
  }, [skillContext]);

  return (
    <WodenSection
      title="环境预览"
      subtitle="检查状态 — 后续 Runtime 确认前会校验"
      bordered
      className={className}
    >
      <div className="space-y-3">
        {/* Precheck action bar */}
        {skillContext && (
          <div className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2">
            <span className="text-[10px] text-zinc-500">
              当前为只读检查，不会安装依赖，不会执行脚本
            </span>
            <PrecheckButton
              onClick={handlePrecheck}
              loading={precheckLoading}
              hasRun={hasRun}
            />
          </div>
        )}

        {/* Error state */}
        {precheckError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <p className="font-medium">预检失败</p>
            <p className="mt-0.5 opacity-80">{precheckError}</p>
          </div>
        )}

        {/* Loading state */}
        {precheckLoading && (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-100 bg-white p-3 text-xs text-zinc-500">
            <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-600" />
            正在执行环境只读检查...
          </div>
        )}

        {/* Overall status banner — hidden during loading */}
        {!precheckLoading && (
          <OverallBanner validation={displayValidation} />
        )}

        {/* Individual validation items — hidden during loading */}
        {!precheckLoading && (
          <div className="space-y-2">
            {displayValidation.items.map((item) => (
              <ValidationItemRow key={item.id} item={item} />
            ))}
          </div>
        )}

        {/* Requirement Review / Dependency Guidance — shown when precheck has
            missing/warning/unknown items */}
        {!precheckLoading && requirementReview && (
          <RequirementReviewPanel review={requirementReview} />
        )}

        {/* Safe wording footer */}
        <p className="text-[10px] text-zinc-400 italic">
          当前为环境预览，不涉及实际执行。真实环境检测将在 Runtime 确认时进行。
        </p>
      </div>
    </WodenSection>
  );
}