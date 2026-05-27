/**
 * PromptWorkflowBuilderWorkspace — dedicated workspace for the prompt_workflow_builder Skill.
 *
 * Category: AI 工作流
 * Purpose: User inputs system prompt, user prompt / task, and output style.
 *          Outputs structured prompt package, final combined prompt, reusable workflow block.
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
import { ArrowLeft, Copy, Check, Workflow, ClipboardList, Sparkles } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import type { HubSkillDefinition } from "../../../shared/skills/types";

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

// ── Helpers ─────────────────────────────────────────────────────────────────

function buildPromptPackage(form: FormData): PromptPackage {
  const sp = form.systemPrompt.trim();
  const up = form.userPrompt.trim();
  const style = form.outputStyle.trim() || "一般";

  return {
    structured: `## 结构化提示词包

### 系统提示词
${sp}

### 用户提示词 / 任务
${up}

### 输出风格
${style}

### 组合提示词
[系统]
${sp}

[用户]
${up}

[输出风格]
${style}`,

    combined: `[系统]
${sp}

[用户]
${up}

[风格]
${style}`,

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

// ── Section Card ───────────────────────────────────────────────────────────

function ResultSection({
  title,
  content,
  defaultCollapsed = false,
}: {
  title: string;
  content: string;
  defaultCollapsed?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [content]);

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
    }, 150);
  }, [canGenerate, isGenerating]);

  const handleReset = useCallback(() => {
    setGenerated(false);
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

              {/* Example 1: 产品文档 */}
              <div className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-zinc-500">示例 1：产品文档</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSystemPrompt("你是一个专业产品经理。输出必须结构化、避免空话。");
                      setUserPrompt("帮我生成一个 AI 文件整理工具 PRD。");
                      setGenerated(false);
                    }}
                    className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[9px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
                  >
                    套用示例
                  </button>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] text-zinc-400">
                    <span className="font-medium text-zinc-500">角色与规则：</span>你是一个专业产品经理。输出必须结构化、避免空话。
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    <span className="font-medium text-zinc-500">任务：</span>帮我生成一个 AI 文件整理工具 PRD。
                  </p>
                </div>
              </div>

              {/* Example 2: 短视频脚本 */}
              <div className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-zinc-500">示例 2：短视频脚本</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSystemPrompt("你是短视频脚本助手。内容要口语化、有节奏感。");
                      setUserPrompt("帮我写一个 AI 工具推荐视频脚本。");
                      setGenerated(false);
                    }}
                    className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[9px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
                  >
                    套用示例
                  </button>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] text-zinc-400">
                    <span className="font-medium text-zinc-500">角色与规则：</span>你是短视频脚本助手。内容要口语化、有节奏感。
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    <span className="font-medium text-zinc-500">任务：</span>帮我写一个 AI 工具推荐视频脚本。
                  </p>
                </div>
              </div>

              {/* Example 3: 代码助手 */}
              <div className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-zinc-500">示例 3：代码助手</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSystemPrompt("你是一个严格的软件工程师。优先考虑稳定性和边界安全。");
                      setUserPrompt("帮我优化 Electron IPC 架构。");
                      setGenerated(false);
                    }}
                    className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[9px] font-medium text-zinc-500 hover:bg-zinc-50 transition-colors"
                  >
                    套用示例
                  </button>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] text-zinc-400">
                    <span className="font-medium text-zinc-500">角色与规则：</span>你是一个严格的软件工程师。优先考虑稳定性和边界安全。
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    <span className="font-medium text-zinc-500">任务：</span>帮我优化 Electron IPC 架构。
                  </p>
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

              {/* Structured prompt package */}
              <ResultSection
                title="结构化提示词包"
                content={promptPackage.structured}
              />

              {/* Final combined prompt */}
              <ResultSection
                title="最终组合提示词"
                content={promptPackage.combined}
              />

              {/* Reusable workflow block */}
              <ResultSection
                title="开发者工作流模板"
                content={promptPackage.reusable}
                defaultCollapsed
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}