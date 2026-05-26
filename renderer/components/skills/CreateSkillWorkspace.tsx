/**
 * CreateSkillWorkspace — AI Capability Creation UX v1
 *
 * Guided two-panel workspace for describing a new Skill in natural language.
 *
 * Flow
 * ────────────────────────────────────────────────────────────────────────────
 *  用户描述能力
 *  → Woden 整理成 Skill 草稿  (live local inference)
 *  → 用户确认创建              ("加入技能中心" adds to local state)
 *
 * Authority boundary
 * ────────────────────────────────────────────────────────────────────────────
 * AI   = zero execution authority
 * Renderer = zero execution authority
 * This component ONLY generates a local SkillDraft preview and a mock
 * SkillDefinition (added to in-memory state only).
 *
 * No Runtime execution, no IPC, no subprocess, no filesystem mutation.
 * Renderer-only. Pure UI intake.
 */

import { useMemo, useState } from "react";
import { ArrowLeft, Lightbulb } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { PATTERN_CATEGORY_LABELS } from "./SkillPatternCategoryHub";

// ── Local preview-only draft type ────────────────────────────────────────────
// Renderer-local ephemeral type. NOT persisted, NOT executed.

interface SkillDraftPreview {
  skillName: string;
  /** Chinese capability label (e.g. "文件处理"). */
  capabilityLabel: string;
  runtimePattern: SkillRuntimePattern;
  inputTypes: string[];
  outputTypes: string[];
  /** Human-readable risk label — display only. */
  riskLabel: string;
  /** Informational dep hints — NEVER installed automatically. */
  likelyDeps: string[];
  requiresConfirmation: boolean;
}

// ── Lightweight mock inference ────────────────────────────────────────────────
// Renderer-side, UI-intake heuristics only.
// Do NOT create real Runtime configuration.
// Inform the preview display only.

/**
 * Infer SkillRuntimePattern from keyword signals in the user's natural language.
 *
 * Priority order (first match wins):
 *   1. File-pipeline:  PDF / 文件 / 文件夹 / Markdown / Word / 批量
 *   2. Hybrid (AI+知识): 总结 / 知识库 / 分析 / 提取 / 纪要 / 会议
 *   3. Launcher:       Python / 脚本 / 环境 / 启动
 *   4. Interactive:    default (对话 / 文案 / 生成 / 思考 all fall here)
 */
function inferRuntimePattern(text: string): SkillRuntimePattern {
  const t = text.toLowerCase();

  // File-operation signals → file_pipeline
  if (
    t.includes("pdf") ||
    t.includes("文件") ||
    t.includes("文件夹") ||
    t.includes("markdown") ||
    t.includes("word") ||
    t.includes("批量") ||
    t.includes("重命名") ||
    t.includes("格式") ||
    t.includes("export") ||
    t.includes("convert")
  )
    return "file_pipeline";

  // AI / knowledge signals → hybrid
  if (
    t.includes("总结") ||
    t.includes("知识库") ||
    t.includes("分析") ||
    t.includes("提取") ||
    t.includes("纪要") ||
    t.includes("会议")
  )
    return "hybrid";

  // Environment / script signals → launcher
  if (
    t.includes("python") ||
    t.includes("脚本") ||
    t.includes("环境") ||
    t.includes("启动") ||
    t.includes("script") ||
    t.includes("shell")
  )
    return "launcher";

  // Pure AI / dialogue / generation → interactive (default)
  return "interactive";
}

/** Infer a proposed human-readable skill name from the user's intent. */
function inferSkillName(text: string): string {
  const t = text.trim().toLowerCase();
  if (!t) return "新 Skill 草稿";
  if ((t.includes("markdown") || t.includes(".md")) && (t.includes("word") || t.includes("转")))
    return "Markdown 转 Word";
  if (t.includes("pdf") && (t.includes("批量") || t.includes("重命名")))
    return "PDF 批量重命名";
  if (t.includes("会议") || t.includes("纪要")) return "会议纪要提取";
  if (t.includes("pdf")) return "PDF 处理工具";
  if (t.includes("文件夹") || t.includes("下载")) return "文件夹整理工具";
  if (t.includes("总结") || t.includes("summary")) return "内容总结工具";
  if (t.includes("分析")) return "数据分析工具";
  if (t.includes("提取")) return "内容提取工具";
  const trimmed = text.trim();
  return trimmed.length <= 12 ? trimmed : `${trimmed.slice(0, 12)}…`;
}

/** Infer likely input types. */
function inferInputTypes(text: string): string[] {
  const t = text.toLowerCase();
  const types: string[] = [];
  if (t.includes("pdf")) types.push("PDF 文件");
  if (t.includes("markdown") || t.includes(".md")) types.push("Markdown 文件");
  if (t.includes("word") || t.includes("docx")) types.push("Word 文档");
  if (t.includes("文件夹") || t.includes("目录")) types.push("文件夹");
  if (t.includes("csv") || t.includes("excel")) types.push("表格文件");
  if (types.length === 0) types.push("文本输入");
  return types;
}

/** Infer likely output types. */
function inferOutputTypes(text: string, pattern: SkillRuntimePattern): string[] {
  const t = text.toLowerCase();
  const types: string[] = [];
  if (t.includes("word") || (t.includes("markdown") && t.includes("转")))
    types.push("Word 文档");
  if (t.includes("pdf") && (t.includes("重命名") || t.includes("批量")))
    types.push("重命名后的 PDF");
  if (t.includes("总结") || t.includes("纪要")) types.push("文字摘要");
  if (t.includes("分析")) types.push("分析报告");
  if (types.length === 0) {
    switch (pattern) {
      case "file_pipeline":
        types.push("处理后文件");
        break;
      case "hybrid":
        types.push("AI 生成内容");
        break;
      case "launcher":
        types.push("执行结果");
        break;
      default:
        types.push("处理结果");
    }
  }
  return types;
}

/** Infer display-only risk label. */
function inferRiskLabel(pattern: SkillRuntimePattern, text: string): string {
  const t = text.toLowerCase();
  if (t.includes("删除") || t.includes("清除")) return "overwrite_modify";
  switch (pattern) {
    case "interactive":
      return "read_only";
    case "file_pipeline":
      return "new_output";
    case "hybrid":
      return "new_output";
    case "launcher":
      return "requires_confirmation";
  }
}

/** Infer likely runtime dependencies — informational display only, never installed. */
function inferLikelyDeps(text: string): string[] {
  const t = text.toLowerCase();
  if (
    (t.includes("markdown") || t.includes(".md")) &&
    (t.includes("word") || t.includes("转"))
  )
    return ["Python", "Pandoc"];
  if (t.includes("pdf")) return ["Python"];
  if (t.includes("python") || t.includes("脚本")) return ["Python"];
  return [];
}

// ── Main preview builder ──────────────────────────────────────────────────────

function buildDraftPreview(text: string): SkillDraftPreview | null {
  if (!text.trim()) return null;
  const pattern = inferRuntimePattern(text);
  return {
    skillName: inferSkillName(text),
    capabilityLabel: PATTERN_CATEGORY_LABELS[pattern],
    runtimePattern: pattern,
    inputTypes: inferInputTypes(text),
    outputTypes: inferOutputTypes(text, pattern),
    riskLabel: inferRiskLabel(pattern, text),
    likelyDeps: inferLikelyDeps(text),
    requiresConfirmation: pattern !== "interactive",
  };
}

// ── Example chips ─────────────────────────────────────────────────────────────

const EXAMPLE_CHIPS = [
  { label: "批量处理文件", text: "批量处理文件夹中的文件" },
  { label: "生成文档", text: "根据模板自动生成 Word 文档" },
  { label: "整理知识", text: "整理会议纪要，提取关键信息" },
  { label: "自动化工作流", text: "自动整理下载目录并归类" },
] as const;

// ── Props ─────────────────────────────────────────────────────────────────────

export interface CreateSkillWorkspaceProps {
  /** Called when user dismisses without creating (← 返回 or 取消). */
  onClose: () => void;
  /**
   * Called when the user confirms via "加入技能中心".
   * Caller adds the mock SkillDefinition to local state only.
   * No Runtime execution, no persistence outside in-memory state.
   */
  onDraftCreated: (skill: SkillDefinition) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CreateSkillWorkspace({ onClose, onDraftCreated }: CreateSkillWorkspaceProps) {
  const [userInput, setUserInput] = useState("");
  /**
   * Two-step creation flow:
   *   false → "描述" mode: live preview, "生成 Skill 草稿" button
   *   true  → "草稿已生成" mode: confirmation banner + "加入技能中心" button
   */
  const [generated, setGenerated] = useState(false);

  /** Live draft — recalculates on every keystroke. Pure, zero side-effects. */
  const preview = useMemo(() => buildDraftPreview(userInput), [userInput]);

  function handleInputChange(value: string) {
    setUserInput(value);
    // Reset generated state when user edits after generation
    if (generated) setGenerated(false);
  }

  function handleChipClick(text: string) {
    setUserInput((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
    if (generated) setGenerated(false);
  }

  /** Step 1: freeze the preview, show confirmation banner. */
  function handleGenerate() {
    if (!preview) return;
    setGenerated(true);
  }

  /** Step 2: create mock SkillDefinition and call the parent handler. */
  function handleAddToSkillCenter() {
    if (!preview) return;
    const skillId = `draft_${preview.skillName.replace(/\s+/g, "_").toLowerCase()}`;
    const newSkill: SkillDefinition = {
      id: skillId,
      name: preview.skillName,
      description: userInput.trim(),
      // category = Chinese pattern label → hub classifier places it correctly
      category: preview.capabilityLabel,
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };
    onDraftCreated(newSkill);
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
              {/* Section label */}
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                描述你想创建的 Skill
              </p>

              {/* Intent question */}
              <label
                htmlFor="skill-intent-input"
                className="mb-2 text-sm font-semibold text-zinc-900"
              >
                你想让 Woden 帮你做什么？
              </label>

              <textarea
                id="skill-intent-input"
                aria-label="描述你的 Skill 需求"
                value={userInput}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={[
                  "例如：",
                  "· 批量整理 PDF 文件",
                  "· 自动提取会议纪要",
                  "· Markdown 转 Word",
                  "· 根据文件夹生成总结",
                  "· 自动整理下载目录",
                ].join("\n")}
                rows={7}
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

              {/* ── Action buttons ── */}
              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!preview || generated}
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

            {/* ────────────────────────────────────────────────────────────────
                Right card — Woden draft preview
                Protocol boundary: preview only, no execution, no Runtime authority
                ──────────────────────────────────────────────────────────────── */}
            <div className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                Woden 整理结果
              </p>

              {!preview ? (
                /* ── Empty state ── */
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white">
                    <Lightbulb size={14} className="text-zinc-400" />
                  </div>
                  <p className="text-xs text-zinc-400">输入需求后，</p>
                  <p className="text-xs text-zinc-400">Woden 会在这里整理 Skill 草稿</p>
                </div>
              ) : (
                <div className="space-y-1 overflow-auto">
                  {/* ── Generated confirmation banner ── */}
                  {generated && (
                    <div className="mb-4 flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
                      <div>
                        <p className="text-xs font-semibold text-zinc-800">草稿已生成</p>
                        <p className="text-[11px] text-zinc-500">可确认加入技能中心</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddToSkillCenter}
                        aria-label="加入技能中心"
                        className="inline-flex h-7 shrink-0 items-center rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                      >
                        加入技能中心
                      </button>
                    </div>
                  )}

                  {/* ── Draft preview fields ── */}
                  <div className="space-y-3.5">
                    <DraftRow label="Skill 名称" value={preview.skillName} bold />
                    <DraftRow label="能力分类" value={preview.capabilityLabel} />
                    <DraftRow label="Runtime Pattern" value={preview.runtimePattern} mono />
                    <DraftRow label="输入类型" value={preview.inputTypes.join("、")} />
                    <DraftRow label="输出类型" value={preview.outputTypes.join("、")} />
                    <DraftRow label="风险等级" value={preview.riskLabel} />

                    {preview.likelyDeps.length > 0 && (
                      <DraftRow label="可能依赖" value={preview.likelyDeps.join("、")} />
                    )}

                    <DraftRow label="需要确认" value={preview.requiresConfirmation ? "是" : "否"} />

                    {/* Protocol boundary — always shown while preview is active */}
                    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
                      <p className="text-[11px] font-medium text-zinc-500">当前状态</p>
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        仅生成 Skill 草稿，尚未进入 Runtime 执行
                      </p>
                    </div>
                  </div>
                </div>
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

// ── DraftRow sub-component ────────────────────────────────────────────────────

function DraftRow({
  label,
  value,
  bold,
  mono,
}: {
  label: string;
  value: string;
  bold?: boolean;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-zinc-400">{label}</p>
      <p
        className={`mt-0.5 text-sm ${
          bold
            ? "font-semibold text-zinc-900"
            : mono
              ? "font-mono text-zinc-700"
              : "text-zinc-700"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
