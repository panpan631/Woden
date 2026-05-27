/**
 * NewSkillWorkspaceV0 — New Skill Runtime v0 UI
 *
 * Flow:
 * ────────────────────────────────────────────────────────────────────────────
 *  用户输入自然语言需求
 *  → 安全检查 (RuntimeSafetyIntake)
 *  → 若 unsafe → 拒绝/需审核
 *  → 若 vague → 一个澄清问题
 *  → 若足够清晰 → 生成 SkillDraft 审查卡
 *  → 确认草稿 → 加入技能中心，标记为 "草稿 / 未接执行"
 *
 * Authority boundary
 * ────────────────────────────────────────────────────────────────────────────
 * renderer = zero execution authority
 * AI       = zero execution authority
 * main     = sole execution authority
 *
 * NewSkillWorkspaceV0 is a review-only intake surface:
 * - No generated code
 * - No generated IPC
 * - No generated shell commands
 * - No install commands
 * - No Python scripts
 * - No agent loop
 * - No Runtime execution
 *
 * SkillDraft is reviewable intent, NOT executable code.
 *
 * Ownership: renderer/components/new-skill/
 */

import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, Lightbulb, MessageCircleQuestion } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";
import { createSkillDraftFromUserGoal, type SkillDraft } from "../../../shared/skillDraft";
import { classifySafetyIntake } from "../../../shared/runtimeSafetyIntake";
import { type V0Category, classifyCategoryV0, getCategoryLabelV0 } from "./classificationRulesV0";

// ── SkillDraftReviewCard ──────────────────────────────────────────────────────
// Display-only card for reviewing a SkillDraft.
// Renders all draft fields in a readable card layout.

interface SkillDraftReviewCardProps {
  draft: SkillDraft;
  category: V0Category;
  categoryLabel: string;
  onConfirm: () => void;
  onRevise: () => void;
  confirmed: boolean;
}

function SkillDraftReviewCard({
  draft,
  category,
  categoryLabel,
  onConfirm,
  onRevise,
  confirmed,
}: SkillDraftReviewCardProps) {
  const riskLabelMap: Record<string, string> = {
    read_only: "只读",
    new_output: "新输出",
    overwrite_modify: "覆写/修改",
    delete: "删除",
    dependency_install: "安装依赖",
    network_lookup: "网络请求",
    unknown: "未知",
  };

  const riskColorMap: Record<string, string> = {
    read_only: "text-green-700 bg-green-50 border-green-200",
    new_output: "text-blue-700 bg-blue-50 border-blue-200",
    overwrite_modify: "text-amber-700 bg-amber-50 border-amber-200",
    delete: "text-red-700 bg-red-50 border-red-200",
    dependency_install: "text-orange-700 bg-orange-50 border-orange-200",
    network_lookup: "text-purple-700 bg-purple-50 border-purple-200",
    unknown: "text-zinc-700 bg-zinc-50 border-zinc-200",
  };

  return (
    <div className="flex flex-col gap-3">
      {/* ── Draft header ── */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">{draft.proposedSkillName}</h3>
            <span
              className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                riskColorMap[draft.riskType] ?? riskColorMap.unknown
              }`}
            >
              {riskLabelMap[draft.riskType] ?? draft.riskType}
            </span>
          </div>
          <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-600">
            {categoryLabel}
          </span>
        </div>
        <p className="mt-2 text-xs text-zinc-600">{draft.sourceIntentUserGoal}</p>
      </div>

      {/* ── Input/Output types ── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">输入类型</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {draft.inputTypes.length > 0 ? (
              draft.inputTypes.map((t, i) => (
                <span
                  key={i}
                  className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-700"
                >
                  {t}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-zinc-400">待明确</span>
            )}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">输出类型</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {draft.outputTypes.length > 0 ? (
              draft.outputTypes.map((t, i) => (
                <span
                  key={i}
                  className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-700"
                >
                  {t}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-zinc-400">待明确</span>
            )}
          </div>
        </div>
      </div>

      {/* ── Allowed / Forbidden actions ── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-green-600">允许</p>
          <ul className="mt-1.5 space-y-0.5">
            {draft.allowedActions.map((a, i) => (
              <li key={i} className="text-[11px] text-zinc-700">
                ✓ {a}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-red-500">禁止</p>
          <ul className="mt-1.5 space-y-0.5">
            {draft.forbiddenActions.map((a, i) => (
              <li key={i} className="text-[11px] text-zinc-700">
                ✗ {a}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ── Missing info ── */}
      {draft.missingInfo.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-medium text-amber-700">缺失信息</p>
          <ul className="mt-1 space-y-0.5">
            {draft.missingInfo.map((info, i) => (
              <li key={i} className="text-[11px] text-amber-600">• {info}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Read-only / Confirmation flags ── */}
      <div className="flex gap-2">
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${
            draft.isReadOnly
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-zinc-200 bg-zinc-50 text-zinc-500"
          }`}
        >
          {draft.isReadOnly ? "只读" : "可修改"}
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${
            draft.requiresUserConfirmation
              ? "border-amber-200 bg-amber-50 text-amber-700"
              : "border-zinc-200 bg-zinc-50 text-zinc-500"
          }`}
        >
          {draft.requiresUserConfirmation ? "需确认" : "自动"}
        </span>
      </div>

      {/* ── Status banner ── */}
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
        <p className="text-[11px] text-zinc-500">
          {confirmed
            ? "已确认草稿，将加入技能中心"
            : "当前仅生成 Skill 草稿，尚未进入 Runtime 执行"}
        </p>
      </div>

      {/* ── Review buttons ── */}
      {!confirmed && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex h-8 items-center rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            确认草稿
          </button>
          <button
            type="button"
            onClick={onRevise}
            className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            继续修改
          </button>
        </div>
      )}
    </div>
  );
}

// ── Safety Banner ────────────────────────────────────────────────────────────

interface SafetyBannerProps {
  title: string;
  message: string;
  type: "blocked" | "review";
}

function SafetyBanner({ title, message, type }: SafetyBannerProps) {
  const colors =
    type === "blocked"
      ? "border-red-200 bg-red-50 text-red-800"
      : "border-amber-200 bg-amber-50 text-amber-800";

  return (
    <div className={`rounded-xl border p-4 ${colors}`}>
      <div className="flex items-start gap-2">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-xs">{message}</p>
        </div>
      </div>
    </div>
  );
}

// ── Clarification Question ───────────────────────────────────────────────────

interface ClarificationProps {
  onSelect: (option: string) => void;
  onContinueEdit: () => void;
}

const CLARIFICATION_OPTIONS = [
  { value: "file", label: "文件" },
  { value: "document", label: "文档内容" },
  { value: "ai", label: "AI 提示词" },
  { value: "data", label: "数据/表格" },
  { value: "runtime", label: "Runtime 工具" },
];

function ClarificationQuestion({ onSelect, onContinueEdit }: ClarificationProps) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <div className="flex items-start gap-2">
        <MessageCircleQuestion size={14} className="mt-0.5 shrink-0 text-amber-600" />
        <div>
          <p className="text-sm font-semibold text-amber-800">需要更多信息</p>
          <p className="mt-0.5 text-xs text-amber-700">
            你想让这个 Skill 主要处理什么？
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {CLARIFICATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelect(opt.label)}
                className="inline-flex items-center rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100"
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-amber-600">
            选择一个方向后，Woden 会重新整理 Skill 草稿
          </p>
          <button
            type="button"
            onClick={onContinueEdit}
            className="mt-2 inline-flex items-center text-[11px] text-amber-600 underline hover:text-amber-800"
          >
            继续编辑描述
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Empty State ──────────────────────────────────────────────────────────────

function DraftEmptyState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white">
        <Lightbulb size={14} className="text-zinc-400" />
      </div>
      <p className="text-xs text-zinc-400">输入需求后，</p>
      <p className="text-xs text-zinc-400">Woden 会在这里整理 Skill 草稿</p>
    </div>
  );
}

// ── Example Chips ────────────────────────────────────────────────────────────

const EXAMPLE_CHIPS = [
  { label: "会议总结", text: "我想做一个把会议录音整理成销售总结的工具" },
  { label: "批量处理文件", text: "批量处理文件夹中的 PDF 文件" },
  { label: "文档转换", text: "把 Markdown 转成 Word 文档" },
  { label: "整理知识", text: "自动提取网页内容并整理成知识库" },
] as const;

// ── Props ───────────────────────────────────────────────────────────────────

export interface NewSkillWorkspaceV0Props {
  onClose: () => void;
  onDraftCreated: (skill: SkillDefinition) => void;
}

// ── Phase 2: Feedback States ────────────────────────────────────────────────

type WorkspacePhase = "input" | "draft_ready";

// ── Component ───────────────────────────────────────────────────────────────

/**
 * NewSkillWorkspaceV0 — New Skill creation with full v0 flow.
 *
 * Flow per phase:
 *
 * Phase 1 — Safety & Classification:
 *   1. User types natural language
 *   2. On "生成 Skill 草稿" click:
 *      a. Run classifySafetyIntake(input)
 *      b. If blocked → show refusal message
 *      c. If needs_review → show review banner
 *      d. If safe → proceed to SkillDraft generation
 *
 * Phase 2 — SkillDraft Generation:
 *   1. Run createSkillDraftFromUserGoal(input)
 *   2. Run classifyCategoryV0(input) for category label
 *   3. If missingInfo.length > 0 → show clarification question
 *   4. If clear → show SkillDraftReviewCard
 *
 * Phase 3 — Review:
 *   1. User clicks "确认草稿" → convert to SkillDefinition, call onDraftCreated
 *   2. User clicks "继续修改" → return to input phase
 *
 * Boundary enforcement:
 * - No generated code
 * - No generated IPC
 * - No generated shell commands
 * - No install commands
 * - No Python scripts
 * - No agent loop
 */
export function NewSkillWorkspaceV0({ onClose, onDraftCreated }: NewSkillWorkspaceV0Props) {
  const [userInput, setUserInput] = useState("");
  const [phase, setPhase] = useState<WorkspacePhase>("input");
  const [confirmed, setConfirmed] = useState(false);

  // ── Safety intake result (recalculated on every keystroke, but not shown until click) ──
  const safetyResult = useMemo(() => classifySafetyIntake(userInput), [userInput]);

  // ── SkillDraft and category (recalculated on every keystroke — pure, zero side-effects) ──
  const draftResult = useMemo(() => {
    if (!userInput.trim() || safetyResult.status !== "safe") return null;
    try {
      const draft = createSkillDraftFromUserGoal(userInput);
      const category = classifyCategoryV0(userInput);
      const categoryLabel = getCategoryLabelV0(category);
      return { draft, category, categoryLabel };
    } catch {
      return null;
    }
  }, [userInput, safetyResult.status]);

  // ── UI display states ──
  const [safetyMessage, setSafetyMessage] = useState<{
    type: "blocked" | "review";
    title: string;
    message: string;
  } | null>(null);
  const [showClarification, setShowClarification] = useState(false);

  /** Reset UI states when input changes */
  function handleInputChange(value: string) {
    setUserInput(value);
    setPhase("input");
    setConfirmed(false);
    setSafetyMessage(null);
    setShowClarification(false);
  }

  /** Step 1: Generate SkillDraft — runs safety + classification */
  function handleGenerateDraft() {
    if (!userInput.trim()) return;

    // ── Safety check ──
    if (safetyResult.status === "blocked") {
      setSafetyMessage({
        type: "blocked",
        title: "请求已被拒绝",
        message: safetyResult.userMessage ?? "该请求违反安全规则，无法创建 Skill。",
      });
      setPhase("input");
      return;
    }

    if (safetyResult.status === "needs_review") {
      setSafetyMessage({
        type: "review",
        title: "需要审核",
        message: safetyResult.userMessage ?? "该请求需要进一步确认用途。",
      });
      setPhase("input");
      return;
    }

    // ── Clear safety messages when safe ──
    setSafetyMessage(null);

    // ── Classification + Draft ──
    if (!draftResult) return;

    // ── Clarification check ──
    if (draftResult.draft.missingInfo.length > 0) {
      setShowClarification(true);
      setPhase("input");
      return;
    }

    // ── Show draft ──
    setShowClarification(false);
    setPhase("draft_ready");
  }

  /** Handle clarification option selection — append to input and regenerate */
  function handleClarificationSelect(optionLabel: string) {
    const newInput = `${userInput.trim()} (${optionLabel})`;
    setUserInput(newInput);
  }

  /** Step 2: Confirm draft — create SkillDefinition and call parent handler */
  function handleConfirmDraft() {
    if (!draftResult) return;
    setConfirmed(true);

    // Build a SkillDefinition marked as "草稿 / 未接执行"
    const skillId = `draft_${draftResult.draft.id}`;
    const newSkill: SkillDefinition = {
      id: skillId,
      name: draftResult.draft.proposedSkillName,
      description: draftResult.draft.sourceIntentUserGoal,
      category: draftResult.categoryLabel,
      version: "0.1.0-draft",
      kind: "ai-generated",
      icon: "sparkles",
    };

    onDraftCreated(newSkill);
  }

  /** Revise — return to input phase */
  function handleReviseDraft() {
    setPhase("input");
  }

  return (
    <div className="flex h-full flex-col bg-white">
      {/* ── Compact header ── */}
      <div className="shrink-0 border-b border-zinc-200 px-6 pb-3 pt-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="返回技能中心"
          className="mb-2 inline-flex items-center gap-1 text-xs text-zinc-400 transition-colors hover:text-zinc-600"
        >
          <ArrowLeft size={11} />
          技能中心
        </button>
        <div className="flex items-center gap-2">
          <Lightbulb size={14} className="shrink-0 text-zinc-500" />
          <h1 className="text-sm font-semibold text-zinc-900">新建 Skill</h1>
        </div>
        <p className="mt-0.5 text-xs text-zinc-500">
          用自然语言描述你想要的能力，Woden 会先整理成 Skill 草稿。
        </p>
      </div>

      {/* ── Scrollable main content ── */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 py-5">
          <div className="grid grid-cols-2 gap-4">
            {/* ────────────────────────────────────────────────────────────────
                Left card — intent input
                ──────────────────────────────────────────────────────────────── */}
            <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                描述你想创建的 Skill
              </p>

              <label
                htmlFor="skill-intent-input-v0"
                className="mb-2 text-sm font-semibold text-zinc-900"
              >
                你想让 Woden 帮你做什么？
              </label>

              <textarea
                id="skill-intent-input-v0"
                aria-label="描述你的 Skill 需求"
                value={userInput}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={[
                  "例如：",
                  "· 批量整理 PDF 文件",
                  "· 把会议录音整理成销售总结",
                  "· Markdown 转 Word",
                  "· 提取网页内容并整理成知识库",
                ].join("\n")}
                rows={5}
                className="resize-none rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-white focus:ring-1 focus:ring-zinc-200"
              />

              <p className="mt-1.5 text-[11px] text-zinc-400">
                用自然语言描述即可，Woden 会帮助你整理为 Skill 草稿
              </p>

              {/* ── Example chips ── */}
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] text-zinc-400">快速示例：</p>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => handleInputChange(chip.text)}
                      className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-600 transition-colors hover:bg-zinc-50"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Safety message ── */}
              {safetyMessage && (
                <div className="mt-4">
                  <SafetyBanner
                    title={safetyMessage.title}
                    message={safetyMessage.message}
                    type={safetyMessage.type}
                  />
                </div>
              )}

              {/* ── Clarification question ── */}
              {showClarification && (
                <div className="mt-4">
                  <ClarificationQuestion
                    onSelect={(option) => {
                      handleClarificationSelect(option);
                      setShowClarification(false);
                    }}
                    onContinueEdit={() => setShowClarification(false)}
                  />
                </div>
              )}

              {/* ── Action buttons ── */}
              <div className="mt-auto pt-5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateDraft}
                    disabled={!userInput.trim() || phase === "draft_ready"}
                    aria-label="生成 Skill 草稿"
                    className="inline-flex h-8 items-center rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    生成 Skill 草稿
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
                  >
                    取消
                  </button>
                </div>
              </div>
            </div>

            {/* ────────────────────────────────────────────────────────────────
                Right card — Woden draft preview
                Protocol boundary: preview only, no execution, no Runtime authority
                ──────────────────────────────────────────────────────────────── */}
            <div className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                Woden 整理结果
              </p>

              {phase === "input" && !draftResult && (
                <DraftEmptyState />
              )}

              {phase === "input" && draftResult && safetyResult.status === "safe" && (
                <DraftEmptyState />
              )}

              {phase === "draft_ready" && draftResult && (
                <SkillDraftReviewCard
                  draft={draftResult.draft}
                  category={draftResult.category}
                  categoryLabel={draftResult.categoryLabel}
                  onConfirm={handleConfirmDraft}
                  onRevise={handleReviseDraft}
                  confirmed={confirmed}
                />
              )}
            </div>
          </div>

          {/* ── Page-level boundary notice ── */}
          <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5">
            <p className="text-[11px] text-zinc-400">
              当前仅创建 Skill 草稿，不会执行脚本、安装依赖或修改文件。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}