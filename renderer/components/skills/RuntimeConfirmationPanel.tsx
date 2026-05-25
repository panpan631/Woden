/**
 * RuntimeConfirmationPanel — Phase Runtime-Confirmation-Protocol-v0
 *
 * Standardized confirmation panel that renders before any Runtime authority.
 * Displays confirmation state, requirement checklist, blocked state, read-only state,
 * confirmation summary, and safe confirmation wording.
 *
 * Renderer-only — no IPC, no Runtime execution, no filesystem access.
 *
 * Safe wording (确认阶段, not execution):
 * - 需要确认
 * - 确认预览内容
 * - 确认输出信息
 * - 当前为确认阶段
 * - 确认后才会进入 Runtime
 * - 当前未真正执行
 *
 * Unsafe wording AVOIDED:
 * - Execute, Run, Launch, Install, Auto-run
 * - 自动执行, 自动安装, 立即运行
 */

import { useCallback, useMemo, useState } from "react";
import { CheckCircle, Circle, AlertTriangle, Ban, Eye, Shield, Info } from "lucide-react";
import type { RuntimeConfirmationPayload } from "../../../shared/runtimeConfirmation";
import {
  canRuntimeConfirmationContinue,
  getConfirmationProgress,
  getRuntimeConfirmationRiskLabel,
  getRuntimeConfirmationStateLabel,
  getCategoryLabel,
  getAcknowledgedCount,
  getRequiredCount,
} from "../../../shared/runtimeConfirmation";
import { WodenSection } from "../ui/woden-section";
import { WodenCard } from "../ui/woden-card";
import { cn } from "../../lib/utils";

// ── Props ───────────────────────────────────────────────────────────────────

export interface RuntimeConfirmationPanelProps {
  /** The confirmation payload to render */
  payload: RuntimeConfirmationPayload;
  /** Whether the confirmation is loading/submitting */
  confirming?: boolean;
  /** Called when a requirement is toggled */
  onRequirementToggle?: (requirementId: string, acknowledged: boolean) => void;
  /** Called when user clicks the confirm button */
  onConfirm?: () => void;
  /** Optional CSS class name */
  className?: string;
}

// ── State badge ─────────────────────────────────────────────────────────────

interface StateBadgeProps {
  state: RuntimeConfirmationPayload["state"];
}

function StateBadge({ state }: StateBadgeProps) {
  const colorMap: Record<string, string> = {
    idle: "text-zinc-500 bg-zinc-50 border-zinc-200",
    review_required: "text-amber-600 bg-amber-50 border-amber-200",
    ready_for_confirmation: "text-emerald-600 bg-emerald-50 border-emerald-200",
    confirmed: "text-blue-600 bg-blue-50 border-blue-200",
    blocked: "text-red-600 bg-red-50 border-red-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight",
        colorMap[state] ?? "text-zinc-500 bg-zinc-50 border-zinc-200",
      )}
    >
      {getRuntimeConfirmationStateLabel(state)}
    </span>
  );
}

// ── Risk badge ──────────────────────────────────────────────────────────────

interface RiskBadgeProps {
  riskLevel: RuntimeConfirmationPayload["riskLevel"];
}

function RiskBadge({ riskLevel }: RiskBadgeProps) {
  const colorMap: Record<string, string> = {
    safe: "text-emerald-600 bg-emerald-50 border-emerald-200",
    review: "text-amber-600 bg-amber-50 border-amber-200",
    sensitive: "text-orange-600 bg-orange-50 border-orange-200",
    high_risk: "text-red-600 bg-red-50 border-red-200",
  };

  const iconMap: Record<string, React.ReactNode> = {
    safe: <Shield size={10} className="shrink-0" />,
    review: <Eye size={10} className="shrink-0" />,
    sensitive: <AlertTriangle size={10} className="shrink-0" />,
    high_risk: <AlertTriangle size={10} className="shrink-0" />,
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight",
        colorMap[riskLevel] ?? "text-zinc-500 bg-zinc-50 border-zinc-200",
      )}
    >
      {iconMap[riskLevel] ?? null}
      {getRuntimeConfirmationRiskLabel(riskLevel)}
    </span>
  );
}

// ── Progress bar ────────────────────────────────────────────────────────────

interface ProgressBarProps {
  progress: number;
}

function ProgressBar({ progress }: ProgressBarProps) {
  const percentage = Math.round(progress * 100);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px] text-zinc-500">
        <span>确认进度</span>
        <span>{percentage}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// ── Requirement row ─────────────────────────────────────────────────────────

interface RequirementRowProps {
  requirement: RuntimeConfirmationPayload["requirements"][number];
  onToggle?: (acknowledged: boolean) => void;
  disabled?: boolean;
}

function RequirementRow({ requirement, onToggle, disabled }: RequirementRowProps) {
  const handleClick = useCallback(() => {
    if (disabled) return;
    onToggle?.(!requirement.acknowledged);
  }, [disabled, onToggle, requirement.acknowledged]);

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border p-3 text-xs transition-colors",
        requirement.acknowledged
          ? "border-emerald-200 bg-emerald-50/50"
          : "border-zinc-100 bg-white",
        !disabled && "cursor-pointer hover:border-zinc-200",
        disabled && "opacity-60",
      )}
      onClick={handleClick}
      role={disabled ? undefined : "button"}
      tabIndex={disabled ? undefined : 0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      {/* Check icon */}
      <div className="mt-0.5 shrink-0">
        {requirement.acknowledged ? (
          <CheckCircle size={14} className="text-emerald-500" />
        ) : (
          <Circle size={14} className="text-zinc-300" />
        )}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "font-medium",
              requirement.acknowledged ? "text-emerald-800" : "text-zinc-800",
            )}
          >
            {requirement.label}
          </span>
          {requirement.required && !requirement.acknowledged && (
            <span className="text-[10px] text-zinc-400">（必需）</span>
          )}
          {requirement.blocking && (
            <span className="text-[10px] text-amber-500">阻塞</span>
          )}
        </div>
        {requirement.description && (
          <p className="text-zinc-500">{requirement.description}</p>
        )}
        <div className="flex items-center gap-2 text-[10px] text-zinc-400">
          <span>{getCategoryLabel(requirement.category)}</span>
        </div>
      </div>
    </div>
  );
}

// ── Blocked banner ──────────────────────────────────────────────────────────

interface BlockedBannerProps {
  reason: string;
}

function BlockedBanner({ reason }: BlockedBannerProps) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
      <Ban size={14} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">确认被阻塞</p>
        <p className="mt-0.5 text-red-600">{reason}</p>
        <p className="mt-1 text-[10px] text-red-500">
          当前未真正执行 — 需解决阻塞问题后才能继续
        </p>
      </div>
    </div>
  );
}

// ── Read-only banner ───────────────────────────────────────────────────────

function ReadOnlyBanner() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
      <Info size={14} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">当前为确认阶段</p>
        <p className="mt-0.5">
          此确认信息为只读状态，仅供参考。确认后才会进入 Runtime。
        </p>
      </div>
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

/**
 * RuntimeConfirmationPanel — renders the standardized confirmation UI.
 *
 * Responsibilities:
 * - Render confirmation state
 * - Render requirement checklist
 * - Render blocked state
 * - Render read-only state
 * - Render confirmation summary
 * - Render safe confirmation wording
 *
 * Safe wording used:
 * - 需要确认
 * - 确认预览内容
 * - 确认输出信息
 * - 当前为确认阶段
 * - 确认后才会进入 Runtime
 * - 当前未真正执行
 */
export function RuntimeConfirmationPanel({
  payload,
  confirming = false,
  onRequirementToggle,
  onConfirm,
  className,
}: RuntimeConfirmationPanelProps) {
  const [localRequirements, setLocalRequirements] = useState<
    RuntimeConfirmationPayload["requirements"] | null
  >(null);

  // Use local state for interactive toggling, falling back to payload
  const requirements = localRequirements ?? payload.requirements;
  const isBlocked = payload.state === "blocked";
  const isReadOnly = payload.readOnly;
  const isConfirmed = payload.state === "confirmed";
  const isInteractive = !isBlocked && !isReadOnly && !isConfirmed;

  // Merge local requirements state into the working payload for helpers
  const workingPayload: RuntimeConfirmationPayload = {
    ...payload,
    requirements,
  };

  const progress = useMemo(
    () => getConfirmationProgress(workingPayload),
    [workingPayload],
  );

  const canProceed = useMemo(
    () => canRuntimeConfirmationContinue(workingPayload),
    [workingPayload],
  );

  const acknowledgedCount = useMemo(
    () => getAcknowledgedCount(workingPayload),
    [workingPayload],
  );

  const requiredCount = useMemo(
    () => getRequiredCount(workingPayload),
    [workingPayload],
  );

  const handleToggle = useCallback(
    (requirementId: string, acknowledged: boolean) => {
      if (onRequirementToggle) {
        onRequirementToggle(requirementId, acknowledged);
        return;
      }

      // Local state management when no callback provided
      setLocalRequirements((prev) => {
        const current = prev ?? requirements;
        return current.map((req) =>
          req.id === requirementId ? { ...req, acknowledged } : req,
        );
      });
    },
    [onRequirementToggle, requirements],
  );

  return (
    <WodenSection
      title={payload.title}
      subtitle="确认后才会进入 Runtime"
      bordered
      className={className}
    >
      <div className="space-y-4">
        {/* ── Summary header ───────────────────────────────────────────── */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <StateBadge state={payload.state} />
            <RiskBadge riskLevel={payload.riskLevel} />
          </div>

          {payload.summary && (
            <p className="text-xs text-zinc-600">{payload.summary}</p>
          )}

          {/* Safe wording indicator */}
          {isInteractive && (
            <div className="flex items-center gap-1.5 text-[10px] text-emerald-600">
              <Info size={10} />
              <span>当前为确认阶段，确认后才会进入 Runtime。当前未真正执行。</span>
            </div>
          )}
        </div>

        {/* ── Progress bar (when interactive) ──────────────────────────── */}
        {isInteractive && requirements.length > 0 && (
          <ProgressBar progress={progress} />
        )}

        {/* ── Blocked banner ───────────────────────────────────────────── */}
        {isBlocked && payload.blockedReason && (
          <BlockedBanner reason={payload.blockedReason} />
        )}

        {/* ── Read-only banner ─────────────────────────────────────────── */}
        {isReadOnly && !isBlocked && <ReadOnlyBanner />}

        {/* ── Requirement checklist ────────────────────────────────────── */}
        {requirements.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-700">
                确认清单
              </p>
              {isInteractive && (
                <span className="text-[10px] text-zinc-400">
                  {acknowledgedCount}/{requiredCount} 必需项
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {requirements.map((req) => (
                <RequirementRow
                  key={req.id}
                  requirement={req}
                  onToggle={(acknowledged) => handleToggle(req.id, acknowledged)}
                  disabled={!isInteractive}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── Safe wording footer ──────────────────────────────────────── */}
        <div className="space-y-1">
          <p className="text-[10px] text-zinc-400 italic">
            当前为确认阶段。确认后才会进入 Runtime 执行阶段。
            当前未真正执行任何操作。
          </p>
        </div>

        {/* ── Confirm button ───────────────────────────────────────────── */}
        {isInteractive && (
          <div className="flex items-center justify-end gap-3 pt-1">
            <span className="text-[11px] text-zinc-500">
              {canProceed
                ? "所有必需项已确认，可继续"
                : "请完成所有必需项的确认"}
            </span>
            <button
              onClick={onConfirm}
              disabled={!canProceed || confirming}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold text-white transition-colors",
                "bg-emerald-600 hover:bg-emerald-700",
                "disabled:cursor-not-allowed disabled:opacity-50",
              )}
            >
              {confirming ? "确认中…" : payload.confirmationLabel ?? "确认"}
            </button>
          </div>
        )}

        {/* ── Confirmed state ──────────────────────────────────────────── */}
        {isConfirmed && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
            <CheckCircle size={14} className="shrink-0" />
            <span>已确认 — 可进入下一步</span>
          </div>
        )}
      </div>
    </WodenSection>
  );
}