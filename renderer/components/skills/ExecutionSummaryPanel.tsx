/**
 * ExecutionSummaryPanel — Execution Summary Placeholder panel v0
 *
 * Shown after user clicks "确认运行" in Runtime Gate Review.
 * Displays a placeholder summary panel with:
 * - Skill info (name, id, category)
 * - Execution status: "尚未执行"
 * - Input summary (file, output dir, output name, extra requirements)
 * - Safety confirmation (gate reviewed, no scripts/files/deps)
 * - Result placeholders (output, log, error)
 * - Buttons: 返回修改, 回到 Skill
 *
 * Renderer-only — no IPC, no real execution, no subprocess.
 *
 * This is NOT an execution result panel.
 * It is a pre-execution UX surface for the placeholder phase.
 */
import { useCallback } from "react";
import {
  ArrowLeft,
  FileText,
  FolderOpen,
  Info,
  ListChecks,
  ShieldCheck,
  Undo2,
  RotateCcw,
} from "lucide-react";
import {
  type ExecutionSummaryDraft,
  type ExecutionSummaryStatus,
} from "../../../shared/executionSummary";
import { WodenSection } from "../ui/woden-section";

// ── Status display label ─────────────────────────────────────────────────

function getStatusLabel(status: ExecutionSummaryStatus): string {
  switch (status) {
    case "not_started":
      return "尚未执行";
    case "running":
      return "正在执行…";
    case "success":
      return "执行完成";
    case "failed":
      return "执行失败";
    case "cancelled":
      return "已取消";
  }
}

// ── Type ─────────────────────────────────────────────────────────────────

export interface ExecutionSummaryPanelProps {
  /** The placeholder execution summary draft to display */
  draft: ExecutionSummaryDraft;
  /** Called when user clicks "返回修改" */
  onBack?: () => void;
  /** Called when user clicks "回到 Skill" */
  onReturnToSkill?: () => void;
}

// ── Section Card ─────────────────────────────────────────────────────────

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <div className="flex items-center gap-2 border-b border-zinc-100 px-3 py-2">
        {icon && <span className="text-zinc-500">{icon}</span>}
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          {title}
        </span>
      </div>
      <div className="px-3 py-3">{children}</div>
    </div>
  );
}

// ── Skill Info Section ───────────────────────────────────────────────────

function SkillInfoSection({ draft }: { draft: ExecutionSummaryDraft }) {
  return (
    <SectionCard title="Skill 信息" icon={<Info size={13} />}>
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-medium text-zinc-400">名称</span>
          <span className="text-xs font-medium text-zinc-800">
            {draft.skillName || "—"}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-medium text-zinc-400">ID</span>
          <span className="font-mono text-[11px] text-zinc-600">
            {draft.skillId || "—"}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-medium text-zinc-400">分类</span>
          <span className="text-xs font-medium text-zinc-800">
            {draft.category || "—"}
          </span>
        </div>
      </div>
    </SectionCard>
  );
}

// ── Execution Status Section ─────────────────────────────────────────────

function ExecutionStatusSection({ status }: { status: ExecutionSummaryStatus }) {
  return (
    <SectionCard title="执行状态" icon={<ListChecks size={13} />}>
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-50 text-amber-500">
          <FileText size={13} />
        </span>
        <span className="text-sm font-medium text-zinc-800">
          {getStatusLabel(status)}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-zinc-500">
        下一阶段接入受控执行
      </p>
    </SectionCard>
  );
}

// ── Input Summary Section ────────────────────────────────────────────────

function InputSummarySection({ draft }: { draft: ExecutionSummaryDraft }) {
  const { inputSummary } = draft;

  return (
    <SectionCard title="输入摘要" icon={<FolderOpen size={13} />}>
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <FileText size={13} className="shrink-0 text-zinc-400" />
          <span className="text-zinc-600">输入文件：</span>
          <span className="font-mono text-zinc-800 truncate max-w-[200px]">
            {inputSummary.inputFile || "（未设置）"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <FolderOpen size={13} className="shrink-0 text-zinc-400" />
          <span className="text-zinc-600">输出目录：</span>
          <span className="font-mono text-zinc-800 truncate max-w-[200px]">
            {inputSummary.outputDirectory || "（未设置）"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <FileText size={13} className="shrink-0 text-zinc-400" />
          <span className="text-zinc-600">输出文件名：</span>
          <span className="font-mono text-zinc-800">
            {inputSummary.outputFileName || "（未设置）"}
          </span>
        </div>
        {inputSummary.extraRequirements && (
          <div className="flex items-start gap-2">
            <Info size={13} className="mt-0.5 shrink-0 text-zinc-400" />
            <span className="text-zinc-600">附加要求：</span>
            <span className="text-zinc-800">{inputSummary.extraRequirements}</span>
          </div>
        )}
      </div>
    </SectionCard>
  );
}

// ── Safety Confirmation Section ──────────────────────────────────────────

function SafetySection({ safety }: { safety: ExecutionSummaryDraft["safety"] }) {
  return (
    <SectionCard title="安全确认" icon={<ShieldCheck size={13} />}>
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck
            size={13}
            className={`shrink-0 ${safety.gateReviewed ? "text-emerald-500" : "text-zinc-300"}`}
          />
          <span className="text-zinc-700">
            已经过 Runtime Gate
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-zinc-100 text-[9px] text-zinc-400 font-mono leading-none">
            ×
          </span>
          <span className="text-zinc-500">当前没有执行任何脚本</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-zinc-100 text-[9px] text-zinc-400 font-mono leading-none">
            ×
          </span>
          <span className="text-zinc-500">当前没有写入任何文件</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-zinc-100 text-[9px] text-zinc-400 font-mono leading-none">
            ×
          </span>
          <span className="text-zinc-500">当前没有安装任何依赖</span>
        </div>
      </div>
    </SectionCard>
  );
}

// ── Result Placeholder Section ───────────────────────────────────────────

function ResultPlaceholderSection() {
  return (
    <SectionCard title="后续结果" icon={<FileText size={13} />}>
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-zinc-400 w-16 shrink-0">输出文件：</span>
          <span className="text-zinc-400 italic">等待生成</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-zinc-400 w-16 shrink-0">日　志：</span>
          <span className="text-zinc-400 italic">等待执行</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-zinc-400 w-16 shrink-0">错　误：</span>
          <span className="text-zinc-400 italic">无</span>
        </div>
      </div>
    </SectionCard>
  );
}

// ── Main Component ───────────────────────────────────────────────────────

/**
 * ExecutionSummaryPanel — placeholder execution summary panel.
 *
 * Shows skill info, "尚未执行" status, input summary, safety confirmation,
 * result placeholders, and navigation buttons.
 *
 * No execution happens. No IPC calls. Pure renderer UX.
 */
export function ExecutionSummaryPanel({
  draft,
  onBack,
  onReturnToSkill,
}: ExecutionSummaryPanelProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-2.5">
        <span className="text-xs font-semibold text-zinc-500">
          Execution Summary
        </span>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {/* 1. Skill 信息 */}
        <SkillInfoSection draft={draft} />

        {/* 2. 执行状态 */}
        <ExecutionStatusSection status={draft.status} />

        {/* 3. 输入摘要 */}
        <InputSummarySection draft={draft} />

        {/* 4. 安全确认 */}
        <SafetySection safety={draft.safety} />

        {/* 5. 后续结果 placeholder */}
        <ResultPlaceholderSection />
      </div>

      {/* Buttons */}
      <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              data-testid="exec-summary-back"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              <Undo2 size={13} />
              返回修改
            </button>
          )}
        </div>

        {onReturnToSkill && (
          <button
            type="button"
            onClick={onReturnToSkill}
            data-testid="exec-summary-return-skill"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            <RotateCcw size={13} />
            回到 Skill
          </button>
        )}
      </div>
    </div>
  );
}