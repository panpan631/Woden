/**
 * NewSkillWorkspaceV0 — New Skill Runtime v0 workspace (SINGLE-PAGE FLOW)
 *
 * Refactored v0.3: Integrated review UI with compact layout.
 * - Left narrow input card (textarea + chips + generate button)
 * - Right large result workspace with top summary cards + 2x2 content grid
 * - All protocol tokens translated to user-facing Chinese labels
 *
 * No intermediate pages, no multi-step buttons like:
 *   - 确认草稿
 *   - 生成 Runtime 方案
 *   - 预览 Runtime 工作区
 *
 * Primary buttons:
 *   - 确认并加入技能中心
 *   - 继续修改
 *
 * After confirming: completion state with "返回技能中心" and "继续创建".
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

import { useMemo, useState, useCallback, useRef } from "react";
import {
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  ArrowLeft,
  HelpCircle,
  FileCode,
  Shield,
  Cpu,
  Eye,
  Save,
  RotateCcw,
  Edit,
} from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";
import { classifySafetyIntake } from "../../../shared/runtimeSafetyIntake";
import type { RuntimeSafetyIntakeResult } from "../../../shared/runtimeSafetyIntake";
import type { SkillDraft } from "../../../shared/skillDraft";
import {
  classifyRequest,
  getClarificationOptions,
} from "../../../shared/classificationRulesV0";
import {
  mapSkillDraftToRuntimePlan,
  type RuntimeMappingPlan,
} from "../../../shared/skillDraftRuntimeMapping";
import {
  buildRuntimeWorkspacePreview,
  type RuntimeWorkspacePreview,
} from "../../../shared/runtimeWorkspacePreview";
import {
  buildRuntimeWorkspaceInputPreview,
  type RuntimeWorkspaceInputPreview,
} from "../../../shared/runtimeWorkspaceInputPreview";
import { RuntimeInputPreviewPanel } from "./RuntimeInputPreviewPanel";

// ── Props ─────────────────────────────────────────────────────────────────────

export interface NewSkillWorkspaceV0Props {
  /** Called when user dismisses without creating (← 返回 or 取消). */
  onClose: () => void;
  /**
   * Called when the user confirms a SkillDraft.
   * The caller adds a mock SkillDefinition to local state only,
   * marked as "草稿 / 未接执行".
   *
   * IMPORTANT: The caller must NOT navigate away immediately.
   * Navigation only happens on onClose() call (explicit 返回/返回技能中心).
   */
  onDraftConfirmed: (skill: SkillDefinition, draft: SkillDraft) => void;
  /**
   * Called when the user saves an updated draft (edit → regenerate → save).
   * The caller updates the existing SkillDefinition in local state.
   * This avoids creating a duplicate draft Skill.
   */
  onDraftUpdated?: (skill: SkillDefinition, draft: SkillDraft) => void;
  /**
   * When provided, the workspace opens with this input text pre-filled
   * and immediately shows the integrated review (reopen of an existing draft).
   * No editing persistence — just restores the original workspace state.
   */
  reopenDraftUserInput?: string;
  /**
   * When provided along with reopenDraftUserInput, identifies the existing
   * draft Skill to update on save rather than creating a new one.
   */
  reopeningSkill?: SkillDefinition;
}

// ── View states ──────────────────────────────────────────────────────────────

type ViewMode =
  | "input"          // Initial textarea for user input
  | "safety_blocked" // Safety intake blocked the request
  | "clarification"  // Vague input — show one question
  | "review"         // Integrated review: Skill draft + Runtime plan + Input preview
  | "completed";     // Draft confirmed — show completion state

// ── EXAMPLE CHIPS ────────────────────────────────────────────────────────────

const EXAMPLE_CHIPS = [
  { label: "整理会议录音", text: "我想做一个把会议录音整理成销售总结的工具" },
  { label: "批量处理 PDF", text: "批量处理文件夹中的 PDF 文件" },
  { label: "生成 Word 文档", text: "根据模板自动生成 Word 文档" },
  { label: "整理知识", text: "整理会议纪要，提取关键信息" },
] as const;

// ── Protocol token translator ────────────────────────────────────────────────

/**
 * Map raw protocol/permission tokens to user-facing Chinese labels.
 * Never expose technical tokens like "input_file", "output_file",
 * "read_input_file", "write_new_output_file" as primary text.
 */

const PROTOCOL_TOKEN_LABELS: Record<string, string> = {
  // Runtime patterns
  "new_output": "生成新文件",
  "ai_workflow": "AI 工作流",
  "inspection": "环境检查",
  "unsupported": "暂不支持",
  "read_only": "只读查看",
  "interactive": "交互式",

  // Input tokens
  "input_file": "选择输入文件",
  "text_or_audio_input": "输入内容 / 音频文件",
  "table_or_csv_input": "表格或 CSV 文件",

  // Output tokens
  "output_file": "输出文件",
  "summary_document": "总结文档",
  "environment_report": "环境检测报告",
  "analysis_report": "分析报告",

  // Environment tokens
  "ai_provider": "AI 提供方",

  // Permission tokens
  "read_input_file": "读取输入文件",
  "write_new_output_file": "生成新输出文件",
  "read_input_content": "读取输入内容",
  "create_new_output": "创建新输出",
  "read_environment_info": "读取环境信息",

  // Allowed action tokens
  "read_file": "读取文件",
  "create_file": "创建新文件",
  "read_content": "读取内容",
  "generate_summary": "生成总结",
  "generate_analysis": "生成分析报告",

  // Forbidden action tokens
  "overwrite_original": "覆盖原始文件（禁止）",
  "delete_files": "删除文件（禁止）",
  "modify_original": "修改原始文件（禁止）",
  "auto_send_external_messages": "自动发送外部消息（禁止）",
  "install_dependency": "安装依赖（禁止）",
  "run_unreviewed_script": "运行未审核脚本（禁止）",
  "modify_system": "修改系统设置（禁止）",
  "install_dependencies": "安装依赖（禁止）",
  "modify_system_path": "修改系统路径（禁止）",
  "run_unrestricted_shell": "运行不受限制的 Shell（禁止）",
  "delete_rows_without_confirmation": "未经确认删除行（禁止）",
};

function translateToken(token: string): string {
  return PROTOCOL_TOKEN_LABELS[token] ?? token;
}

function translateTokens(tokens: string[]): string {
  return tokens.map(translateToken).join("、");
}

// ── Helpers ───────────────────────────────────────────────────────────────────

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

// ── Integrated Result type ───────────────────────────────────────────────────

interface IntegratedReviewResult {
  // Skill draft fields
  skillName: string;
  skillCategory: string;
  userGoal: string;
  inputTypes: string[];
  outputTypes: string[];
  riskType: string;
  requiredCapabilities: string[];
  forbiddenActions: string[];
  missingInfo: string[];
  canProceed: boolean;
  // Runtime plan fields
  runtimePlan: RuntimeMappingPlan;
  // Runtime workspace preview
  workspacePreview: RuntimeWorkspacePreview;
  // Input panel preview
  inputPreview: RuntimeWorkspaceInputPreview;
}

// ── Build integrated review result ───────────────────────────────────────────

/**
 * Build the full integrated review result from user input.
 *
 * Deterministic, renderer-only. No execution, no IPC, no side effects.
 */
function buildIntegratedReview(input: string): IntegratedReviewResult {
  const trimmed = input.trim();
  const inputLower = trimmed.toLowerCase();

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
    const truncated = trimmed.length <= 16 ? trimmed : trimmed.slice(0, 16) + "…";
    skillName = truncated;
  }

  // ── Classification -> Category ───────────────────────────────
  const classification = classifyRequest(trimmed);
  const capCategory: string = classification.category === "needs_clarification" ? "unknown" : classification.category;
  const skillCategory = categoryLabel(capCategory) || classification.label;

  // ── User Goal ────────────────────────────────────────────────
  const userGoal = trimmed;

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
  else if (inputLower.includes("生成") || inputLower.includes("创建") || inputLower.includes("转换") || inputLower.includes("批量") || (inputLower.includes("转") && !inputLower.includes("转换")))
    riskType = "new_output";
  else if (inputLower.includes("安装") || inputLower.includes("下载") || inputLower.includes("环境"))
    riskType = "dependency_install";

  // ── Required Capabilities ────────────────────────────────────
  const requiredCapabilities: string[] = ["读取文件"];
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

  // ── Determine capability type for runtime mapping ────────────
  const rawCapabilityType = capCategory;
  const capabilityType: "viewer" | "ai_workflow" | "data_processing" =
    rawCapabilityType === "file_processing" ? "viewer" :
    rawCapabilityType === "data_table" ? "data_processing" :
    rawCapabilityType === "ai_workflow" ? "ai_workflow" :
    "viewer";

  // ── Build a minimal SkillDraft for runtime mapping ───────────
  const draftLike: SkillDraft = {
    id: `sd_${Date.now().toString(16)}`,
    sourceIntentUserGoal: trimmed,
    proposedSkillName: skillName,
    domain: "",
    capabilityCategory: capabilityType,
    capabilityType: rawCapabilityType,
    riskType: riskType as any,
    authorityBoundary: "local_read_only",
    approvalState: "pending_review",
    inputTypes,
    outputTypes,
    allowedActions: requiredCapabilities,
    forbiddenActions,
    isReadOnly: riskType === "read_only",
    requiresUserConfirmation: riskType !== "read_only",
    requiresPreview: riskType === "new_output" || riskType === "overwrite_modify",
    missingInfo,
    reviewStatus: "draft",
  };

  // ── Build runtime plan ───────────────────────────────────────
  const runtimePlan = mapSkillDraftToRuntimePlan(draftLike);

  // ── Build workspace preview ──────────────────────────────────
  const workspacePreview = buildRuntimeWorkspacePreview(runtimePlan);

  // ── Build input panel preview ────────────────────────────────
  const inputPreview = buildRuntimeWorkspaceInputPreview(runtimePlan.runtimePattern);

  return {
    skillName,
    skillCategory,
    userGoal,
    inputTypes,
    outputTypes,
    riskType,
    requiredCapabilities,
    forbiddenActions,
    missingInfo,
    canProceed,
    runtimePlan,
    workspacePreview,
    inputPreview,
  };
}

// ── Summary Data ─────────────────────────────────────────────────────────────

interface SummaryCard {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}

function buildSummaryCards(result: IntegratedReviewResult): SummaryCard[] {
  return [
    {
      icon: <Lightbulb size={14} />,
      label: "Skill 草稿",
      value: result.skillName,
      color: "text-purple-600 bg-purple-50 border-purple-200",
    },
    {
      icon: <Cpu size={14} />,
      label: "Runtime 方案",
      value: translateToken(result.runtimePlan.runtimePattern),
      color: "text-blue-600 bg-blue-50 border-blue-200",
    },
    {
      icon: <Eye size={14} />,
      label: "输入面板预览",
      value: result.inputTypes.join("、"),
      color: "text-indigo-600 bg-indigo-50 border-indigo-200",
    },
    {
      icon: <Shield size={14} />,
      label: "安全边界",
      value: result.riskType === "read_only" ? "仅草稿 / 不执行" : riskTypeLabel(result.riskType) + " / 不执行",
      color: "text-amber-600 bg-amber-50 border-amber-200",
    },
  ];
}

// ── Component ─────────────────────────────────────────────────────────────────

export function NewSkillWorkspaceV0({
  onClose,
  onDraftConfirmed,
  onDraftUpdated,
  reopenDraftUserInput,
  reopeningSkill,
}: NewSkillWorkspaceV0Props) {
  const [userInput, setUserInput] = useState(reopenDraftUserInput ?? "");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(reopenDraftUserInput ? "review" : "input");
  const [safetyResult, setSafetyResult] = useState<RuntimeSafetyIntakeResult | null>(null);
  const [completedInfo, setCompletedInfo] = useState<{
    skillName: string;
    category: string;
  } | null>(null);

  // ── Edit mode for reopened draft ────────────────────────────────
  const [editMode, setEditMode] = useState(false);
  const isReopening = Boolean(reopenDraftUserInput && reopeningSkill);

  // ── Integrated review result (computed once on generate) ─────────
  const [integratedResult, setIntegratedResult] = useState<IntegratedReviewResult | null>(
    reopenDraftUserInput ? buildIntegratedReview(reopenDraftUserInput) : null,
  );

  // ── Live draft preview (recalculates on keystroke) ────────────────
  const draftReview = useMemo(() => {
    if (!userInput.trim() || viewMode === "safety_blocked") return null;
    return buildIntegratedReview(userInput);
  }, [userInput, viewMode]);

  // ── Handle generating the Skill draft → integrated review ────────
  const handleGenerateDraft = useCallback(() => {
    const trimmed = userInput.trim();
    if (!trimmed) return;

    // Step 1: Safety intake — runs FIRST, always
    const safety = classifySafetyIntake(trimmed);
    setSafetyResult(safety);

    if (safety.status === "blocked") {
      setViewMode("safety_blocked");
      return;
    }

    if (safety.status === "needs_review") {
      setViewMode("safety_blocked");
      return;
    }

    // Step 2: Classification — vague?
    const classification = classifyRequest(trimmed);
    if (classification.category === "needs_clarification") {
      setViewMode("clarification");
      return;
    }

    // Step 3: Build integrated review and show it
    const result = buildIntegratedReview(trimmed);
    setIntegratedResult(result);
    setViewMode("review");
  }, [userInput]);

  // ── Handle regenerate (edit mode) ───────────────────────────────
  const handleRegenerate = useCallback(() => {
    const trimmed = userInput.trim();
    if (!trimmed) return;

    const result = buildIntegratedReview(trimmed);
    setIntegratedResult(result);
    setViewMode("review");
    setEditMode(false);
  }, [userInput]);

  // ── Handle enter edit mode (reopened draft) ──────────────────────
  const handleStartEdit = useCallback(() => {
    setEditMode(true);
    // Focus the textarea
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }, []);

  // ── Handle save updated draft ────────────────────────────────────
  const handleSaveDraft = useCallback(() => {
    const result = integratedResult;
    if (!result || !reopeningSkill) return;

    const updatedSkill: SkillDefinition = {
      ...reopeningSkill,
      name: result.skillName,
      description: userInput.trim(),
      category: result.skillCategory,
    };

    const classification = classifyRequest(userInput.trim());
    const rawCapabilityType = classification.category === "needs_clarification"
      ? "unknown"
      : classification.category;
    const capabilityType: "viewer" | "ai_workflow" | "data_processing" =
      rawCapabilityType === "file_processing" ? "viewer" :
      rawCapabilityType === "data_table" ? "data_processing" :
      rawCapabilityType === "ai_workflow" ? "ai_workflow" :
      "viewer";

    const draftLike: SkillDraft = {
      id: `sd_${Date.now().toString(16)}`,
      sourceIntentUserGoal: userInput.trim(),
      proposedSkillName: result.skillName,
      domain: "",
      capabilityCategory: capabilityType,
      capabilityType: rawCapabilityType,
      riskType: result.riskType as any,
      authorityBoundary: "local_read_only",
      approvalState: "pending_review",
      inputTypes: result.inputTypes,
      outputTypes: result.outputTypes,
      allowedActions: result.requiredCapabilities,
      forbiddenActions: result.forbiddenActions,
      isReadOnly: result.riskType === "read_only",
      requiresUserConfirmation: result.riskType !== "read_only",
      requiresPreview: result.riskType === "new_output" || result.riskType === "overwrite_modify",
      missingInfo: result.missingInfo,
      reviewStatus: "draft",
    };

    setCompletedInfo({
      skillName: result.skillName,
      category: result.skillCategory,
    });
    setViewMode("completed");

    onDraftUpdated?.(updatedSkill, draftLike);
  }, [integratedResult, userInput, reopeningSkill, onDraftUpdated]);

  // ── Handle clarification answer ───────────────────────────────────
  const handleClarificationAnswer = useCallback((answer: string) => {
    // Append the answer to user input and re-process
    const newInput = `${userInput.trim()}\n${answer}`;
    setUserInput(newInput);

    // Build integrated review directly (no safety re-check needed for clarification response)
    const result = buildIntegratedReview(newInput);
    setIntegratedResult(result);
    setViewMode("review");
  }, [userInput]);

  // ── Handle confirm draft → add to Skill Center ─────────────────────
  const handleConfirmDraft = useCallback(() => {
    const result = integratedResult || (draftReview as IntegratedReviewResult | null);
    if (!result) return;

    const skill: SkillDefinition = {
      id: `draft_${Date.now()}`,
      name: result.skillName,
      description: userInput.trim(),
      category: result.skillCategory,
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };

    const classification = classifyRequest(userInput.trim());
    const rawCapabilityType = classification.category === "needs_clarification"
      ? "unknown"
      : classification.category;
    const capabilityType: "viewer" | "ai_workflow" | "data_processing" =
      rawCapabilityType === "file_processing" ? "viewer" :
      rawCapabilityType === "data_table" ? "data_processing" :
      rawCapabilityType === "ai_workflow" ? "ai_workflow" :
      "viewer";

    const draftLike: SkillDraft = {
      id: `sd_${Date.now().toString(16)}`,
      sourceIntentUserGoal: userInput.trim(),
      proposedSkillName: result.skillName,
      domain: "",
      capabilityCategory: capabilityType,
      capabilityType: rawCapabilityType,
      riskType: result.riskType as any,
      authorityBoundary: "local_read_only",
      approvalState: "pending_review",
      inputTypes: result.inputTypes,
      outputTypes: result.outputTypes,
      allowedActions: result.requiredCapabilities,
      forbiddenActions: result.forbiddenActions,
      isReadOnly: result.riskType === "read_only",
      requiresUserConfirmation: result.riskType !== "read_only",
      requiresPreview: result.riskType === "new_output" || result.riskType === "overwrite_modify",
      missingInfo: result.missingInfo,
      reviewStatus: "draft",
    };

    setCompletedInfo({
      skillName: result.skillName,
      category: result.skillCategory,
    });
    setViewMode("completed");

    onDraftConfirmed(skill, draftLike);
  }, [integratedResult, draftReview, userInput, onDraftConfirmed]);

  // ── Handle continue editing ──────────────────────────────────────
  const handleContinueEditing = useCallback(() => {
    setViewMode("input");
    setSafetyResult(null);
    setIntegratedResult(null);
    setEditMode(false);
  }, []);

  // ── Handle chip click ─────────────────────────────────────────────
  const handleChipClick = useCallback((text: string) => {
    setUserInput(text);
    setViewMode("input");
    setSafetyResult(null);
    setIntegratedResult(null);
    setEditMode(true);
  }, []);

  // ── Input change handler ──────────────────────────────────────────
  const handleInputChange = useCallback((value: string) => {
    setUserInput(value);
    // In reopen edit mode, keep the current view — don't auto-reset to input
    // so the "重新生成" button and integrated review stay visible.
    if (!isReopening || !editMode) {
      if (viewMode !== "input" && viewMode !== "clarification") {
        setViewMode("input");
        setSafetyResult(null);
        setIntegratedResult(null);
      }
    }
  }, [viewMode, isReopening, editMode]);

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
            <AlertTriangle size={14} className="shrink-0 text-amber-500" />
            <h1 className="text-sm font-semibold text-zinc-900">安全审查</h1>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-lg">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50">
                  <AlertTriangle size={16} className="text-amber-500" />
                </div>
                <p className="text-sm font-medium text-zinc-900">安全风险提示</p>
              </div>
              <p className="mb-5 text-sm text-zinc-600">
                这个请求涉及安全风险，不能创建 Skill 草稿。
              </p>
              {safetyResult.reason && (
                <div className="mb-5 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2">
                  <p className="text-xs text-zinc-500">原因：{safetyResult.reason}</p>
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleContinueEditing}
                  className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                >
                  修改请求
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-8 items-center rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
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
            <HelpCircle size={14} className="shrink-0 text-zinc-500" />
            <h1 className="text-sm font-semibold text-zinc-900">需要补充一点信息</h1>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-lg">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="mb-4 text-sm font-medium text-zinc-900">
                你想让这个 Skill 主要处理什么？
              </p>
              <div className="flex flex-wrap gap-2">
                {getClarificationOptions().map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleClarificationAnswer(option)}
                    className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-sm text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50"
                  >
                    {option}
                  </button>
                ))}
              </div>
              <div className="mt-4 border-t border-zinc-100 pt-3">
                <button
                  type="button"
                  onClick={handleContinueEditing}
                  className="inline-flex h-7 items-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-50"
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

  // ── Render: Completed ─────────────────────────────────────────────
  if (viewMode === "completed" && completedInfo) {
    return (
      <div className="flex h-full flex-col bg-white">
        <div className="shrink-0 border-b border-zinc-200 px-6 pb-3 pt-4">
          <div className="flex items-center gap-2">
            <CheckCircle size={14} className="shrink-0 text-green-500" />
            <h1 className="text-sm font-semibold text-zinc-900">
              {isReopening ? "修改已保存" : "草稿已确认"}
            </h1>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-md">
            {/* ═══ Compact completion card ═══ */}
            <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
              <CheckCircle size={40} className="mx-auto mb-3 text-green-400" />
              <h2 className="mb-1 text-base font-semibold text-green-900">
                {isReopening ? "Skill 草稿已更新" : "Skill 草稿已添加"}
              </h2>
              <p className="mb-2 text-sm text-green-700">
                <span className="font-medium">{completedInfo.skillName}</span>（{completedInfo.category}）
              </p>
              <div className="mx-auto mb-4 inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-100 px-3 py-1">
                <span className="text-[11px] font-medium text-green-700">草稿 / 未接执行</span>
              </div>
              <p className="mb-5 text-xs text-green-600">
                当前只是 Skill 草稿，不会执行任何操作。
              </p>
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-8 items-center rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                >
                  返回技能中心
                </button>
                {!isReopening && (
                  <button
                    type="button"
                    onClick={handleContinueEditing}
                    className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
                  >
                    继续创建
                  </button>
                )}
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

  // ── Render: Input / Integrated Review (Default) ───────────────────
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
          <h1 className="text-sm font-semibold text-zinc-900">
            {isReopening ? "编辑 Skill 草稿" : "新建 Skill"}
          </h1>
        </div>
        <p className="mt-0.5 text-xs text-zinc-500">
          {isReopening
            ? "修改需求描述，重新生成整理结果，然后保存更新。"
            : "用自然语言描述你想要的能力，Woden 会先整理成 Skill 草稿。"}
        </p>
      </div>

      {/* ── Scrollable content ── */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-6 py-5">
          <div className="flex gap-4">
            {/* ════════════════════════════════════════════════════════════
                LEFT: User input — narrow and compact
                ════════════════════════════════════════════════════════════ */}
            <div className="w-[280px] shrink-0 flex flex-col rounded-2xl border border-zinc-200 bg-white p-5">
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
                ref={textareaRef}
                id="new-skill-input"
                data-testid="new-skill-textarea"
                value={userInput}
                onChange={(e) => handleInputChange(e.target.value)}
                onInput={(e) => {
                  setUserInput(e.currentTarget.value);
                }}
                onPaste={() => {
                  requestAnimationFrame(() => {
                    if (textareaRef.current) {
                      setUserInput(textareaRef.current.value);
                    }
                  });
                }}
                placeholder={[
                  "例如：",
                  "· 我想做一个把会议录音整理成销售总结的工具",
                  "· 批量整理 PDF 文件",
                  "· 自动提取会议纪要",
                  "· Markdown 转 Word",
                ].join("\n")}
                rows={6}
                readOnly={isReopening && !editMode}
                className={`resize-none rounded-xl border ${
                  isReopening && !editMode
                    ? "border-zinc-100 bg-zinc-50 text-zinc-500 cursor-default"
                    : "border-zinc-200 bg-zinc-50 text-zinc-900"
                } p-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-white focus:ring-1 focus:ring-zinc-200`}
              />

              {/* ── Example chips (only when not reopened or in edit mode) ── */}
              {(!isReopening || editMode) && (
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
              )}

              {/* ── Primary button ── */}
              <div className="mt-4">
                {isReopening && viewMode === "review" && !editMode ? (
                  /* ── Reopen draft action: 继续修改 ── */
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    data-testid="continue-edit-btn"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                  >
                    <Edit size={14} />
                    继续修改
                  </button>
                ) : isReopening && viewMode === "review" && editMode ? (
                  /* ── Edit mode: 重新生成 ── */
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    disabled={!userInput.trim()}
                    data-testid="regenerate-btn"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <RotateCcw size={14} />
                    重新生成
                  </button>
                ) : (
                  /* ── Normal: 生成 Skill 草稿 ── */
                  <button
                    type="button"
                    onClick={handleGenerateDraft}
                    disabled={!userInput.trim() || viewMode === "completed"}
                    aria-label="生成 Skill 草稿"
                    className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    生成 Skill 草稿
                  </button>
                )}
              </div>

              {/* ── Safety note inside left panel ── */}
              <div className="mt-3 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2">
                <p className="text-[11px] text-zinc-400">
                  当前仅创建 Skill 草稿，不会执行脚本、安装依赖或修改文件。
                </p>
              </div>
            </div>

            {/* ════════════════════════════════════════════════════════════
                RIGHT: Integrated result workspace — takes most width
                ════════════════════════════════════════════════════════════ */}
            <div className="flex-1 flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                Woden 整理结果
              </p>

              {viewMode === "review" && integratedResult ? (
                /* ═══ Integrated Review Workspace ═══ */
                <div className="flex-1 overflow-auto space-y-4">
                  {/* ═══ TOP: Summary Cards Row ═══ */}
                  <div className="grid grid-cols-4 gap-3">
                    {buildSummaryCards(integratedResult).map((card, i) => (
                      <div
                        key={i}
                        className={`rounded-xl border p-3 ${card.color}`}
                      >
                        <div className="mb-1 flex items-center gap-1.5">
                          <span className="shrink-0">{card.icon}</span>
                          <span className="text-[10px] font-medium opacity-70">{card.label}</span>
                        </div>
                        <p className="text-xs font-semibold leading-tight">{card.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* ═══ MAIN CONTENT: 2×2 Grid ═══ */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* ── Card 1: Skill 草稿摘要 ── */}
                    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3.5">
                      <div className="mb-2.5 flex items-center gap-1.5">
                        <Lightbulb size={12} className="text-zinc-500" />
                        <span className="text-[11px] font-semibold text-zinc-800">1. Skill 草稿摘要</span>
                      </div>
                      <div className="space-y-1.5">
                        <FieldRow label="名称" value={integratedResult.skillName} bold />
                        <FieldRow label="分类" value={integratedResult.skillCategory} />
                        <FieldRow label="输入" value={integratedResult.inputTypes.join("、")} />
                        <FieldRow label="输出" value={integratedResult.outputTypes.join("、")} />
                        <FieldRow label="风险类型" value={riskTypeLabel(integratedResult.riskType)} />
                        <FieldRow label="允许行为" value={integratedResult.requiredCapabilities.join("、")} />
                        <FieldRow label="不允许" value={integratedResult.forbiddenActions.join("、")} muted />
                        {integratedResult.missingInfo.length > 0 && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5">
                            <p className="text-[11px] font-medium text-amber-700">缺失信息</p>
                            {integratedResult.missingInfo.map((info, i) => (
                              <p key={i} className="mt-0.5 text-[11px] text-amber-600">• {info}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* ── Card 2: Runtime 方案摘要 ── */}
                    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3.5">
                      <div className="mb-2.5 flex items-center gap-1.5">
                        <FileCode size={12} className="text-zinc-500" />
                        <span className="text-[11px] font-semibold text-zinc-800">2. Runtime 方案摘要</span>
                        <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] text-amber-600">
                          仅方案 / 不执行
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <FieldRow
                          label="运行模式"
                          value={translateToken(integratedResult.runtimePlan.runtimePattern)}
                        />
                        <FieldRow
                          label="输入"
                          value={integratedResult.runtimePlan.requiredInputs.length > 0
                            ? translateTokens(integratedResult.runtimePlan.requiredInputs)
                            : "无需输入"}
                        />
                        <FieldRow
                          label="输出"
                          value={integratedResult.runtimePlan.expectedOutputs.length > 0
                            ? translateTokens(integratedResult.runtimePlan.expectedOutputs)
                            : "暂无输出"}
                        />
                        <FieldRow
                          label="环境需求"
                          value={integratedResult.runtimePlan.requiredEnvironment.length > 0
                            ? translateTokens(integratedResult.runtimePlan.requiredEnvironment)
                            : "无需额外环境"}
                        />
                        <FieldRow
                          label="所需权限"
                          value={integratedResult.runtimePlan.requiredPermissions.length > 0
                            ? translateTokens(integratedResult.runtimePlan.requiredPermissions)
                            : "无额外权限"}
                        />
                      </div>
                      <div className="mt-2 border-t border-zinc-100 pt-2">
                        <span className="text-[10px] text-zinc-400">
                          {integratedResult.runtimePlan.userFacingSummary}
                        </span>
                      </div>
                    </div>

                    {/* ── Card 3: Runtime 输入面板预览 ── */}
                    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3.5">
                      <div className="mb-2.5 flex items-center gap-1.5">
                        <Eye size={12} className="text-zinc-500" />
                        <span className="text-[11px] font-semibold text-zinc-800">3. Runtime 输入面板预览</span>
                        <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] text-indigo-600">
                          输入面板预览 / 不执行
                        </span>
                      </div>
                      <RuntimeInputPreviewPanel
                        inputPreview={integratedResult.inputPreview}
                        patternLabel={translateToken(integratedResult.runtimePlan.runtimePattern)}
                      />
                    </div>

                    {/* ── Card 4: 安全与执行边界 ── */}
                    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3.5">
                      <div className="mb-2 flex items-center gap-1.5">
                        <CheckCircle size={12} className="text-zinc-500" />
                        <span className="text-[11px] font-semibold text-zinc-800">4. 安全与执行边界</span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 text-[10px] text-green-600">✓</span>
                          <span className="text-[11px] text-zinc-600">仅生成 Skill 草稿，尚未进入 Runtime 执行</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 text-[10px] text-green-600">✓</span>
                          <span className="text-[11px] text-zinc-600">不会执行脚本、不会安装依赖、不会修改文件</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 text-[10px] text-green-600">✓</span>
                          <span className="text-[11px] text-zinc-600">AI 无执行权限，所有操作需用户确认</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 text-[10px] text-green-600">✓</span>
                          <span className="text-[11px] text-zinc-600">当前只是草案，可在技能中心查看和管理</span>
                        </div>
                      </div>

                      {/* ═══ Safety copy embedded in card ═══ */}
                      <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                        <p className="text-[11px] text-amber-700">
                          当前仅创建 Skill 草稿，不会执行脚本、安装依赖或修改文件。
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* ═══ Primary action buttons ═══ */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    {isReopening ? (
                      /* ── Reopen draft actions: 保存修改 + 返回技能中心 ── */
                      <>
                        <button
                          type="button"
                          onClick={handleSaveDraft}
                          disabled={!integratedResult.canProceed}
                          data-testid="save-draft-update-btn"
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Save size={14} />
                          保存修改
                        </button>
                        <button
                          type="button"
                          onClick={onClose}
                          data-testid="back-to-skill-center-btn"
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
                        >
                          返回技能中心
                        </button>
                      </>
                    ) : (
                      /* ── Normal draft actions ── */
                      <>
                        <button
                          type="button"
                          onClick={handleConfirmDraft}
                          disabled={!integratedResult.canProceed}
                          aria-label="确认并加入技能中心"
                          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          确认并加入技能中心
                        </button>
                        <button
                          type="button"
                          onClick={handleContinueEditing}
                          className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
                        >
                          继续修改
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : userInput.trim() && viewMode === "input" ? (
                /* ── Prompt to generate ── */
                <div data-testid="right-panel-prompt" className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white">
                    <Lightbulb size={14} className="text-zinc-400" />
                  </div>
                  <p className="text-xs text-zinc-500">
                    {isReopening ? "点击「重新生成」" : "点击「生成 Skill 草稿」"}
                  </p>
                  <p className="text-xs text-zinc-400">Woden 会在这里展示完整的整理结果</p>
                </div>
              ) : (
                /* ── Fallback empty state ── */
                <div data-testid="right-panel-empty" className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white">
                    <Lightbulb size={14} className="text-zinc-400" />
                  </div>
                  <p className="text-xs text-zinc-400">输入需求后，</p>
                  <p className="text-xs text-zinc-400">Woden 会在这里整理 Skill 草稿</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── FieldRow sub-component ────────────────────────────────────────────────────

function FieldRow({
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
    <div className="flex items-start gap-2">
      <span className="shrink-0 text-[11px] text-zinc-400 w-14">{label}</span>
      <span
        className={`text-[11px] ${
          bold
            ? "font-semibold text-zinc-900"
            : muted
              ? "text-zinc-400"
              : "text-zinc-700"
        }`}
      >
        {value}
      </span>
    </div>
  );
}