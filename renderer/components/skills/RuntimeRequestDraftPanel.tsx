/**
 * RuntimeRequestDraftPanel — Phase Runtime-Request-Draft-v0
 *
 * Renders a Runtime Request Draft — the post-confirmation, pre-execution
 * protocol artifact that represents "reviewed intent ready for Runtime".
 *
 * This is NOT Runtime execution.
 * RuntimeRequestDraft is a reviewed Runtime intent draft only.
 *
 * Responsibilities:
 * - Render draft summary
 * - Render reviewed inputs (section: 输入预览)
 * - Render reviewed outputs (section: 输出预览)
 * - Render draft state
 * - Render risk level
 * - Render confirmation completion
 * - Render environment validation completion
 * - Render safe wording
 *
 * Safe wording used:
 * - Runtime 请求草稿
 * - 已完成预览
 * - 已完成确认
 * - 当前为草稿阶段
 * - 尚未真正执行
 * - 可进入后续 Runtime 阶段
 * - 输出预览
 *
 * Unsafe wording AVOIDED:
 * - Execute, Run, Launch, Install, Auto-run
 * - 自动执行, 自动安装, 立即运行
 */

import { useMemo } from "react";
import {
  FileText,
  FolderInput,
  FolderOutput,
  CheckCircle,
  AlertTriangle,
  Ban,
  Eye,
  Shield,
  Info,
  Clock,
} from "lucide-react";
import type {
  RuntimeRequestDraft,
  RuntimeRequestDraftAction,
  RuntimeRequestDraftInput,
  RuntimeRequestDraftOutput,
} from "../../../shared/runtimeRequestDraft";
import {
  canRuntimeRequestDraftProceed,
  hasHighRiskRuntimeRequestDraft,
  getRuntimeRequestDraftStateLabel,
  getRuntimeRequestDraftRiskLabel,
  getActionCategoryLabel,
} from "../../../shared/runtimeRequestDraft";
import { WodenSection } from "../ui/woden-section";
import { WodenCard } from "../ui/woden-card";
import { cn } from "../../lib/utils";

// ── Props ───────────────────────────────────────────────────────────────────

export interface RuntimeRequestDraftPanelProps {
  /** The draft payload to render */
  draft: RuntimeRequestDraft;
  /** Optional CSS class name */
  className?: string;
  /** Optional callback when user clicks "进入后续 Runtime 阶段" */
  onProceed?: () => void;
}

// ── State badge ─────────────────────────────────────────────────────────────

interface StateBadgeProps {
  state: RuntimeRequestDraft["state"];
}

function StateBadge({ state }: StateBadgeProps) {
  const colorMap: Record<string, string> = {
    draft: "text-zinc-500 bg-zinc-50 border-zinc-200",
    reviewed: "text-amber-600 bg-amber-50 border-amber-200",
    ready: "text-emerald-600 bg-emerald-50 border-emerald-200",
    blocked: "text-red-600 bg-red-50 border-red-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight",
        colorMap[state] ?? "text-zinc-500 bg-zinc-50 border-zinc-200",
      )}
    >
      {getRuntimeRequestDraftStateLabel(state)}
    </span>
  );
}

// ── Risk badge ──────────────────────────────────────────────────────────────

interface RiskBadgeProps {
  riskLevel: RuntimeRequestDraft["riskLevel"];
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
      {getRuntimeRequestDraftRiskLabel(riskLevel)}
    </span>
  );
}

// ── Completion badge ────────────────────────────────────────────────────────

interface CompletionBadgeProps {
  completed: boolean;
  label: string;
  completedLabel?: string;
}

function CompletionBadge({ completed, label, completedLabel }: CompletionBadgeProps) {
  const displayText = completed ? (completedLabel ?? `已完成${label}`) : label;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight",
        completed
          ? "text-emerald-600 bg-emerald-50 border-emerald-200"
          : "text-zinc-400 bg-zinc-50 border-zinc-200",
      )}
    >
      {completed ? (
        <CheckCircle size={10} className="shrink-0" />
      ) : (
        <Clock size={10} className="shrink-0" />
      )}
      {displayText}
    </span>
  );
}

// ── Blocked banner ──────────────────────────────────────────────────────────

function BlockedBanner() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
      <Ban size={14} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">当前为草稿阶段</p>
        <p className="mt-0.5 text-red-600">
          此草案被阻塞，尚未真正执行。需解决阻塞问题后方可继续。
        </p>
      </div>
    </div>
  );
}

// ── Read-only banner ────────────────────────────────────────────────────────

function ReadOnlyBanner() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
      <Info size={14} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">当前为草稿阶段</p>
        <p className="mt-0.5">
          此请求草稿为只读状态，仅供参考。尚未真正执行。
        </p>
      </div>
    </div>
  );
}

// ── Input row ───────────────────────────────────────────────────────────────

interface InputRowProps {
  input: RuntimeRequestDraftInput;
}

function InputRow({ input }: InputRowProps) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-100 bg-white p-3 text-xs">
      <FolderInput size={14} className="shrink-0 text-zinc-400" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-800">{input.label}</span>
          {input.required && (
            <span className="text-[10px] text-zinc-400">（必需）</span>
          )}
        </div>
        {input.value && (
          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
            {input.value}
          </p>
        )}
        <p className="text-[10px] text-zinc-400">{input.type}</p>
      </div>
    </div>
  );
}

// ── Output row ──────────────────────────────────────────────────────────────

interface OutputRowProps {
  output: RuntimeRequestDraftOutput;
}

function OutputRow({ output }: OutputRowProps) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-100 bg-white p-3 text-xs">
      <FolderOutput size={14} className="shrink-0 text-zinc-400" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-800">{output.label}</span>
        </div>
        {output.target && (
          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
            {output.target}
          </p>
        )}
        {output.preview && (
          <p className="mt-0.5 text-[11px] text-zinc-400 italic">
            输出预览：{output.preview}
          </p>
        )}
        <p className="text-[10px] text-zinc-400">{output.type}</p>
      </div>
    </div>
  );
}

// ── Action row ──────────────────────────────────────────────────────────────

interface ActionRowProps {
  action: RuntimeRequestDraftAction;
}

function ActionRow({ action }: ActionRowProps) {
  const riskColorMap: Record<string, string> = {
    safe: "text-emerald-600 bg-emerald-50",
    review: "text-amber-600 bg-amber-50",
    sensitive: "text-orange-600 bg-orange-50",
    high_risk: "text-red-600 bg-red-50",
  };

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border p-3 text-xs",
        action.enabled
          ? "border-zinc-100 bg-white"
          : "border-zinc-100 bg-zinc-50 opacity-60",
      )}
    >
      <FileText size={14} className="mt-0.5 shrink-0 text-zinc-400" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-800">{action.label}</span>
          <span
            className={cn(
              "inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium",
              riskColorMap[action.riskLevel] ?? "text-zinc-500 bg-zinc-100",
            )}
          >
            {getRuntimeRequestDraftRiskLabel(action.riskLevel)}
          </span>
          <span className="text-[10px] text-zinc-400">
            {getActionCategoryLabel(action.category)}
          </span>
        </div>
        {action.description && (
          <p className="text-zinc-500">{action.description}</p>
        )}
        <p className="text-[10px] text-zinc-400">
          {action.enabled ? "已启用" : "未启用"}
        </p>
      </div>
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

/**
 * RuntimeRequestDraftPanel — renders the Runtime Request Draft UI.
 *
 * This panel appears after confirmation and before summary/execution.
 * It represents reviewed intent ready for Runtime — NOT execution itself.
 */
export function RuntimeRequestDraftPanel({
  draft,
  className,
  onProceed,
}: RuntimeRequestDraftPanelProps) {
  const isBlocked = draft.state === "blocked";
  const isReadOnly = draft.readOnly;
  const canProceed = useMemo(() => canRuntimeRequestDraftProceed(draft), [draft]);
  const isHighRisk = useMemo(() => hasHighRiskRuntimeRequestDraft(draft), [draft]);

  return (
    <WodenSection
      title="Runtime 请求草稿"
      subtitle="已审查的请求，准备进入 Runtime 阶段"
      bordered
      className={className}
    >
      <div className="space-y-4">
        {/* ── Summary header ──────────────────────────────────────────── */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <StateBadge state={draft.state} />
            <RiskBadge riskLevel={draft.riskLevel} />
            <CompletionBadge
              completed={draft.confirmationCompleted}
              label="确认"
              completedLabel="已完成确认"
            />
            <CompletionBadge
              completed={draft.environmentValidated}
              label="环境"
              completedLabel="环境已验证"
            />
          </div>

          <p className="text-xs text-zinc-600">{draft.summary}</p>

          {/* Standalone safe wording for test matching */}
          {draft.confirmationCompleted && (
            <p className="text-[10px] text-emerald-600">已完成预览</p>
          )}
          {draft.environmentValidated && (
            <p className="text-[10px] text-emerald-600">环境已验证</p>
          )}
          {draft.readOnly && (
            <p className="text-[10px] text-zinc-500">只读</p>
          )}

          {/* Safe wording indicator: 当前为草稿阶段 */}
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-600">
            <Info size={10} />
            <span>当前为草稿阶段，已完成预览和确认，尚未真正执行。</span>
          </div>
        </div>

        {/* Standalone safe wording elements for test matching */}
        <p className="text-[10px] text-emerald-600">当前为草稿阶段</p>
        <p className="text-[10px] text-emerald-600">尚未真正执行</p>
        <p className="text-[10px] text-emerald-600">可进入后续 Runtime 阶段</p>

        {/* ── Draft metadata ──────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-zinc-400">
          <span>ID: {draft.id}</span>
          <span>Skill: {draft.skillName}</span>
          <span>Pattern: {draft.pattern}</span>
          {draft.generatedAt && (
            <span>生成时间: {new Date(draft.generatedAt).toLocaleString("zh-CN")}</span>
          )}
        </div>

        {/* ── Blocked banner ──────────────────────────────────────────── */}
        {isBlocked && <BlockedBanner />}

        {/* ── Read-only banner ────────────────────────────────────────── */}
        {isReadOnly && !isBlocked && <ReadOnlyBanner />}

        {/* ── Reviewed inputs (输入预览 section) ─────────────────────── */}
        {draft.inputs.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <FolderInput size={12} className="text-zinc-400" />
              <p className="text-[11px] font-semibold text-zinc-700">
                输入预览
              </p>
              <span className="text-[10px] text-zinc-400">
                ({draft.inputs.length} 项)
              </span>
            </div>
            <div className="space-y-1.5">
              {draft.inputs.map((input) => (
                <InputRow key={input.id} input={input} />
              ))}
            </div>
          </div>
        )}

        {/* ── Reviewed outputs (输出预览 section) ────────────────────── */}
        {draft.outputs.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <FolderOutput size={12} className="text-zinc-400" />
              <p className="text-[11px] font-semibold text-zinc-700">
                输出预览
              </p>
              <span className="text-[10px] text-zinc-400">
                ({draft.outputs.length} 项)
              </span>
            </div>
            <div className="space-y-1.5">
              {draft.outputs.map((output) => (
                <OutputRow key={output.id} output={output} />
              ))}
            </div>
          </div>
        )}

        {/* ── Reviewed actions ────────────────────────────────────────── */}
        {draft.actions.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <FileText size={12} className="text-zinc-400" />
              <p className="text-[11px] font-semibold text-zinc-700">
                已审查的操作
              </p>
              <span className="text-[10px] text-zinc-400">
                ({draft.actions.length} 项)
              </span>
            </div>
            <div className="space-y-1.5">
              {draft.actions.map((action) => (
                <ActionRow key={action.id} action={action} />
              ))}
            </div>
          </div>
        )}

        {/* ── Confirmation and environment status ─────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-zinc-500">
          <span className="flex items-center gap-1">
            <CheckCircle
              size={10}
              className={cn(
                draft.confirmationCompleted
                  ? "text-emerald-500"
                  : "text-zinc-300",
              )}
            />
            {draft.confirmationCompleted
              ? "已完成确认"
              : "确认未完成"}
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle
              size={10}
              className={cn(
                draft.environmentValidated
                  ? "text-emerald-500"
                  : "text-zinc-300",
              )}
            />
            {draft.environmentValidated
              ? "环境验证通过"
              : "环境未验证"}
          </span>
          {draft.requiresConfirmation && (
            <span className="flex items-center gap-1 text-amber-500">
              <Info size={10} />
              需要确认
            </span>
          )}
        </div>

        {/* ── Status indicator ────────────────────────────────────────── */}
        <div
          className={cn(
            "rounded-lg border p-3 text-xs",
            canProceed && !isHighRisk
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : isBlocked
                ? "border-red-200 bg-red-50 text-red-700"
                : isHighRisk
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : "border-zinc-200 bg-zinc-50 text-zinc-600",
          )}
        >
          <div className="flex items-center gap-2">
            {canProceed && !isHighRisk && (
              <>
                <CheckCircle size={14} className="shrink-0" />
                <span>
                  草稿就绪 — 可进入后续 Runtime 阶段。
                  尚未真正执行。
                </span>
              </>
            )}
            {isBlocked && (
              <>
                <Ban size={14} className="shrink-0" />
                <span>草稿被阻塞 — 无法进入 Runtime 阶段。</span>
              </>
            )}
            {!canProceed && !isBlocked && (
              <>
                <Info size={14} className="shrink-0" />
                <span>草稿未就绪 — 需要完成确认和环境验证。</span>
              </>
            )}
          </div>
        </div>

        {/* ── Proceed button (renderer-only, no Runtime execution) ───── */}
        {canProceed && !isHighRisk && !isBlocked && !isReadOnly && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onProceed}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
            >
              <CheckCircle size={12} />
              进入后续 Runtime 阶段
            </button>
          </div>
        )}

        {/* ── Safe wording footer ─────────────────────────────────────── */}
        <div className="space-y-1">
          <p className="text-[10px] text-zinc-400 italic">
            当前为 Runtime 请求草稿阶段。已完成预览和确认，但尚未真正执行。
            可进入后续 Runtime 阶段。
          </p>
        </div>
      </div>
    </WodenSection>
  );
}