/**
 * PromptWorkflowBuilderWorkspace — dedicated workspace for the prompt_workflow_builder Skill.
 *
 * Category: AI 工作流
 * Purpose: User inputs system prompt, user prompt / output style.
 *          Outputs structured prompt package, editable final combined prompt, reusable workflow block.
 *
 * Authority constraints:
 *   - renderer-side deterministic transformation only
 *   - no IPC required
 *   - no shell / no subprocess / no filesystem mutation
 *   - no autonomous multi-step execution
 *
 * UX constraints (Runtime Workspace UI Rules v0):
 *   - left = primary operation area (58% width)
 *   - right = status/result (42% width)
 *   - long fields (textarea) = full row in left pane
 *   - primary button = visually dominant (emerald, full width)
 *   - safety details = collapsed (n/a for this skill)
 *   - neutral workspace style (white/zinc palette)
 */

import { useCallback, useMemo, useState } from "react";
import { ArrowLeft, Copy, Check, Workflow, ClipboardList, Sparkles, ExternalLink } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import {
  buildEnhancedFinalPrompt,
  detectDimensions,
} from "./promptEnhancer";
import { setPendingPrompt } from "../../lib/pendingPrompt";

// ── Types ───────────────────────────────────────────────────────────────────

interface PromptPackage {
  structured: string;
  combined: string;
  reusable: string;
}

interface FormData {
  systemPrompt: string;
  userPrompt: string;
  outputStyle: string;
}

interface PromptWorkflowBuilderWorkspaceProps {
  skill: HubSkillDefinition;
  onBack: () => void;
}

// ── Example data: single before/after example ──────────────────────────────

const EXAMPLE = {
  title: "示例：家长选学校对比",
  originalInput: {
    systemPrompt: "角色与规则：\n帮我分析国际学校",
    userPrompt: "你要 AI 做的事：\n对比3所学校",
  },
  enhancedPrompt: `你是一个教育规划助手。

请从以下维度分析学校：
1. 学费与长期成本
2. IB / AP / A-Level 体系区别
3. 升学方向
4. 学习压力
5. 孩子性格适配度
6. 家庭长期投入

要求：
- 不要只说优点
- 必须分析潜在风险
- 输出结构化对比
- 最后给出适合不同家庭的建议

任务：
请对比以下3所国际学校，并给出详细分析。`,
};

// ── AI Workspace handoff dialog ────────────────────────────────────────────

function AiWorkspaceHandoffDialog({
  onClose,
  onNewConversation,
  onInsertCurrent,
}: {
  onClose: () => void;
  onNewConversation: () => void;
  onInsertCurrent: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-80 rounded-xl border border-zinc-200 bg-white p-5 shadow-xl">
        <h3 className="mb-3 text-sm font-semibold text-zinc-800">发送到 AI 工作台</h3>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onNewConversation}
            className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-left transition-colors hover:bg-zinc-50"
          >
            <span className="block text-xs font-medium text-zinc-700">新建 AI 对话</span>
            <span className="block text-[10px] text-zinc-400">创建新的 AI 会话，并引用当前提示词。</span>
          </button>

          <button
            type="button"
            onClick={onInsertCurrent}
            className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-left transition-colors hover:bg-zinc-50"
          >
            <span className="block text-xs font-medium text-zinc-700">插入当前对话</span>
            <span className="block text-[10px] text-zinc-400">将提示词插入到已打开的 AI 对话输入框。</span>
          </button>
        </div>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-1.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a prompt package with deterministic local enhancement.
 * The combined prompt is enriched with enhancement dimensions — no AI call.
 */
function buildPromptPackage(form: FormData): PromptPackage {
  const sp = form.systemPrompt.trim();
  const up = form.userPrompt.trim();
  const style = form.outputStyle.trim() || "一般";

  // Build enhanced combined prompt using deterministic local rules
  const enhancedCombined = buildEnhancedFinalPrompt(sp, up, style);

  return {
    structured: `## 结构化提示词包

### 系统提示词
${sp}

### 用户提示词 / 任务
${up}

### 输出风格
${style}

### 组合提示词
${enhancedCombined}`,

    combined: enhancedCombined,

    reusable: `## 开发者工作流模板

\`\`\`yaml
version: "1.0"
workflow:
  system_prompt: |
    ${sp.replace(/\n/g, "\n    ")}
  user_prompt: |
    ${up.replace(/\n/g, "\n    ")}
  output_style: "${style}"
  steps:
    - role: system
      content: "${sp.replace(/\n/g, "\\n")}"
    - role: user
      content: "${up.replace(/\n/g, "\\n")}"
\`\`\``,
  };
}

// ── Section Card (read-only) ───────────────────────────────────────────────

function ResultSection({
  title,
  content,
  defaultCollapsed = false,
  onCopy,
}: {
  title: string;
  content: string;
  defaultCollapsed?: boolean;
  onCopy?: () => void;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 2000);
    });
  }, [content, onCopy]);

  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-between border-b border-zinc-100 px-3 py-2 text-left"
      >
        <span className="text-[11px] font-semibold text-zinc-600">{title}</span>
        <span className="text-[10px] text-zinc-400">{collapsed ? "展开" : "收起"}</span>
      </button>

      {!collapsed && (
        <div className="relative">
          <pre className="overflow-x-auto whitespace-pre-wrap px-3 py-2.5 font-mono text-xs leading-relaxed text-zinc-700">
            {content}
          </pre>
          <button
            type="button"
            onClick={handleCopy}
            className="absolute right-2 top-2 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[10px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
          >
            {copied ? (
              <span className="flex items-center gap-1">
                <Check size={10} />
                已复制
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <Copy size={10} />
                复制
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Editable Final Prompt Section ──────────────────────────────────────────
// This section supports inline editing of the final combined prompt.

function FinalPromptSection({
  content,
  isEditing,
  onEdit,
  onSave,
  onCancel,
  onChange,
  onCopySuccess,
}: {
  content: string;
  isEditing: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onChange: (value: string) => void;
  onCopySuccess: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      onCopySuccess();
      setTimeout(() => setCopied(false), 2000);
    });
  }, [content, onCopySuccess]);

  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      {/* Title bar */}
      <div className="flex items-center justify-between border-b border-zinc-100 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-zinc-600">可直接发送给 AI</span>
          {!isEditing && (
            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[9px] font-medium text-zinc-400">
              可编辑
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-3">
        {/* Helper text */}
        {isEditing && (
          <p className="mb-2 text-[10px] text-zinc-400">
            你可以在这里补充优先级、限制条件或输出要求。
          </p>
        )}

        {/* Content area: textarea when editing, pre when not */}
        {isEditing ? (
          <textarea
            value={content}
            onChange={(e) => onChange(e.target.value)}
            rows={6}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs leading-relaxed text-zinc-700 placeholder-zinc-300 resize-none focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400 transition-colors"
          />
        ) : (
          <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-700">
            {content}
          </pre>
        )}

        {/* Button row */}
        <div className="mt-2 flex items-center gap-2">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={onSave}
                className="rounded-md bg-emerald-600 px-3 py-1 text-[10px] font-medium text-white hover:bg-emerald-700 transition-colors"
              >
                保存
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="rounded-md border border-zinc-200 bg-white px-3 py-1 text-[10px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
              >
                取消
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onEdit}
              className="rounded-md border border-zinc-200 bg-white px-3 py-1 text-[10px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
            >
              编辑
            </button>
          )}

          {/* Copy button */}
          <button
            type="button"
            data-testid="final-prompt-copy"
            onClick={handleCopy}
            className="ml-auto rounded-md border border-zinc-200 bg-white px-3 py-1 text-[10px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
          >
            {copied ? (
              <span className="flex items-center gap-1">
                <Check size={10} />
                已复制
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <Copy size={10} />
                复制
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Workspace ─────────────────────────────────────────────────────────

export function PromptWorkflowBuilderWorkspace({
  skill,
  onBack,
}: PromptWorkflowBuilderWorkspaceProps) {
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [outputStyle, setOutputStyle] = useState("structured");
  const [generated, setGenerated] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showCopyGuidance, setShowCopyGuidance] = useState(false);

  // AI Workspace handoff dialog
  const [showHandoffDialog, setShowHandoffDialog] = useState(false);

  // Editable final prompt state
  const [isEditingFinal, setIsEditingFinal] = useState(false);
  const [editedFinalPrompt, setEditedFinalPrompt] = useState("");
  const [savedFinalPrompt, setSavedFinalPrompt] = useState("");

  const formData: FormData = useMemo(
    () => ({ systemPrompt, userPrompt, outputStyle }),
    [systemPrompt, userPrompt, outputStyle],
  );

  const promptPackage = useMemo(() => buildPromptPackage(formData), [formData]);

  const canGenerate =
    systemPrompt.trim().length > 0 &&
    userPrompt.trim().length > 0 &&
    outputStyle.trim().length > 0;

  const handleGenerate = useCallback(() => {
    if (!canGenerate || isGenerating) return;
    setIsGenerating(true);
    // Brief UI feedback before showing generated result
    setTimeout(() => {
      setIsGenerating(false);
      setGenerated(true);
      // Initialize editable prompt state with generated combined prompt
      const combined = buildPromptPackage(formData).combined;
      setEditedFinalPrompt(combined);
      setSavedFinalPrompt(combined);
      setIsEditingFinal(false);
    }, 150);
  }, [canGenerate, isGenerating, formData]);

  const handleReset = useCallback(() => {
    setGenerated(false);
    setShowCopyGuidance(false);
    setIsEditingFinal(false);
    setShowHandoffDialog(false);
  }, []);

  // Handle copy success: show AI Workspace guidance once
  const handleCopySuccess = useCallback(() => {
    setShowCopyGuidance(true);
  }, []);

  // ── Editable final prompt handlers ───────────────────────────────────────

  const handleEditFinal = useCallback(() => {
    setEditedFinalPrompt(savedFinalPrompt);
    setIsEditingFinal(true);
  }, [savedFinalPrompt]);

  const handleSaveFinal = useCallback(() => {
    setSavedFinalPrompt(editedFinalPrompt);
    setIsEditingFinal(false);
  }, [editedFinalPrompt]);

  const handleCancelFinal = useCallback(() => {
    setEditedFinalPrompt(savedFinalPrompt);
    setIsEditingFinal(false);
  }, [savedFinalPrompt]);

  // ── AI Workspace handoff handlers ────────────────────────────────────────

  const handleOpenAiWorkspace = useCallback(() => {
    setShowHandoffDialog(true);
  }, []);

  const handleNewConversation = useCallback(() => {
    setShowHandoffDialog(false);
    // Store the final prompt before navigating
    const final = isEditingFinal ? editedFinalPrompt : savedFinalPrompt;
    setPendingPrompt(final, "new");
    // Navigate to AI Workspace — no auto-send
    window.workspace.aiWorkspace.open(-1, "无");
  }, [isEditingFinal, editedFinalPrompt, savedFinalPrompt]);

  const handleInsertCurrent = useCallback(() => {
    setShowHandoffDialog(false);
    // Store the final prompt before navigating
    const final = isEditingFinal ? editedFinalPrompt : savedFinalPrompt;
    setPendingPrompt(final, "current");
    // Navigate to AI Workspace — no auto-send
    window.workspace.aiWorkspace.open(-1, "无");
  }, [isEditingFinal, editedFinalPrompt, savedFinalPrompt]);

  const handleCloseHandoffDialog = useCallback(() => {
    setShowHandoffDialog(false);
  }, []);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Identity strip */}
      <div className="shrink-0 border-b border-zinc-100 px-4 py-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回技能中心"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            <ArrowLeft size={14} />
            返回
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
              <Workflow size={14} className="text-zinc-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900">{skill.name}</p>
              <p className="text-[11px] text-zinc-400">{skill.description}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Two-column workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Primary operation area (input fields) */}
        <div className="w-[58%] shrink-0 overflow-y-auto border-r border-zinc-100 p-5">
          <span className="mb-3 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            输入配置
          </span>

          <Card>
            <CardContent className="space-y-4 p-5">
              {/* System Prompt → 角色与规则 — long field, full row */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-semibold text-zinc-600">
                  角色与规则 <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={systemPrompt}
                  onChange={(e) => { setSystemPrompt(e.target.value); setGenerated(false); }}
                  placeholder="例如：你是一个严格的产品经理助手。输出要结构化、简洁、可执行。"
                  rows={5}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs leading-relaxed text-zinc-700 placeholder-zinc-300 resize-none focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400 transition-colors"
                />
              </div>

              {/* User Prompt → 你要 AI 做的事 — long field, full row */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-semibold text-zinc-600">
                  你要 AI 做的事 <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={userPrompt}
                  onChange={(e) => { setUserPrompt(e.target.value); setGenerated(false); }}
                  placeholder="例如：帮我生成一个 Markdown 转 Word Skill 的产品需求文档。"
                  rows={5}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs leading-relaxed text-zinc-700 placeholder-zinc-300 resize-none focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400 transition-colors"
                />
              </div>

              {/* Output Style → 输出方式 — select field */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-semibold text-zinc-600">
                  输出方式
                </label>
                <select
                  value={outputStyle}
                  onChange={(e) => { setOutputStyle(e.target.value); setGenerated(false); }}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400 transition-colors"
                >
                  <option value="structured">结构化详细</option>
                  <option value="concise">简洁要点</option>
                  <option value="friendly">对话友好</option>
                  <option value="technical">技术规范</option>
                </select>
              </div>

              {/* Primary button — visually dominant */}
              {!generated ? (
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!canGenerate || isGenerating}
                  className="flex w-full items-center justify-center rounded-lg bg-emerald-600 h-12 text-sm font-bold text-white shadow-md transition-all hover:bg-emerald-700 hover:shadow-lg active:bg-emerald-800 active:shadow-sm disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 disabled:shadow-none"
                >
                  {isGenerating ? (
                    <span className="flex items-center gap-2">
                      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      生成中...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <ClipboardList size={16} />
                      生成提示词包
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex w-full items-center justify-center rounded-lg border border-zinc-200 bg-white h-12 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-50 active:bg-zinc-100"
                >
                  重新编辑
                </button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Result area */}
        <div className="w-[42%] shrink-0 space-y-2 overflow-y-auto p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            生成结果
          </span>

          {!generated && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Sparkles size={11} className="text-zinc-400" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">填写示例</span>
              </div>

              {/* Single before/after example */}
              <div className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-zinc-500">{EXAMPLE.title}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSystemPrompt(EXAMPLE.originalInput.systemPrompt);
                      setUserPrompt(EXAMPLE.originalInput.userPrompt);
                      setGenerated(false);
                    }}
                    className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[9px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
                  >
                    套用示例
                  </button>
                </div>

                {/* Before section */}
                <div className="mb-2 border-b border-zinc-100 pb-2">
                  <span className="mb-1 block text-[9px] font-medium text-zinc-400">原始输入</span>
                  <div className="rounded bg-zinc-50 p-2 text-[10px] leading-relaxed text-zinc-500">
                    <p><span className="font-medium text-zinc-600">角色与规则：</span>帮我分析国际学校</p>
                    <p className="mt-1"><span className="font-medium text-zinc-600">你要 AI 做的事：</span>对比3所学校</p>
                  </div>
                </div>

                {/* After section — Woden enhanced prompt */}
                <div>
                  <span className="mb-1 block text-[9px] font-medium text-emerald-500">Woden 优化后</span>
                  <div className="rounded bg-emerald-50 p-2 text-[10px] leading-relaxed text-zinc-600">
                    {EXAMPLE.enhancedPrompt.split("\n").map((line, i) => (
                      <p key={i}>{line || "\u00A0"}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {generated && (
            <div className="space-y-2">
              {/* Summary line */}
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
                <span className="text-[11px] font-semibold text-zinc-500">
                  提示词包已生成 — 包含结构化、组合及可复用三种格式
                </span>
              </div>

              {/* AI Workspace copy guidance card — appears after user clicks 复制 */}
              {showCopyGuidance && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Check size={14} className="text-emerald-600" />
                    <span className="text-xs font-semibold text-emerald-800">提示词已复制</span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[10px] text-emerald-700 font-medium">建议下一步：</p>
                    <p className="text-[10px] text-emerald-600">前往「AI 工作台」开始对话。</p>
                  </div>

                  <ul className="space-y-0.5 text-[10px] text-emerald-600/80">
                    <li>· 保存聊天记录</li>
                    <li>· 保留上下文</li>
                    <li>· 保存本地会话</li>
                    <li>· 持续追踪任务过程</li>
                  </ul>

                  <button
                    type="button"
                    onClick={handleOpenAiWorkspace}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <ExternalLink size={12} />
                    打开 AI 工作台
                  </button>
                </div>
              )}

              {/* Structured prompt package (read-only) */}
              <ResultSection
                title="结构化提示词包"
                content={promptPackage.structured}
                onCopy={handleCopySuccess}
              />

              {/* Editable final combined prompt */}
              <FinalPromptSection
                content={isEditingFinal ? editedFinalPrompt : savedFinalPrompt}
                isEditing={isEditingFinal}
                onEdit={handleEditFinal}
                onSave={handleSaveFinal}
                onCancel={handleCancelFinal}
                onChange={setEditedFinalPrompt}
                onCopySuccess={handleCopySuccess}
              />

              {/* Reusable workflow block (read-only, collapsed by default) */}
              <ResultSection
                title="开发者工作流模板"
                content={promptPackage.reusable}
                defaultCollapsed
                onCopy={handleCopySuccess}
              />
            </div>
          )}
        </div>
      </div>

      {/* AI Workspace handoff choice dialog (modal overlay) */}
      {showHandoffDialog && (
        <AiWorkspaceHandoffDialog
          onClose={handleCloseHandoffDialog}
          onNewConversation={handleNewConversation}
          onInsertCurrent={handleInsertCurrent}
        />
      )}
    </div>
  );
}