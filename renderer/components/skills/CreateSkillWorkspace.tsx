/**
 * CreateSkillWorkspace — AI Capability Intake v0
 *
 * Two-pane workspace for describing a new Skill in natural language.
 * Left:  user intent textarea
 * Right: live SkillDraft preview card
 *
 * Philosophy
 * ──────────────────────────────────────────────────────────────────────────
 * AI   = zero execution authority
 * Renderer = zero execution authority
 * This component ONLY generates a local SkillDraft preview and
 * a mock SkillDefinition (added to in-memory state only).
 *
 * No Runtime execution, no IPC, no subprocess, no filesystem mutation.
 * Renderer-only. Pure UI intake.
 * ──────────────────────────────────────────────────────────────────────────
 */

import { useMemo, useState } from "react";
import { ArrowLeft, Lightbulb } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { PATTERN_CATEGORY_LABELS } from "./SkillPatternCategoryHub";

// ── Local preview-only draft type ────────────────────────────────────────────
// This is NOT a persisted entity, NOT an executable Runtime config,
// NOT a shared protocol type. It is a renderer-local ephemeral preview.

interface SkillDraftPreview {
  skillName: string;
  /** Chinese capability label (e.g. "文件处理"). */
  capabilityLabel: string;
  runtimePattern: SkillRuntimePattern;
  inputTypes: string[];
  outputTypes: string[];
  /** Human-readable risk label for display only. */
  riskLabel: string;
  /** Likely runtime dependencies — informational only, NOT installed. */
  likelyDeps: string[];
  requiresConfirmation: boolean;
}

// ── Lightweight mock inference helpers ───────────────────────────────────────
// Renderer-side, UI-intake-only heuristics.
// These do NOT create real Runtime configuration.
// They inform the PREVIEW only.

/**
 * Infer the most likely SkillRuntimePattern from the user's natural language input.
 * Follows the spec's example keyword mappings (file / AI / launcher / interactive).
 */
function inferRuntimePattern(text: string): SkillRuntimePattern {
  const t = text.toLowerCase();

  // File-operation signals → file_pipeline
  if (
    t.includes("文件夹") ||
    t.includes("pdf") ||
    t.includes("markdown") ||
    t.includes("批量") ||
    t.includes("重命名") ||
    t.includes("转换") ||
    t.includes("word") ||
    t.includes("格式") ||
    t.includes("export") ||
    t.includes("convert")
  )
    return "file_pipeline";

  // AI / knowledge signals → hybrid
  if (
    t.includes("ai") ||
    t.includes("总结") ||
    t.includes("分析") ||
    t.includes("知识库") ||
    t.includes("提取") ||
    t.includes("生成") ||
    t.includes("纪要") ||
    t.includes("会议")
  )
    return "hybrid";

  // Environment / script signals → launcher
  if (
    t.includes("环境") ||
    t.includes("python") ||
    t.includes("脚本") ||
    t.includes("启动") ||
    t.includes("script") ||
    t.includes("shell")
  )
    return "launcher";

  return "interactive";
}

/** Infer a human-readable skill name from the user's intent. */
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

/** Infer likely input types from the user's intent. */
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

/** Infer likely output types from the user's intent. */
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

/** Infer a display-only risk label from pattern and intent. */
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
  ) {
    return ["Python", "Pandoc"];
  }
  if (t.includes("pdf")) return ["Python"];
  if (t.includes("python") || t.includes("脚本")) return ["Python"];
  return [];
}

// ── Main preview builder ──────────────────────────────────────────────────────

/** Build a local ephemeral SkillDraftPreview from the user's natural language input. */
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

// ── Suggestion chips ──────────────────────────────────────────────────────────

const SUGGESTIONS = [
  { label: "文件处理", hint: "批量整理文件" },
  { label: "AI 工作流", hint: "AI 分析文档内容" },
  { label: "自动化整理", hint: "自动整理下载目录" },
  { label: "内容生成", hint: "生成内容总结" },
] as const;

// ── Props ─────────────────────────────────────────────────────────────────────

export interface CreateSkillWorkspaceProps {
  /** Called when user dismisses the workspace (← 返回 or 取消). */
  onClose: () => void;
  /**
   * Called when the user confirms the draft.
   * A mock SkillDefinition is passed — caller adds it to local state.
   * No Runtime execution, no persistence outside local state.
   */
  onDraftCreated: (skill: SkillDefinition) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CreateSkillWorkspace({ onClose, onDraftCreated }: CreateSkillWorkspaceProps) {
  const [userInput, setUserInput] = useState("");

  /** Live draft preview — recalculates on every keystroke. Pure, no side effects. */
  const preview = useMemo(() => buildDraftPreview(userInput), [userInput]);

  function handleSuggestionClick(hint: string) {
    setUserInput((prev) => (prev ? `${prev}\n${hint}` : hint));
  }

  function handleGenerate() {
    if (!preview) return;

    // Build a mock SkillDefinition from the draft preview.
    // kind: "ai-generated" marks it as a draft, not an official built-in skill.
    // category is the Chinese pattern label so the hub classifier places it correctly.
    const skillId = `draft_${preview.skillName.replace(/\s+/g, "_").toLowerCase()}`;
    const newSkill: SkillDefinition = {
      id: skillId,
      name: preview.skillName,
      description: userInput.trim(),
      category: preview.capabilityLabel,
      version: "0.1.0",
      kind: "ai-generated",
      icon: "sparkles",
    };
    onDraftCreated(newSkill);
  }

  return (
    <div className="flex h-full flex-col">
      {/* ── Header bar ── */}
      <div className="flex items-center gap-2.5 border-b border-zinc-200 bg-white px-6 py-3.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="返回技能中心"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
        >
          <ArrowLeft size={13} />
          技能中心
        </button>
        <div className="ml-1 flex items-center gap-2">
          <Lightbulb size={14} className="text-zinc-500" />
          <h1 className="text-sm font-semibold text-zinc-900">新建 Skill</h1>
        </div>
      </div>

      {/* ── Two-pane body ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ────────────────────────────────────────────────────────────────────
            Left pane — user intent input
            ──────────────────────────────────────────────────────────────────── */}
        <div className="flex w-1/2 flex-col border-r border-zinc-200 px-6 py-5">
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
            onChange={(e) => setUserInput(e.target.value)}
            placeholder={[
              "批量整理 PDF 文件",
              "自动提取会议纪要",
              "Markdown 转 Word",
              "根据文件夹生成总结",
              "自动整理下载目录",
            ].join("\n")}
            rows={8}
            className="flex-1 resize-none rounded-xl border border-zinc-200 bg-white p-3.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-200"
          />

          <p className="mt-2 text-xs text-zinc-400">
            用自然语言描述即可，Woden 会帮助你整理为 Skill 草稿
          </p>

          {/* ── Suggestion chips ── */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => handleSuggestionClick(s.hint)}
                className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-600 transition-colors hover:bg-zinc-50"
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* ── Action buttons ── */}
          <div className="mt-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!preview}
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

        {/* ────────────────────────────────────────────────────────────────────
            Right pane — SkillDraft preview
            Protocol boundary: preview only, no execution, no Runtime authority
            ──────────────────────────────────────────────────────────────────── */}
        <div className="flex w-1/2 flex-col px-6 py-5">
          <h2 className="mb-4 text-sm font-semibold text-zinc-900">Skill 草稿预览</h2>

          {!preview ? (
            <div className="flex flex-1 flex-col items-center justify-center">
              <p className="text-xs text-zinc-400">开始输入后，草稿预览将在此显示</p>
            </div>
          ) : (
            <div className="space-y-4 overflow-auto">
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

              {/* ── Runtime boundary message — always visible when preview exists ── */}
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
                <p className="text-[11px] font-medium text-zinc-500">当前状态</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  仅生成 Skill 草稿，尚未进入 Runtime 执行
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── DraftRow helper ───────────────────────────────────────────────────────────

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
