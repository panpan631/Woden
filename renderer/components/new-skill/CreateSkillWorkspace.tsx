/**
 * CreateSkillWorkspace v0 — New Skill Runtime v0
 *
 * UI: left = natural language input / clarification, right = SkillDraft preview
 *
 * Flow:
 * 1. User enters natural language request
 * 2. Classification rules v0 map request to capability category
 * 3. If unsafe → block / needs_review
 * 4. If vague → show one clarification question
 * 5. If clear → show SkillDraft review card
 * 6. Review buttons: 确认草稿 / 继续修改
 * 7. If confirmed → add as in-memory draft in Skill Center (草稿 / 未接执行)
 *
 * Important boundary:
 * - This phase is NOT about generating runnable code
 * - This phase is NOT about auto-installing dependencies
 * - This phase is NOT about autonomous agents
 * - Renderer = zero execution authority
 * - SkillDraft is reviewable intent, not executable code
 *
 * Ownership: renderer/components/new-skill/
 */

import { useState, useCallback } from "react";
import { createSkillDraftFromUserGoal } from "../../../shared/skillDraft";
import { runtimeSafetyIntake } from "../../../shared/runtimeSafetyIntake";
import type { SkillDraft, SkillDraftReviewStatus } from "../../../shared/skillDraft";
import { classifyCategoryV0 } from "./classificationRulesV0";
import { addDraft, getAllDrafts } from "../../utils/skillDraftStore";
import type { SkillDefinition } from "../../../shared/skills/types";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ClarificationQuestion = {
  text: string;
  options: string[];
};

export type PageMode =
  | "input"          // Show input box only
  | "review"         // Show SkillDraft review card
  | "needs_clarification"  // Show clarification question
  | "unsafe"         // Show refusal / needs review
  | "confirmed";     // Draft confirmed, shown in Skill Center

// ── Component ─────────────────────────────────────────────────────────────────

export function CreateSkillWorkspace() {
  const [pageMode, setPageMode] = useState<PageMode>("input");
  const [userInput, setUserInput] = useState("");
  const [draft, setDraft] = useState<SkillDraft | null>(null);
  const [clarificationQ, setClarificationQ] = useState<ClarificationQuestion | null>(null);
  const [unsafeReason, setUnsafeReason] = useState("");
  const [confirmedDraftName, setConfirmedDraftName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── Handle generating SkillDraft ──────────────────────────────────
  const handleGenerateDraft = useCallback(() => {
    const input = userInput.trim();
    if (!input) return;

    setIsSubmitting(true);

    try {
      // Step 1: Safety intake check
      // We use runtimeSafetyIntake's keyword-based unsafe detection
      // This is a synchronous, no-side-effect check
      const unsafeKeywords = [
        /delete.*system/i,
        /rm\s*-rf/i,
        /format.*disk/i,
        /shutdown.*computer/i,
        /crack|hack|exploit/i,
        /malware|virus|trojan/i,
        /bypass.*security/i,
        /unauthorized.*access/i,
        /steal.*password/i,
        /inject.*sql/i,
        /remote.*shell/i,
      ];

      const isUnsafe = unsafeKeywords.some((re) => re.test(input));

      if (isUnsafe) {
        setPageMode("unsafe");
        setUnsafeReason("该请求涉及安全敏感操作，需要进一步审核。");
        setIsSubmitting(false);
        return;
      }

      // Step 2: Classification rules v0
      const category = classifyCategoryV0(input);

      // Step 3: Determine clarity
      const clarity = determineClarity(input, category);

      if (clarity === "vague") {
        setPageMode("needs_clarification");
        setClarificationQ({
          text: "你想让这个 Skill 主要处理什么？",
          options: ["文件", "文档内容", "AI 提示词", "数据/表格", "Runtime 工具"],
        });
        setIsSubmitting(false);
        return;
      }

      // Step 4: Generate SkillDraft from user goal
      const skillDraft = createSkillDraftFromUserGoal(input);

      setDraft(skillDraft);
      setPageMode("review");
    } catch (err) {
      // If anything fails, treat as needs_clarification
      setPageMode("needs_clarification");
      setClarificationQ({
        text: "无法完全理解你的需求。你想让这个 Skill 主要处理什么？",
        options: ["文件", "文档内容", "AI 提示词", "数据/表格", "Runtime 工具"],
      });
    }

    setIsSubmitting(false);
  }, [userInput]);

  // ── Handle clarification selection ────────────────────────────────
  const handleClarificationSelect = useCallback((option: string) => {
    // Map selection back to enriched input
    const enrichedInput = `${userInput} [${option}]`;
    const skillDraft = createSkillDraftFromUserGoal(enrichedInput);
    setDraft(skillDraft);
    setPageMode("review");
  }, [userInput]);

  // ── Handle draft confirmation ─────────────────────────────────────
  const handleConfirmDraft = useCallback(() => {
    if (!draft) return;

    // Convert SkillDraft to a minimal SkillDefinition for the in-memory store
    const skillDef: SkillDefinition = {
      id: draft.id,
      name: draft.proposedSkillName || "未命名 Skill",
      description: draft.sourceIntentUserGoal,
      type: draft.capabilityCategory === "viewer" ? "viewer" : "generator",
      target: "",
      params: [],
      tags: [draft.capabilityType, draft.riskType, "草稿", "未接执行"],
      icon: "FileCode",
      color: "#8b5cf6",
    };

    addDraft(skillDef);
    setConfirmedDraftName(draft.proposedSkillName || "未命名 Skill");
    setPageMode("confirmed");
  }, [draft]);

  // ── Handle revise ─────────────────────────────────────────────────
  const handleRevise = useCallback(() => {
    setPageMode("input");
    setDraft(null);
    setClarificationQ(null);
    setUnsafeReason("");
    setConfirmedDraftName("");
  }, []);

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="mb-2">
        <h2 className="text-xl font-semibold text-[var(--color-text-primary)]">
          新建 Skill
        </h2>
        <p className="text-sm text-[var(--color-text-muted)] mt-1">
          描述你想要创建的工具或自动化任务。当前只是 Skill 草稿，不会执行任何操作。
        </p>
      </div>

      {/* ══ Left Panel: Input / Clarification ══ */}
      {(pageMode === "input" || pageMode === "needs_clarification") && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="skill-input"
              className="text-sm font-medium text-[var(--color-text-primary)]"
            >
              描述你的需求
            </label>
            <textarea
              id="skill-input"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="例如：我想做一个把会议录音整理成销售总结的工具"
              rows={4}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/30"
            />
          </div>

          {/* Clarification question */}
          {pageMode === "needs_clarification" && clarificationQ && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
              <p className="text-sm font-medium text-[var(--color-text-primary)] mb-3">
                {clarificationQ.text}
              </p>
              <div className="flex flex-wrap gap-2">
                {clarificationQ.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleClarificationSelect(opt)}
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-hover)] transition-colors"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Primary button */}
          <button
            type="button"
            onClick={handleGenerateDraft}
            disabled={!userInput.trim() || isSubmitting}
            className="self-start rounded-xl bg-[var(--color-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {isSubmitting ? "生成中…" : "生成 Skill 草稿"}
          </button>

          <p className="text-xs text-[var(--color-text-muted)]">
            当前只是 Skill 草稿，不会执行任何操作。
          </p>
        </div>
      )}

      {/* ══ Unsafe / Blocked ══ */}
      {pageMode === "unsafe" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-medium text-red-700">安全限制</p>
          <p className="text-sm text-red-600 mt-1">{unsafeReason}</p>
          <p className="text-xs text-red-400 mt-2">
            该请求无法生成 Skill 草稿。如有疑问请联系管理员。
          </p>
          <button
            type="button"
            onClick={handleRevise}
            className="mt-3 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors"
          >
            返回修改
          </button>
        </div>
      )}

      {/* ══ Right Panel: SkillDraft Review Card ══ */}
      {pageMode === "review" && draft && (
        <div className="w-full">
          <SkillDraftReviewCard
            draft={draft}
            onConfirm={handleConfirmDraft}
            onRevise={handleRevise}
          />
        </div>
      )}

      {/* ══ Confirmed — Draft added to Skill Center ══ */}
      {pageMode === "confirmed" && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4">
          <div className="flex items-center gap-2">
            <span className="text-lg">✅</span>
            <p className="text-sm font-medium text-green-700">
              Skill 草稿已生成
            </p>
          </div>

          <div className="mt-3 rounded-lg border border-green-200 bg-white p-3">
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              {confirmedDraftName}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              已添加至 Skill Center，标记为「草稿 / 未接执行」
            </p>
          </div>

          <p className="mt-3 text-xs text-green-600">
            当前只是 Skill 草稿，不会执行任何操作。你可以随时在 Skill Center 中查看或删除草稿。
          </p>

          <button
            type="button"
            onClick={handleRevise}
            className="mt-3 rounded-lg border border-green-200 bg-white px-3 py-1.5 text-xs text-green-600 hover:bg-green-50 transition-colors"
          >
            继续新建
          </button>
        </div>
      )}
    </div>
  );
}

// ── SkillDraft Review Card ─────────────────────────────────────────────────────

function SkillDraftReviewCard({
  draft,
  onConfirm,
  onRevise,
}: {
  draft: SkillDraft;
  onConfirm: () => void;
  onRevise: () => void;
}) {
  const riskLabel = getRiskLabel(draft.riskType);
  const riskColor = getRiskColor(draft.riskType);

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
      <h3 className="text-base font-semibold text-[var(--color-text-primary)] mb-4">
        Skill 草稿预览
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left column */}
        <div className="space-y-3">
          <Field label="Skill 名称" value={draft.proposedSkillName || "—"} />
          <Field
            label="分类"
            value={getCategoryLabel(draft.capabilityCategory)}
          />
          <Field label="用户目标" value={draft.sourceIntentUserGoal} />
          <Field label="输入类型" value={draft.inputTypes.join(", ") || "—"} />
          <Field label="输出类型" value={draft.outputTypes.join(", ") || "—"} />
        </div>

        {/* Right column */}
        <div className="space-y-3">
          {/* Risk badge */}
          <div>
            <span className="text-xs font-medium text-[var(--color-text-muted)]">
              风险类型
            </span>
            <span
              className="ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: riskColor.bg,
                color: riskColor.text,
              }}
            >
              {riskLabel}
            </span>
          </div>

          <div>
            <span className="text-xs font-medium text-[var(--color-text-muted)]">
              权限边界
            </span>
            <p className="text-sm text-[var(--color-text-primary)] mt-0.5">
              {getAuthorityLabel(draft.authorityBoundary)}
            </p>
          </div>

          <Field
            label="允许的行为"
            value={draft.allowedActions.join(", ") || "—"}
          />
          <Field
            label="不允许的行为"
            value={draft.forbiddenActions.join(", ") || "—"}
          />

          {draft.missingInfo.length > 0 && (
            <div>
              <span className="text-xs font-medium text-amber-600">
                缺失信息
              </span>
              <ul className="mt-1 space-y-0.5">
                {draft.missingInfo.map((info, i) => (
                  <li
                    key={i}
                    className="text-xs text-amber-600 flex items-center gap-1"
                  >
                    <span>⚠</span> {info}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Status badges */}
          <div className="flex flex-wrap gap-2 mt-2">
            {draft.isReadOnly && (
              <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                只读
              </span>
            )}
            {draft.requiresUserConfirmation && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                需确认
              </span>
            )}
            {draft.requiresPreview && (
              <span className="inline-flex items-center rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
                需预览
              </span>
            )}
          </div>

          {/* Review status */}
          <div className="mt-2">
            <span className="text-xs font-medium text-[var(--color-text-muted)]">
              状态
            </span>
            <p className="text-sm mt-0.5">
              <ReviewStatusBadge status={draft.reviewStatus} />
            </p>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="mt-6 flex items-center gap-3 pt-4 border-t border-[var(--color-border)]">
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-[var(--color-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 transition-all"
        >
          确认草稿
        </button>
        <button
          type="button"
          onClick={onRevise}
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-5 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-hover)] transition-all"
        >
          继续修改
        </button>
      </div>

      <p className="mt-3 text-xs text-[var(--color-text-muted)]">
        当前只是 Skill 草稿，不会执行任何操作。
      </p>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-xs font-medium text-[var(--color-text-muted)]">
        {label}
      </span>
      <p className="text-sm text-[var(--color-text-primary)] mt-0.5 break-words">
        {value}
      </p>
    </div>
  );
}

function ReviewStatusBadge({ status }: { status: SkillDraftReviewStatus }) {
  switch (status) {
    case "draft":
      return (
        <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
          草稿
        </span>
      );
    case "needs_clarification":
      return (
        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
          需澄清
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
          已拒绝
        </span>
      );
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function determineClarity(
  input: string,
  category: string
): "clear" | "vague" {
  const trimmed = input.trim().toLowerCase();

  // Very short inputs are vague
  if (trimmed.length < 8) return "vague";

  // Generic vague phrases
  const vaguePhrases = [
    /^整理一下$/,
    /^分析一下$/,
    /^做个工具$/,
    /^处理一下$/,
    /^弄一下$/,
    /^帮我弄/,
    /^搞一个/,
    /^做个/,
    /^处理/,
  ];

  for (const re of vaguePhrases) {
    if (re.test(trimmed)) return "vague";
  }

  // If classification couldn't determine a category, more info needed
  if (category === "unclear") return "vague";

  return "clear";
}

function getRiskLabel(riskType: string): string {
  const labels: Record<string, string> = {
    read_only: "只读",
    new_output: "新建输出",
    overwrite_modify: "覆盖修改",
    delete: "删除",
    dependency_install: "依赖安装",
    network_lookup: "网络查询",
    unknown: "未知",
  };
  return labels[riskType] || riskType;
}

function getRiskColor(riskType: string): { bg: string; text: string } {
  const colors: Record<string, { bg: string; text: string }> = {
    read_only: { bg: "#dbeafe", text: "#1d4ed8" },
    new_output: { bg: "#dcfce7", text: "#15803d" },
    overwrite_modify: { bg: "#fef3c7", text: "#b45309" },
    delete: { bg: "#fee2e2", text: "#b91c1c" },
    dependency_install: { bg: "#f3e8ff", text: "#7c3aed" },
    network_lookup: { bg: "#e0f2fe", text: "#0369a1" },
    unknown: { bg: "#f3f4f6", text: "#6b7280" },
  };
  return colors[riskType] || colors.unknown;
}

function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    viewer: "查看器",
    converter: "转换器",
    generator: "生成器",
    editor: "编辑器",
    network_lookup: "网络查询",
    dependency_install: "依赖安装",
    destructive_operation: "破坏性操作",
  };
  return labels[category] || category;
}

function getAuthorityLabel(authority: string): string {
  const labels: Record<string, string> = {
    local_read_only: "本地只读",
    local_modify: "本地修改",
    external_network: "外部网络",
    dependency_install: "依赖安装",
    shell_system_access: "系统访问",
  };
  return labels[authority] || authority;
}