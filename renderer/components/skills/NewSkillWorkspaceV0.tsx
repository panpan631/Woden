/**
 * NewSkillWorkspaceV0 — New Skill Runtime v0 workspace
 *
 * Implements the "新建 Skill" flow for the current phase:
 *
 *   User enters natural language
 *   → Safety intake check (blocked? show refusal)
 *   → Classification (vague? one clarification question)
 *   → SkillDraft review card
 *   → Confirm / Continue editing
 *   → Added as draft Skill in Skill Center (marked as "草稿 / 未接执行")
 *
 * ===== BOUNDARIES =====
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 * - SkillDraft is reviewable intent, NOT executable code
 * - No generated scripts, no IPC shell commands, no dependency install
 *
 * Ownership: renderer/components/skills/ only
 * No execution, no IPC to runtime, no script generation.
 */

import { useMemo, useState, useCallback } from "react";
import { Lightbulb, AlertTriangle, CheckCircle, ArrowLeft, HelpCircle } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";
import { classifySafetyIntake } from "../../../shared/runtimeSafetyIntake";
import type { RuntimeSafetyIntakeResult } from "../../../shared/runtimeSafetyIntake";
import type { SkillDraft, SkillDraftReviewStatus } from "../../../shared/skillDraft";
import {
  classifyRequest,
  getClarificationQuestion,
  getClarificationOptions,
} from "../../../shared/classificationRulesV0";
import type { ClassificationCategory } from "../../../shared/classificationRulesV0";

// ── Props ─────────────────────────────────────────────────────────────────────

export interface NewSkillWorkspaceV0Props {
  /** Called when user dismisses without creating (← 返回 or 取消). */
  onClose: () => void;
  /**
   * Called when the user confirms a SkillDraft.
   * The caller adds a mock SkillDefinition to local state only,
   * marked as "草稿 / 未接执行".
   */
  onDraftConfirmed: (skill: SkillDefinition, draft: SkillDraft) => void;
}

// ── View states ──────────────────────────────────────────────────────────────

type ViewMode =
  | "input"          // Initial textarea for user input
  | "safety_blocked" // Safety intake blocked the request
  | "clarification"  // Vague input — show one question
  | "draft_review"   // SkillDraft preview card
  | "confirmed";     // Draft confirmed — show success state

// ── EXAMPLE CHIPS ────────────────────────────────────────────────────────────

const EXAMPLE_CHIPS = [
  { label: "整理会议录音", text: "我想做一个把会议录音整理成销售总结的工具" },
  { label: "批量处理 PDF", text: "批量处理文件夹中的 PDF 文件" },
  { label: "生成 Word 文档", text: "根据模板自动生成 Word 文档" },
  { label: "整理知识", text: "整理会议纪要，提取关键信息" },
] as const;

// ── Constants for risk mapping ───────────────────────────────────────────────

function riskTypeLabel(riskType: string): string {
  switch (riskType) {
    case "read_only": return "只读";
    case "new_output": return "生成新文件";
    case "overwrite_modify": return "覆盖/修改";
    case "delete": return "删除操作";
    case "dependency_install": return "安装依赖";
    case "network_lookup": return "网络请求";
    case "unknown": return "未知";
    default: return riskType;
  }
}

function categoryLabel(category: string): string {
  switch (category) {
    case "ai_workflow": return "AI 工作流";
    case "product_doc": return "产品经理文档";
    case "file_processing": return "文件处理";
    case "runtime_tool": return "Runtime 工具";
    case "ai_prompt": return "AI 提示词";
    case "data_table": return "数据/表格";
    default: return category;
  }
}

// ── SkillDraft review UI builder ─────────────────────────────────────────────

/**
 * Build a SkillDraft-like review object from user input.
 *
 * This is a renderer-side deterministic intent review.
 * It does NOT execute, install, or generate code.
 * It only produces a reviewable SkillDraft preview.
 *
 * The full SkillDraft shared type is used for protocol compatibility,
 * but this is a preview-only draft — no authority granted.
 */
function buildSkillDraftReview(userInput: string): {
  skillName: string;
  category: string;
  userGoal: string;
  inputTypes: string[];
  outputTypes: string[];
  riskType: string;
  requiredCapabilities: string[];
  forbiddenActions: string[];
  missingInfo: string[];
  canProceed: boolean;
} {
  const input = userInput.trim();
  const inputLower = input.toLowerCase();

  // ── Skill Name ────────────────────────────────────────────────
  let skillName = "新 Skill 草稿";
  if (inputLower.includes("会议") && inputLower.includes("总结")) skillName = "会议录音销售总结";
  else if (inputLower.includes("会议") || inputLower.includes("纪要")) skillName = "会议纪要提取";
  else if (inputLower.includes("pdf") && inputLower.includes("批量")) skillName = "PDF 批量处理";
  else if (inputLower.includes("markdown") || inputLower.includes("word")) skillName = "文档转换工具";
  else if (inputLower.includes("pdf")) skillName = "PDF 处理工具";
  else if (inputLower.includes("总结")) skillName = "内容总结工具";
  else if (inputLower.includes("分析")) skillName = "数据分析工具";
  else if (inputLower.includes("提取")) skillName = "内容提取工具";
  else {
    const truncated = input.length <= 16 ? input : input.slice(0, 16) + "…";
    skillName = truncated;
  }

  // ── Classification -> Category ───────────────────────────────
  const classification = classifyRequest(input);
  const category = CLASSIFICATION_LABEL_MAP[classification.category] ?? classification.label;

  // ── User Goal ────────────────────────────────────────────────
  const userGoal = input;

  // ── Input Types ──────────────────────────────────────────────
  const inputTypes: string[] = [];
  if (inputLower.includes("会议") || inputLower.includes("录音")) inputTypes.push("录音文件");
  if (inputLower.includes("pdf")) inputTypes.push("PDF 文件");
  if (inputLower.includes("markdown") || inputLower.includes(".md")) inputTypes.push("Markdown 文件");
  if (inputLower.includes("word") || inputLower.includes("docx")) inputTypes.push("Word 文档");
  if (inputLower.includes("文件夹") || inputLower.includes("目录")) inputTypes.push("文件夹");
  if (inputLower.includes("csv") || inputLower.includes("excel")) inputTypes.push("表格文件");
  if (inputLower.includes("文本") || inputLower.includes("text")) inputTypes.push("文本内容");
  if (inputTypes.length === 0) inputTypes.push("文本输入");

  // ── Output Types ─────────────────────────────────────────────
  const outputTypes: string[] = [];
  if (inputLower.includes("总结") || inputLower.includes("销售")) outputTypes.push("销售总结报告");
  if (inputLower.includes("word") || (inputLower.includes("markdown") && inputLower.includes("转")))
    outputTypes.push("Word 文档");
  if (inputLower.includes("pdf") && (inputLower.includes("重命名") || inputLower.includes("批量")))
    outputTypes.push("重命名后的 PDF");
  if (inputLower.includes("分析")) outputTypes.push("分析报告");
  if (inputLower.includes("提取")) outputTypes.push("提取结果");
  if (outputTypes.length === 0) outputTypes.push("处理结果");

  // ── Risk Type ────────────────────────────────────────────────
  let riskType = "read_only";
  if (inputLower.includes("删除") || inputLower.includes("清除") || inputLower.includes("移除"))
    riskType = "delete";
  else if (inputLower.includes("重命名") || inputLower.includes("覆盖") || inputLower.includes("修改"))
    riskType = "overwrite_modify";
  else if (inputLower.includes("生成") || inputLower.includes("创建") || inputLower.includes("转换"))
    riskType = "new_output";
  else if (inputLower.includes("安装") || inputLower.includes("下载") || inputLower.includes("环境"))
    riskType = "dependency_install";

  // ── Required Capabilities ────────────────────────────────────
  const requiredCapabilities: string[] = [];
  if (riskType === "read_only") requiredCapabilities.push("读取文件");
  else requiredCapabilities.push("读取文件");
  if (outputTypes.length > 0 && outputTypes[0] !== "处理结果") requiredCapabilities.push("生成输出");
  if (riskType === "dependency_install") requiredCapabilities.push("安装依赖");
  if (inputLower.includes("网络") || inputLower.includes("api")) requiredCapabilities.push("网络请求");

  // ── Forbidden Actions ────────────────────────────────────────
  const forbiddenActions: string[] = ["删除原始文件"];
  if (riskType !== "dependency_install") forbiddenActions.push("自动安装依赖");
  forbiddenActions.push("修改系统设置");
  forbiddenActions.push("联网请求（除非明确声明）");

  // ── Missing Info ─────────────────────────────────────────────
  const missingInfo: string[] = [];
  if (classification.category === "needs_clarification") {
    missingInfo.push("需求不够明确，请补充更多细节");
  }

  // ── canProceed ───────────────────────────────────────────────
  const canProceed = missingInfo.length === 0 && riskType !== "delete";

  return {
    skillName,
    category,
    userGoal,
    inputTypes,
    outputTypes,
    riskType,
    requiredCapabilities,
    forbiddenActions,
    missingInfo,
    canProceed,
  };
}

// ── Category label map ───────────────────────────────────────────────────────

const CLASSIFICATION_LABEL_MAP: Record<string, string> = {
  ai_workflow: "AI 工作流",
  product_doc: "产品经理文档",
  file_processing: "文件处理",
  runtime_tool: "Runtime 工具",
  ai_prompt: "AI 提示词",
  data_table: "数据/表格",
  needs_clarification: "需要澄清",
};

// ── Component ─────────────────────────────────────────────────────────────────

export function NewSkillWorkspaceV0({ onClose, onDraftConfirmed }: NewSkillWorkspaceV0Props) {
  const [userInput, setUserInput] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("input");
  const [safetyResult, setSafetyResult] = useState<RuntimeSafetyIntakeResult | null>(null);
  const [clarificationAnswer, setClarificationAnswer] = useState<string | null>(null);
  const [confirmedDraft, setConfirmedDraft] = useState<{
    skillName: string;
    category: string;
  } | null>(null);

  // ── Live draft preview (recalculates on keystroke) ────────────────
  const draftReview = useMemo(() => {
    if (!userInput.trim() || viewMode === "safety_blocked") return null;
    return buildSkillDraftReview(userInput);
  }, [userInput, viewMode]);

  // ── Handle generating the SkillDraft ──────────────────────────────
  const handleGenerateDraft = useCallback(() => {
    const trimmed = userInput.trim();
    if (!trimmed) return;

    // Step 1: Safety intake
    const safety = classifySafetyIntake(trimmed);
    setSafetyResult(safety);

    if (safety.status === "blocked") {
      setViewMode("safety_blocked");
      return;
    }

    // Step 2: Classification — vague?
    const classification = classifyRequest(trimmed);
    if (classification.category === "needs_clarification") {
      setViewMode("clarification");
      return;
    }

    // Step 3: Show draft review
    setViewMode("draft_review");
  }, [userInput]);

  // ── Handle clarification answer ───────────────────────────────────
  const handleClarificationAnswer = useCallback((answer: string) => {
    setClarificationAnswer(answer);
    // Append the answer to user input for re-classification
    setUserInput((prev) => `${prev.trim()}\n${answer}`);
    // Re-evaluate: show draft review
    setViewMode("draft_review");
  }, []);

  // ── Handle confirm draft ──────────────────────────────────────────
  const handleConfirmDraft = useCallback(() => {
    if (!draftReview) return;

    const skill: SkillDefinition = {
      id: `draft_${Date.now()}`,
      name: draftReview.skillName,
      description: userInput.trim(),
      category: draftReview.category,
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    // Build a minimal SkillDraft-like object for the callback
    const draftLike: SkillDraft = {
      id: `sd_${Date.now().toString(16)}`,
      sourceIntentUserGoal: userInput.trim(),
      proposedSkillName: draftReview.skillName,
      domain: "",
      capabilityCategory: "viewer",
      capabilityType: draftReview.category,
      riskType: draftReview.riskType as any,
      authorityBoundary: "local_read_only",
      approvalState: "pending_review",
      inputTypes: draftReview.inputTypes,
      outputTypes: draftReview.outputTypes,
      allowedActions: draftReview.requiredCapabilities,
      forbiddenActions: draftReview.forbiddenActions,
      isReadOnly: draftReview.riskType === "read_only",
      requiresUserConfirmation: draftReview.riskType !== "read_only",
      requiresPreview: draftReview.riskType === "new_output" || draftReview.riskType === "overwrite_modify",
      missingInfo: draftReview.missingInfo,
      reviewStatus: "draft",
    };

    setConfirmedDraft({
      skillName: draftReview.skillName,
      category: draftReview.category,
    });
    setViewMode("confirmed");

    // Notify parent (caller adds to skill list as draft)
    onDraftConfirmed(skill, draftLike);
  }, [draftReview, userInput, onDraftConfirmed]);

  // ── Handle continue editing ──────────────────────────────────────
  const handleContinueEditing = useCallback(() => {
    setViewMode("input");
    setSafetyResult(null);
    setClarificationAnswer(null);
  }, []);

  // ── Handle chip click ─────────────────────────────────────────────
  const handleChipClick = useCallback((text: string) => {
    setUserInput(text);
    setViewMode("input");
    setSafetyResult(null);
    setClarificationAnswer(null);
  }, []);

  // ── Input change handler ──────────────────────────────────────────
  const handleInputChange = useCallback((value: string) => {
    setUserInput(value);
    // Reset view if editing after generation
    if (viewMode !== "input" && viewMode !== "clarification") {
      setViewMode("input");
      setSafetyResult(null);
      setClarificationAnswer(null);
    }
  }, [viewMode]);

  // ── Render: Safety Blocked ────────────────────────────────────────
  if (viewMode === "safety_blocked" && safetyResult) {
    return (
      <div className="flex h-full flex-col bg-white">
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
            <AlertTriangle size={14} className="shrink-0 text-red-500" />
            <h1 className="text-sm font-semibold text-zinc-900">安全拦截</h1>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-lg">
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
              <AlertTriangle size={32} className="mx-auto mb-3 text-red-400" />
              <h2 className="mb-2 text-base font-semibold text-red-900">请求已被拒绝</h2>
              <p className="mb-4 text-sm text-red-700">
                {safetyResult.userMessage ?? "该请求涉及安全敏感内容，无法继续。"}
              </p>
              {safetyResult.reason && (
                <p className="mb-4 text-xs text-red-500">原因：{safetyResult.reason}</p>
              )}
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleContinueEditing}
                  className="inline-flex h-8 items-center rounded-lg border border-red-200 bg-white px-4 text-xs font-medium text-red-700 transition-colors hover:bg-red-50"
                >
                  修改请求
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-8 items-center rounded-lg bg-red-600 px-4 text-xs font-medium text-white transition-colors hover:bg-red-700"
                >
                  返回技能中心
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-zinc-200 px-6 py-2.5">
          <p className="text-[11px] text-zinc-400">AI 无执行权限。当前仅为安全审查结果。</p>
        </div>
      </div>
    );
  }

  // ── Render: Clarification ─────────────────────────────────────────
  if (viewMode === "clarification") {
    return (
      <div className="flex h-full flex-col bg-white">
        <div className="shrink-0 border-b border-zinc-200 px-6 pb-3 pt-4">
          <button
            type="button"
            onClick={() => setViewMode("input")}
            aria-label="返回输入"
            className="mb-2 inline-flex items-center gap-1 text-xs text-zinc-400 transition-colors hover:text-zinc-600"
          >
            <ArrowLeft size={11} />
            返回
          </button>
          <div className="flex items-center gap-2">
            <HelpCircle size={14} className="shrink-0 text-amber-500" />
            <h1 className="text-sm font-semibold text-zinc-900">需要更多信息</h1>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-lg">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="mb-4 text-sm font-semibold text-amber-900">
                {getClarificationQuestion()}
              </h2>
              <div className="space-y-2">
                {getClarificationOptions().map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleClarificationAnswer(option)}
                    className="w-full rounded-xl border border-amber-200 bg-white px-4 py-3 text-left text-sm text-zinc-700 transition-colors hover:bg-amber-50"
                  >
                    {option}
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={handleContinueEditing}
                  className="inline-flex h-8 items-center rounded-lg border border-amber-200 bg-white px-4 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-50"
                >
                  重新输入
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: Confirmed ─────────────────────────────────────────────
  if (viewMode === "confirmed" && confirmedDraft) {
    return (
      <div className="flex h-full flex-col bg-white">
        <div className="shrink-0 border-b border-zinc-200 px-6 pb-3 pt-4">
          <div className="flex items-center gap-2">
            <CheckCircle size={14} className="shrink-0 text-green-500" />
            <h1 className="text-sm font-semibold text-zinc-900">草稿已确认</h1>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-lg">
            <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
              <CheckCircle size={40} className="mx-auto mb-3 text-green-400" />
              <h2 className="mb-1 text-base font-semibold text-green-900">Skill 草稿已添加</h2>
              <p className="mb-2 text-sm text-green-700">
                <span className="font-medium">{confirmedDraft.skillName}</span>（{confirmedDraft.category}）
              </p>
              <div className="mx-auto mb-4 inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-100 px-3 py-1">
                <span className="text-[11px] font-medium text-green-700">草稿 / 未接执行</span>
              </div>
              <p className="mb-5 text-xs text-green-600">
                当前只是 Skill 草稿，不会执行任何操作。
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-8 items-center rounded-lg bg-green-600 px-4 text-xs font-medium text-white transition-colors hover:bg-green-700"
                >
                  返回技能中心
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-zinc-200 px-6 py-2.5">
          <p className="text-[11px] text-zinc-400">
            当前只是 Skill 草稿，未连接 Runtime 执行，不会执行任何操作。
          </p>
        </div>
      </div>
    );
  }

  // ── Render: Input / Draft Review (Default) ────────────────────────
  return (
    <div className="flex h-full flex-col bg-white">
      {/* ── Header ── */}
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

      {/* ── Scrollable content ── */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 py-5">
          <div className="grid grid-cols-2 gap-4">
            {/* ════════════════════════════════════════════════════════════
                LEFT: Input / Clarification / Safety
                ════════════════════════════════════════════════════════════ */}
            <div className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                描述你想创建的 Skill
              </p>

              <label
                htmlFor="new-skill-input"
                className="mb-2 text-sm font-semibold text-zinc-900"
              >
                你想让 Woden 帮你做什么？
              </label>

              <textarea
                id="new-skill-input"
                aria-label="描述你的 Skill 需求"
                value={userInput}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={[
                  "例如：",
                  "· 我想做一个把会议录音整理成销售总结的工具",
                  "· 批量整理 PDF 文件",
                  "· 自动提取会议纪要",
                  "· Markdown 转 Word",
                ].join("\n")}
                rows={6}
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
                      onClick={() => handleChipClick(chip.text)}
                      className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-600 transition-colors hover:bg-zinc-50"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Primary button ── */}
              <div className="mt-4">
                <button
                  type="button"
                  onClick={handleGenerateDraft}
                  disabled={!userInput.trim() || viewMode === "confirmed"}
                  aria-label="生成 Skill 草稿"
                  className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  生成 Skill 草稿
                </button>
              </div>
            </div>

            {/* ════════════════════════════════════════════════════════════
                RIGHT: SkillDraft Preview / Safety Result
                ════════════════════════════════════════════════════════════ */}
            <div className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                Woden 整理结果
              </p>

              {!userInput.trim() || viewMode === "input" || viewMode === "clarification" ? (
                /* ── Empty state ── */
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white">
                    <Lightbulb size={14} className="text-zinc-400" />
                  </div>
                  <p className="text-xs text-zinc-400">输入需求后，</p>
                  <p className="text-xs text-zinc-400">Woden 会在这里整理 Skill 草稿</p>
                </div>
              ) : viewMode === "draft_review" && draftReview ? (
                /* ── Draft review card ── */
                <div className="space-y-3.5 overflow-auto">
                  {/* Protocol notice */}
                  <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2">
                    <p className="text-[11px] font-medium text-amber-600">⚠ Skill 草稿预览</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      以下为 Woden 根据需求整理的结果，尚未创建实际 Skill。
                    </p>
                  </div>

                  <DraftField label="Skill 名称" value={draftReview.skillName} bold />
                  <DraftField label="分类" value={draftReview.category} />
                  <DraftField label="用户目标" value={draftReview.userGoal} />
                  <DraftField label="输入类型" value={draftReview.inputTypes.join("、")} />
                  <DraftField label="输出类型" value={draftReview.outputTypes.join("、")} />
                  <DraftField label="风险类型" value={riskTypeLabel(draftReview.riskType)} />

                  {draftReview.riskType === "dependency_install" && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                      <p className="text-[11px] font-medium text-amber-700">⚠ 需要确认</p>
                      <p className="mt-0.5 text-[11px] text-amber-600">
                        此 Skill 可能需要安装依赖，请确认后再继续。
                      </p>
                    </div>
                  )}

                  <DraftField
                    label="需要的能力"
                    value={draftReview.requiredCapabilities.join("、")}
                  />

                  <DraftField
                    label="不允许的行为"
                    value={draftReview.forbiddenActions.join("、")}
                    muted
                  />

                  {draftReview.missingInfo.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                      <p className="text-[11px] font-medium text-amber-700">缺失信息</p>
                      {draftReview.missingInfo.map((info, i) => (
                        <p key={i} className="mt-0.5 text-[11px] text-amber-600">• {info}</p>
                      ))}
                    </div>
                  )}

                  <DraftField
                    label="是否可进入下一步"
                    value={draftReview.canProceed ? "是" : "否"}
                  />

                  {/* Review buttons */}
                  <div className="mt-4 space-y-2">
                    <button
                      type="button"
                      onClick={handleConfirmDraft}
                      disabled={!draftReview.canProceed}
                      aria-label="确认草稿"
                      className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      确认草稿
                    </button>
                    <button
                      type="button"
                      onClick={handleContinueEditing}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
                    >
                      继续修改
                    </button>
                  </div>

                  {/* Status indicator */}
                  <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
                    <p className="text-[11px] font-medium text-zinc-500">当前状态</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      仅生成 Skill 草稿，尚未进入 Runtime 执行
                    </p>
                  </div>
                </div>
              ) : /* ── Fallback: show empty draft prompt ── */
              userInput.trim() && viewMode === "input" ? (
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white">
                    <Lightbulb size={14} className="text-zinc-400" />
                  </div>
                  <p className="text-xs text-zinc-500">点击「生成 Skill 草稿」</p>
                  <p className="text-xs text-zinc-400">Woden 会在这里展示整理结果</p>
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white">
                    <Lightbulb size={14} className="text-zinc-400" />
                  </div>
                  <p className="text-xs text-zinc-400">输入需求后，</p>
                  <p className="text-xs text-zinc-400">Woden 会在这里整理 Skill 草稿</p>
                </div>
              )}
            </div>
          </div>

          {/* ── Boundary notice ── */}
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

// ── DraftField sub-component ──────────────────────────────────────────────────

function DraftField({
  label,
  value,
  bold,
  muted,
}: {
  label: string;
  value: string;
  bold?: boolean;
  muted?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-zinc-400">{label}</p>
      <p
        className={`mt-0.5 text-sm ${
          bold
            ? "font-semibold text-zinc-900"
            : muted
              ? "text-zinc-400"
              : "text-zinc-700"
        }`}
      >
        {value}
      </p>
    </div>
  );
}