/**
 * RuntimeExecutionCandidatePanel — renders Runtime Execution Candidate information
 *
 * Responsibilities:
 * - render candidate summary
 * - render Runtime gates
 * - render capability list
 * - render blocked state
 * - render read-only state
 * - render Runtime readiness state
 * - render safe wording
 *
 * This panel appears after Runtime Request Draft and before Summary.
 * It is NOT Runtime execution — it is a gated eligibility protocol only.
 *
 * Safe wording:
 * - Runtime 候选阶段
 * - Runtime 就绪状态
 * - 当前为候选阶段
 * - 尚未真正执行
 * - 需要 Runtime Gate
 * - 当前仅为预览候选信息
 * - 需要进一步确认
 *
 * Avoid:
 * - Execute, Run, Launch, Install, Auto-run
 * - 自动执行, 自动安装, 立即运行
 */
import type {
  RuntimeExecutionCandidate,
  RuntimeExecutionGate,
  RuntimeExecutionCapability,
  RuntimeExecutionGateStatus,
} from "../../../shared/runtimeExecutionCandidate";
import {
  getRuntimeExecutionCandidateStateLabel,
  getRuntimeExecutionCandidateRiskLabel,
  getGateCategoryLabel,
  getGateStatusLabel,
  getCapabilityLabelDisplay,
  getGateCounts,
  canRuntimeExecutionCandidateProceed,
  hasBlockingRuntimeExecutionGate,
} from "../../../shared/runtimeExecutionCandidate";
import { WodenSection } from "../ui/woden-section";

// ── Props ───────────────────────────────────────────────────────────────────

export interface RuntimeExecutionCandidatePanelProps {
  candidate: RuntimeExecutionCandidate;
}

// ── Status badge colors ─────────────────────────────────────────────────────

function getGateStatusColor(status: RuntimeExecutionGateStatus): string {
  switch (status) {
    case "ready":
      return "bg-emerald-100 text-emerald-800";
    case "review":
      return "bg-amber-100 text-amber-800";
    case "blocked":
      return "bg-red-100 text-red-800";
    case "unknown":
      return "bg-zinc-100 text-zinc-500";
  }
}

function getRiskLevelColor(riskLevel: RuntimeExecutionCandidate["riskLevel"]): string {
  switch (riskLevel) {
    case "safe":
      return "bg-emerald-100 text-emerald-800";
    case "review":
      return "bg-amber-100 text-amber-800";
    case "sensitive":
      return "bg-orange-100 text-orange-800";
    case "high_risk":
      return "bg-red-100 text-red-800";
  }
}

// ── Sub-components ──────────────────────────────────────────────────────────

/** CandidateHeader — renders candidate identity and state badge. */
function CandidateHeader({ candidate }: { candidate: RuntimeExecutionCandidate }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h4 className="text-sm font-semibold text-zinc-900">
          Runtime 候选阶段
        </h4>
        <p className="mt-0.5 text-xs text-zinc-500">
          {candidate.skillName}（{candidate.pattern}）
        </p>
        {candidate.generatedAt && (
          <p className="mt-0.5 text-[11px] text-zinc-400">
            生成时间：{new Date(candidate.generatedAt).toLocaleString("zh-CN")}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${getRiskLevelColor(candidate.riskLevel)}`}
        >
          {getRuntimeExecutionCandidateRiskLabel(candidate.riskLevel)}
        </span>
        <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-800">
          {getRuntimeExecutionCandidateStateLabel(candidate.state)}
        </span>
      </div>
    </div>
  );
}

/** CandidateSummary — renders the candidate summary text. */
function CandidateSummary({ summary }: { summary: string }) {
  if (!summary) return null;
  return (
    <p className="text-xs text-zinc-600">{summary}</p>
  );
}

/** ReadOnlyBadge — renders a read-only indicator. */
function ReadOnlyBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-1 text-[11px] font-medium text-zinc-600">
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 1a4 4 0 0 1 4 4v2h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1V5a4 4 0 0 1 4-4zm3 6V5a3 3 0 1 0-6 0v2h6z" />
      </svg>
      只读
    </span>
  );
}

/** BlockedBanner — renders a blocking reason banner. */
function BlockedBanner({ reason }: { reason: string }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
      <div className="flex items-start gap-2">
        <svg className="mt-0.5 h-4 w-4 shrink-0 text-red-500" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM8.707 7.293a1 1 0 0 0-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 1 0 1.414 1.414L10 11.414l1.293 1.293a1 1 0 0 0 1.414-1.414L11.414 10l1.293-1.293a1 1 0 0 0-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
        </svg>
        <div>
          <p className="text-xs font-medium text-red-800">候选已被阻塞</p>
          <p className="mt-0.5 text-xs text-red-700">{reason}</p>
        </div>
      </div>
    </div>
  );
}

/** GateList — renders the list of Runtime gates with their statuses. */
function GateList({ gates }: { gates: RuntimeExecutionGate[] }) {
  if (gates.length === 0) return null;

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-zinc-700">Runtime Gate 状态</h5>
      <div className="space-y-1.5">
        {gates.map((gate) => (
          <div
            key={gate.id}
            className="flex items-start gap-2 rounded-lg border border-zinc-100 bg-white px-3 py-2"
          >
            <span
              className={`mt-0.5 inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium ${getGateStatusColor(gate.status)}`}
            >
              {getGateStatusLabel(gate.status)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-zinc-800">{gate.label}</span>
                <span className="text-[10px] text-zinc-400">
                  {getGateCategoryLabel(gate.category)}
                </span>
                {gate.blocking && (
                  <span className="text-[10px] font-medium text-zinc-500">[阻塞项]</span>
                )}
              </div>
              {gate.summary && (
                <p className="mt-0.5 text-[11px] text-zinc-500">{gate.summary}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** CapabilityList — renders the list of candidate capabilities. */
function CapabilityList({ capabilities }: { capabilities: RuntimeExecutionCapability[] }) {
  if (capabilities.length === 0) return null;

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-zinc-700">候选能力</h5>
      <div className="space-y-1.5">
        {capabilities.map((cap) => (
          <div
            key={cap.id}
            className="flex items-start gap-2 rounded-lg border border-zinc-100 bg-white px-3 py-2"
          >
            <span
              className={`mt-0.5 inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                cap.enabled
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-zinc-100 text-zinc-400"
              }`}
            >
              {cap.enabled ? "启用" : "禁用"}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-zinc-800">
                  {getCapabilityLabelDisplay(cap.label)}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium ${getRiskLevelColor(cap.riskLevel)}`}
                >
                  {getRuntimeExecutionCandidateRiskLabel(cap.riskLevel)}
                </span>
              </div>
              {cap.description && (
                <p className="mt-0.5 text-[11px] text-zinc-500">{cap.description}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** GateSummaryBar — renders a compact summary of gate counts. */
function GateSummaryBar({ gates }: { gates: RuntimeExecutionGate[] }) {
  const counts = getGateCounts(gates);
  const total = gates.length;

  return (
    <div className="flex items-center gap-2 text-[11px] text-zinc-500">
      <span>Gate 状态：</span>
      {counts.ready > 0 && <span className="text-emerald-600">{counts.ready} 就绪</span>}
      {counts.review > 0 && <span className="text-amber-600">{counts.review} 需审查</span>}
      {counts.blocked > 0 && <span className="text-red-600">{counts.blocked} 阻塞</span>}
      {counts.unknown > 0 && <span className="text-zinc-400">{counts.unknown} 未知</span>}
      <span className="text-zinc-300">|</span>
      <span>共 {total} 项</span>
    </div>
  );
}

/** SafeWordingFooter — renders safety disclaimer text. */
function SafeWordingFooter() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
      <p className="text-[11px] text-amber-800">
        <strong>当前为候选阶段</strong>
        。此面板展示的是 Runtime 候选阶段信息，尚未真正执行。需要经过 Runtime Gate
        确认后，才可进入后续 Runtime 阶段。当前仅为预览候选信息，需要进一步确认。
      </p>
    </div>
  );
}

/** ProceedIndicator — renders the Runtime readiness state. */
function ProceedIndicator({ canProceed, isBlocked, gates }: {
  canProceed: boolean;
  isBlocked: boolean;
  gates: RuntimeExecutionGate[];
}) {
  if (isBlocked) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
        <p className="text-xs font-medium text-red-800">
          Runtime Gate 存在阻塞项 · 无法进入 Runtime 门控阶段
        </p>
      </div>
    );
  }

  if (!canProceed) {
    const blockingGateCount = gates.filter(g => g.blocking && g.status !== "ready").length;
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
        <p className="text-xs font-medium text-amber-800">
          Runtime 就绪状态：需要先处理 {blockingGateCount} 个 Gate 阻塞项
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
      <p className="text-xs font-medium text-emerald-800">
        Runtime 就绪状态：候选已就绪，可进入 Runtime Gate 阶段
      </p>
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────────────────────

/**
 * RuntimeExecutionCandidatePanel — renders candidate information for display.
 *
 * This component is renderer-only. It does NOT execute Runtime.
 * It simply displays candidate eligibility information.
 */
export function RuntimeExecutionCandidatePanel({
  candidate,
}: RuntimeExecutionCandidatePanelProps) {
  const isBlocked = candidate.state === "blocked" || hasBlockingRuntimeExecutionGate(candidate);
  const canProceed = canRuntimeExecutionCandidateProceed(candidate);

  return (
    <WodenSection title="Runtime 候选阶段" bordered>
      <div className="space-y-3">
        {/* Candidate Header */}
        <CandidateHeader candidate={candidate} />

        {/* Candidate Summary */}
        <CandidateSummary summary={candidate.summary} />

        {/* Read-only badge */}
        {candidate.readOnly && <ReadOnlyBadge />}

        {/* Blocked state */}
        {isBlocked && candidate.blockedReason && (
          <BlockedBanner reason={candidate.blockedReason} />
        )}

        {/* Proceed/Runtime readiness state */}
        <ProceedIndicator
          canProceed={canProceed}
          isBlocked={isBlocked}
          gates={candidate.gates}
        />

        {/* Gate summary bar */}
        <GateSummaryBar gates={candidate.gates} />

        {/* Gate list */}
        <GateList gates={candidate.gates} />

        {/* Capability list */}
        <CapabilityList capabilities={candidate.capabilities} />

        {/* Safe wording footer */}
        <SafeWordingFooter />
      </div>
    </WodenSection>
  );
}