/**
 * RuntimeGatePanel — Renderer UI for Runtime Gate review.
 *
 * Renders:
 * - gate summary
 * - gate checks
 * - gate decision
 * - blocked state
 * - read-only state
 * - safe wording
 *
 * NOT Runtime execution.
 * This is the last review protocol before future Runtime authority.
 *
 * Renderer-only — no IPC, no Runtime execution.
 */
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import type { RuntimeGateReview } from "../../../shared/runtimeGate";
import {
  getRuntimeGateStateLabel,
  getRuntimeGateDecisionLabel,
  getRuntimeGateRiskLabel,
  getGateCheckCategoryLabel,
  canRuntimeGateProceed,
  hasBlockingRuntimeGateCheck,
} from "../../../shared/runtimeGate";
import { WodenSection } from "../ui/woden-section";

// ── Check status display helpers ───────────────────────────────────────────

function getCheckStatusDisplay(status: string): { icon: string; color: string } {
  switch (status) {
    case "passed":
      return { icon: "✓", color: "text-green-600" };
    case "review":
      return { icon: "⚠", color: "text-yellow-600" };
    case "blocked":
      return { icon: "✗", color: "text-red-600" };
    default:
      return { icon: "?", color: "text-gray-400" };
  }
}

function getCheckStatusLabel(status: string): string {
  switch (status) {
    case "passed":
      return "通过";
    case "review":
      return "需审查";
    case "blocked":
      return "已阻止";
    default:
      return "未知";
  }
}

// ── Props ──────────────────────────────────────────────────────────────────

export interface RuntimeGatePanelProps {
  review: RuntimeGateReview;
  /** Called when user proceeds past the gate (no Runtime execution) */
  onProceed?: () => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function RuntimeGatePanel({ review, onProceed }: RuntimeGatePanelProps) {
  const canProceed = canRuntimeGateProceed(review);
  const blockedCheckList = hasBlockingRuntimeGateCheck(review);

  return (
    <WodenSection>
      {/* ── Header ────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Runtime Gate
          </h3>
          <span
            className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
            style={{
              color: "var(--text-secondary)",
              borderColor: "var(--content-border)",
            }}
          >
            Runtime 入口检查
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Read-only badge */}
          {review.readOnly && (
            <Badge variant="outline" className="border-yellow-400 text-yellow-700 bg-yellow-50 text-[10px]">
              只读
            </Badge>
          )}
          {/* State badge */}
          <Badge
            variant="outline"
            className={`text-[10px] ${
              review.state === "blocked"
                ? "border-red-300 text-red-600 bg-red-50"
                : review.state === "ready_for_runtime"
                ? "border-green-300 text-green-600 bg-green-50"
                : ""
            }`}
          >
            {getRuntimeGateStateLabel(review.state)}
          </Badge>
          {/* Risk level badge */}
          <Badge
            variant="outline"
            className={`text-[10px] ${
              review.riskLevel === "high_risk"
                ? "border-red-300 text-red-600 bg-red-50"
                : review.riskLevel === "sensitive"
                ? "border-orange-300 text-orange-600 bg-orange-50"
                : ""
            }`}
          >
            {getRuntimeGateRiskLabel(review.riskLevel)}
          </Badge>
        </div>
      </div>

      {/* ── Summary ────────────────────────────────────────────────────── */}
      <p
        className="mt-2 text-[11px] leading-relaxed"
        style={{ color: "var(--text-secondary)" }}
      >
        {review.summary}
      </p>

      {/* ── Safe wording ───────────────────────────────────────────────── */}
      <p
        className="mt-1 text-[10px] italic"
        style={{ color: "var(--text-tertiary, #9ca3af)" }}
      >
        当前为 Gate 审查阶段
      </p>
      <p
        className="text-[10px] italic"
        style={{ color: "var(--text-tertiary, #9ca3af)" }}
      >
        尚未真正执行
      </p>
      <p
        className="text-[10px] italic"
        style={{ color: "var(--text-tertiary, #9ca3af)" }}
      >
        可进入后续 Runtime 阶段
      </p>

      {/* ── Blocked banner ─────────────────────────────────────────────── */}
      {review.state === "blocked" && review.blockedReason && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 shrink-0 text-red-500 text-[11px]">✗</span>
            <div>
              <p className="text-[11px] font-medium text-red-700">已阻止</p>
              <p className="mt-0.5 text-[10px] text-red-600">
                {review.blockedReason}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Preview-only banner ────────────────────────────────────────── */}
      {review.decision === "preview_only" && review.state !== "blocked" && (
        <div className="mt-3 rounded-md border border-blue-200 bg-blue-50 px-3 py-2">
          <p className="text-[11px] text-blue-700">
            仅限预览，不进入执行阶段
          </p>
        </div>
      )}

      {/* ── Checks ─────────────────────────────────────────────────────── */}
      <div className="mt-4">
        <h4 className="mb-2 text-[11px] font-semibold" style={{ color: "var(--text-primary)" }}>
          Gate 检查项
        </h4>
        <div className="space-y-1.5">
          {review.checks.map((check) => {
            const { icon, color } = getCheckStatusDisplay(check.status);
            const statusLabel = getCheckStatusLabel(check.status);
            return (
              <div
                key={check.id}
                className="flex items-center justify-between rounded-md border px-3 py-1.5"
                style={{ borderColor: "var(--content-border)" }}
              >
                <div className="flex items-center gap-2">
                  <span className={`text-[11px] font-medium ${color}`}>
                    {icon} {statusLabel}
                  </span>
                  <span className="text-[11px]" style={{ color: "var(--text-primary)" }}>
                    {getGateCheckCategoryLabel(check.category)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {check.required && (
                    <span className="text-[9px] text-gray-400">必要</span>
                  )}
                  {check.blocking && (
                    <span className="text-[9px] text-orange-500">阻塞</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Decision ────────────────────────────────────────────────────── */}
      <div className="mt-4">
        <h4 className="mb-1.5 text-[11px] font-semibold" style={{ color: "var(--text-primary)" }}>
          Gate 决定
        </h4>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`text-[11px] ${
              review.decision === "allow_candidate"
                ? "border-green-300 text-green-700 bg-green-50"
                : review.decision === "blocked"
                ? "border-red-300 text-red-600 bg-red-50"
                : review.decision === "preview_only"
                ? "border-blue-300 text-blue-700 bg-blue-50"
                : "border-yellow-300 text-yellow-700 bg-yellow-50"
            }`}
          >
            {getRuntimeGateDecisionLabel(review.decision)}
          </Badge>
          <span className="text-[10px]" style={{ color: "var(--text-tertiary, #9ca3af)" }}>
            {canProceed
              ? "可进入后续 Runtime 阶段"
              : "需解决阻塞项后继续"}
          </span>
        </div>
      </div>

      {/* ── Action button ──────────────────────────────────────────────── */}
      {canProceed && !review.readOnly && onProceed && (
        <button
          type="button"
          onClick={onProceed}
          className="mt-4 rounded-md bg-green-600 px-4 py-1.5 text-[11px] font-medium text-white hover:bg-green-700"
        >
          可进入后续 Runtime 阶段
        </button>
      )}

      {review.readOnly && (
        <p
          className="mt-2 text-[10px] italic"
          style={{ color: "var(--text-tertiary, #9ca3af)" }}
        >
          此 Gate 审查为只读状态，无需操作。
        </p>
      )}
    </WodenSection>
  );
}