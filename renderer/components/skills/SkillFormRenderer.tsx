import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
  Lightbulb,
  Target,
  Users,
  Search,
  BarChart3,
  PenTool,
  ClipboardList,
  ChevronRight,
  CheckCircle,
  Copy,
  Check,
  Download,
  ArrowLeft,
  Settings,
  Sparkles,
  ChevronLeft,
  FileText,
  ListOrdered,
} from "lucide-react";
import type { SkillDefinition, FormStep } from "../../../shared/skills/types";
import { pmThinkingSkill } from "../../../shared/skills/builtins/pmThinking";
import { exportSkillAsPdf, exportSkillAsWord, exportSkillAsTxt, exportSkillAsMarkdown, exportSkillAsJson } from "../../utils/skillExport";

// ── Types ────────────────────────────────────────────────────────────────────

interface SkillFormRendererProps {
  skill: SkillDefinition;
  modeId: string;
  formData: Record<string, string>;
  onFormChange: (data: Record<string, string>) => void;
  projectId?: string;
  onSaveAiAnalysis?: (analysis: string) => void;
  readOnly?: boolean;
}

type FrameworkMode = "build" | "analyze";

interface BuiltinModeConfig {
  id: string;
  label: string;
  formSteps: FormStep[];
}

interface BuiltinSkillConfig {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  modes: BuiltinModeConfig[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const BUILTIN_CONFIGS: Record<string, BuiltinSkillConfig> = {
  pm_thinking: pmThinkingSkill as unknown as BuiltinSkillConfig,
};

const iconMap: Record<string, React.ReactNode> = {
  lightbulb: <Lightbulb size={16} />,
  target: <Target size={16} />,
  users: <Users size={16} />,
  search: <Search size={16} />,
  chart: <BarChart3 size={16} />,
  pen: <PenTool size={16} />,
  list: <ClipboardList size={16} />,
};

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Build a prompt from filled form data for a given step. */
function buildStepPrompt(step: FormStep, data: Record<string, string>): string {
  const lines: string[] = [`# ${step.label}\n`];
  for (const field of step.fields) {
    const value = data[field.id] || "";
    if (value.trim()) {
      lines.push(`## ${field.label}\n${value}\n`);
    }
  }
  return lines.join("\n");
}

/** Build a comprehensive prompt from all filled form data. */
function buildFullAnalysisPrompt(
  mode: FrameworkMode,
  steps: FormStep[],
  data: Record<string, string>,
  skillName: string,
): string {
  const modeLabel = mode === "build" ? "构建模式（从0到1）" : "分析模式（现有产品分析）";
  const lines: string[] = [
    `# ${skillName} - 完整分析报告\n`,
    `模式：${modeLabel}\n`,
    "---\n",
  ];
  for (const step of steps) {
    const hasData = step.fields.some((f) => (data[f.id] || "").trim());
    if (!hasData) continue;
    lines.push(`## ${step.label}\n`);
    for (const field of step.fields) {
      const value = data[field.id] || "";
      if (value.trim()) {
        lines.push(`### ${field.label}\n${value}\n`);
      }
    }
    lines.push("---\n");
  }
  return lines.join("\n");
}

// ── Main Component ───────────────────────────────────────────────────────────

export function SkillFormRenderer({
  skill,
  modeId: initialModeId,
  formData,
  onFormChange,
  projectId,
  onSaveAiAnalysis,
  readOnly = false,
}: SkillFormRendererProps) {
  const config = BUILTIN_CONFIGS[skill.id];
  const [mode, setMode] = useState<FrameworkMode>(initialModeId === "analyze" ? "analyze" : "build");
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [aiAnalysis, setAiAnalysis] = useState<Record<string, string>>({});
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [fullAnalysis, setFullAnalysis] = useState<string | null>(null);
  const [generatingFull, setGeneratingFull] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);

  // Get steps for current mode
  const steps = useMemo(() => {
    if (!config?.modes) return [];
    const modeConfig = config.modes.find((m) => m.id === mode);
    return modeConfig?.formSteps || [];
  }, [config, mode]);

  // Derived state
  const totalSteps = steps.length;
  const completedCount = completedSteps.size;
  const progressPercent = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
  const allDone = completedCount >= totalSteps && totalSteps > 0;

  // Check API key on mount
  useEffect(() => {
    (async () => {
      try {
        const aiSettings = await window.workspace.ai.getSettings();
        if (!aiSettings?.apiKey) {
          setApiKeyMissing(true);
        }
      } catch {
        setApiKeyMissing(true);
      }
    })();
  }, []);

  // ── Mode switching with data preservation ─────────────────────────────

  const handleModeSwitch = useCallback(
    (newMode: FrameworkMode) => {
      if (newMode === mode) return;
      setMode(newMode);
      setCurrentStep(0);
      setCompletedSteps(new Set());
      setAiAnalysis({});
      setFullAnalysis(null);
      setShowResults(false);
    },
    [mode],
  );

  // ── Field change ──────────────────────────────────────────────────────

  const handleFieldChange = useCallback(
    (fieldId: string, value: string) => {
      onFormChange({ ...formData, [fieldId]: value });
    },
    [formData, onFormChange],
  );

  // ── Step completion ──────────────────────────────────────────────────

  const handleStepComplete = useCallback(() => {
    const newCompleted = new Set(completedSteps);
    newCompleted.add(currentStep);
    setCompletedSteps(newCompleted);
    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
    }
  }, [completedSteps, currentStep, totalSteps]);

  // ── AI Analysis per step ──────────────────────────────────────────────

  const handleAiAnalyzeStep = useCallback(
    async (stepIndex: number) => {
      const step = steps[stepIndex];
      if (!step) return;

      // Check API key
      if (apiKeyMissing) {
        window.location.hash = "#/settings";
        return;
      }

      setLoadingStep(step.id);
      try {
        const prompt = buildStepPrompt(step, formData);
        const response = await window.workspace.ai.ask(
          prompt,
          "你是一位资深产品专家，请基于以上信息给出专业、结构化的分析和建议。用中文回复，保持简洁但深入。",
        );
        setAiAnalysis((prev) => ({ ...prev, [step.id]: response }));
      } catch (err) {
        console.error("AI analysis failed:", err);
        setAiAnalysis((prev) => ({
          ...prev,
          [step.id]: `AI分析失败：${err instanceof Error ? err.message : "未知错误"}`,
        }));
      } finally {
        setLoadingStep(null);
      }
    },
    [steps, formData, apiKeyMissing],
  );

  // ── Full analysis ─────────────────────────────────────────────────────

  const handleGenerateFullAnalysis = useCallback(async () => {
    if (apiKeyMissing) {
      window.location.hash = "#/settings";
      return;
    }

    setGeneratingFull(true);
    try {
      const prompt = buildFullAnalysisPrompt(mode, steps, formData, skill.name);
      const response = await window.workspace.ai.ask(
        prompt,
        "你是一位资深产品专家，请基于以上完整信息生成一份结构化的综合分析报告。包含：核心洞察、关键发现、建议行动项。用中文回复，使用Markdown格式。",
      );
      setFullAnalysis(response);

      // Save to backend if projectId and callback provided
      if (projectId && onSaveAiAnalysis) {
        onSaveAiAnalysis(response);
      }
    } catch (err) {
      console.error("Full analysis generation failed:", err);
      setFullAnalysis(`生成失败：${err instanceof Error ? err.message : "未知错误"}`);
    } finally {
      setGeneratingFull(false);
    }
  }, [mode, steps, formData, skill.name, apiKeyMissing, projectId, onSaveAiAnalysis]);

  // ── Export ────────────────────────────────────────────────────────────

  const handleExport = useCallback(
    async (format: "pdf" | "word" | "txt" | "md" | "json") => {
      const content = buildFullAnalysisPrompt(mode, steps, formData, skill.name);
      const combinedAnalysis = fullAnalysis
        ? Object.values(aiAnalysis).filter(Boolean).join("\n\n---\n\n") +
          "\n\n# 整体分析报告\n\n" +
          fullAnalysis
        : Object.values(aiAnalysis).filter(Boolean).join("\n\n---\n\n");

      switch (format) {
        case "txt":
          exportSkillAsTxt(skill.name, mode === "build" ? "构建模式" : "分析模式", steps, formData, combinedAnalysis);
          break;
        case "md":
          exportSkillAsMarkdown(skill.name, mode === "build" ? "构建模式" : "分析模式", steps, formData, combinedAnalysis);
          break;
        case "json":
          exportSkillAsJson(skill.name, mode === "build" ? "构建模式" : "分析模式", steps, formData, combinedAnalysis);
          break;
        case "pdf":
          exportSkillAsPdf(skill.name, mode === "build" ? "构建模式" : "分析模式", steps, formData, combinedAnalysis);
          break;
        case "word":
          exportSkillAsWord(skill.name, mode === "build" ? "构建模式" : "分析模式", steps, formData, combinedAnalysis);
          break;
      }
    },
    [mode, steps, formData, skill.name, fullAnalysis, aiAnalysis],
  );

  // ── Copy to clipboard ─────────────────────────────────────────────────

  const handleCopy = useCallback((text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  }, []);

  // ── Navigate to results ──────────────────────────────────────────────

  const handleViewResults = useCallback(() => {
    setShowResults(true);
  }, []);

  // ── Render: Results page ─────────────────────────────────────────────

  if (showResults) {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-200 bg-white flex-shrink-0">
          <button
            onClick={() => setShowResults(false)}
            className="flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft size={14} />
            返回编辑
          </button>
          <div className="h-4 w-px bg-gray-200" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">分析结果</h2>
          <span className="text-[11px] text-[var(--text-secondary)]">
            {skill.name} · {mode === "build" ? "构建模式" : "分析模式"}
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {/* Summary */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">填写内容摘要</h3>
            <div className="space-y-3">
              {steps.map((step) => {
                const hasData = step.fields.some((f) => (formData[f.id] || "").trim());
                if (!hasData) return null;
                return (
                  <details key={step.id} className="border border-gray-200 rounded-lg overflow-hidden">
                    <summary className="px-3 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--sidebar-hover)] cursor-pointer hover:bg-gray-100">
                      {step.label}
                    </summary>
                    <div className="px-3 py-2 space-y-1.5">
                      {step.fields.map((field) => {
                        const value = formData[field.id] || "";
                        if (!value.trim()) return null;
                        return (
                          <div key={field.id}>
                            <span className="text-[11px] text-[var(--text-secondary)]">{field.label}：</span>
                            <span className="text-xs text-[var(--text-primary)]">{value}</span>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                );
              })}
            </div>
          </div>

          {/* AI Analysis Report */}
          {fullAnalysis && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">AI 整体分析报告</h3>
              <div className="p-4 bg-[var(--sidebar-hover)] border border-gray-200 rounded-lg">
                <div className="prose prose-sm max-w-none text-xs text-[var(--text-primary)] whitespace-pre-wrap">
                  {fullAnalysis}
                </div>
                <button
                  onClick={() => handleCopy(fullAnalysis, "full")}
                  className="mt-3 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {copiedId === "full" ? <Check size={12} /> : <Copy size={12} />}
                  {copiedId === "full" ? "已复制" : "复制报告"}
                </button>
              </div>
            </div>
          )}

          {/* Step-by-step AI analyses */}
          {Object.keys(aiAnalysis).length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">各步骤 AI 分析</h3>
              <div className="space-y-3">
                {steps.map((step) => {
                  const analysis = aiAnalysis[step.id];
                  if (!analysis) return null;
                  return (
                    <details key={step.id} className="border border-gray-200 rounded-lg overflow-hidden">
                      <summary className="px-3 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--sidebar-hover)] cursor-pointer hover:bg-gray-100">
                        {step.label}
                      </summary>
                      <div className="px-3 py-2">
                        <div className="text-xs text-[var(--text-primary)] whitespace-pre-wrap">{analysis}</div>
                        <button
                          onClick={() => handleCopy(analysis, step.id)}
                          className="mt-2 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          {copiedId === step.id ? <Check size={12} /> : <Copy size={12} />}
                          {copiedId === step.id ? "已复制" : "复制分析"}
                        </button>
                      </div>
                    </details>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom actions */}
        <div className="flex items-center gap-2 px-6 py-3 border-t border-gray-200 bg-white flex-shrink-0">
          <span className="text-[11px] text-[var(--text-secondary)] mr-2">导出为：</span>
          <button onClick={() => handleExport("pdf")} className="px-3 py-1.5 text-xs border border-gray-200 rounded-md hover:bg-[var(--sidebar-hover)]">PDF</button>
          <button onClick={() => handleExport("word")} className="px-3 py-1.5 text-xs border border-gray-200 rounded-md hover:bg-[var(--sidebar-hover)]">Word</button>
          <button onClick={() => handleExport("txt")} className="px-3 py-1.5 text-xs border border-gray-200 rounded-md hover:bg-[var(--sidebar-hover)]">TXT</button>
          <button onClick={() => handleExport("md")} className="px-3 py-1.5 text-xs border border-gray-200 rounded-md hover:bg-[var(--sidebar-hover)]">Markdown</button>
          <button onClick={() => handleExport("json")} className="px-3 py-1.5 text-xs border border-gray-200 rounded-md hover:bg-[var(--sidebar-hover)]">JSON</button>
          <div className="flex-1" />
          <button
            onClick={() => {
              setShowResults(false);
              setCurrentStep(0);
            }}
            className="px-4 py-1.5 text-xs bg-[var(--text-primary)] text-white rounded-md hover:opacity-90"
          >
            返回技能列表
          </button>
        </div>
      </div>
    );
  }

  // ── Render: Main form view ───────────────────────────────────────────

  if (!config || steps.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-[var(--text-secondary)]">
        该技能暂无可用的表单配置
      </div>
    );
  }

  const currentStepData = steps[currentStep];
  const hasAiAnalysisForStep = aiAnalysis[currentStepData?.id];

  return (
    <div className="flex flex-col h-full">
      {/* ── Mode Toggle ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-6 py-3 border-b border-gray-200 bg-white flex-shrink-0">
        <button
          onClick={() => handleModeSwitch("build")}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            mode === "build"
              ? "bg-[var(--text-primary)] text-white"
              : "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]"
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Lightbulb size={12} />
            构建模式
          </div>
        </button>
        <button
          onClick={() => handleModeSwitch("analyze")}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            mode === "analyze"
              ? "bg-[var(--text-primary)] text-white"
              : "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)]"
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Search size={12} />
            分析模式
          </div>
        </button>

        <div className="flex-1" />

        {/* Progress */}
        <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
          <div className="w-20 h-1.5 bg-[var(--sidebar-hover)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--text-primary)] rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span>{progressPercent}%</span>
        </div>
      </div>

      {/* ── Step Navigation ──────────────────────────────────────────── */}
      <div className="flex items-center gap-1 px-4 py-2 bg-[var(--sidebar-hover)] border-b border-gray-200 overflow-x-auto flex-shrink-0">
        {steps.map((s, i) => {
          const isActive = i === currentStep;
          const isCompleted = completedSteps.has(i);
          return (
            <React.Fragment key={s.id}>
              {i > 0 && <ChevronRight size={10} className="text-gray-300 flex-shrink-0" />}
              <button
                className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-white text-[var(--text-primary)] font-medium shadow-sm"
                    : isCompleted
                    ? "text-green-600 hover:bg-white/60"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
                onClick={() => setCurrentStep(i)}
              >
                {isCompleted ? (
                  <CheckCircle size={11} />
                ) : (
                  iconMap[s.icon] || <ClipboardList size={11} />
                )}
                <span>{s.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* ── Form Content ─────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {currentStepData && (
          <>
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">{currentStepData.label}</h3>
              {currentStepData.icon && (
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {mode === "build"
                    ? ["产品定位 & 时机", "商业模式设计", "需求分析 & 验证", "用户研究 & 洞察", "优先级 & Roadmap", "方案决策", "竞品 & 差异化", "PRD & 需求文档", "跨职能沟通", "数据分析 & 指标", "增长 & 留存", "复盘 & 根因分析", "认知升级 & 元思考"][
                        ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "f10", "f11", "f12", "f13"].indexOf(currentStepData.id)
                      ] || ""
                    : ""}
                </p>
              )}
            </div>

            <div className="space-y-4">
              {currentStepData.fields.map((field) => {
                const value = formData[field.id] || "";
                return (
                  <div key={field.id}>
                    <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                      {field.label}
                      {field.required && <span className="text-red-400 ml-0.5">*</span>}
                    </label>
                    {field.type === "textarea" ? (
                      <textarea
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]/50 focus:ring-1 focus:ring-[var(--accent)]/20 transition-colors resize-none min-h-[80px]"
                        rows={3}
                        value={value}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        readOnly={readOnly}
                        placeholder={field.placeholder || "请输入..."}
                      />
                    ) : (
                      <input
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--accent)]/50 focus:ring-1 focus:ring-[var(--accent)]/20 transition-colors"
                        type="text"
                        value={value}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        readOnly={readOnly}
                        placeholder={field.placeholder || "请输入..."}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* AI Analysis button */}
            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={() => handleAiAnalyzeStep(currentStep)}
                disabled={loadingStep === currentStepData.id || apiKeyMissing}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${
                  apiKeyMissing
                    ? "bg-gray-100 text-gray-300 cursor-not-allowed"
                    : loadingStep === currentStepData.id
                    ? "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] animate-pulse"
                    : "bg-[var(--sidebar-active)] text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)]"
                }`}
                title={apiKeyMissing ? "请先在设置中配置 API Key" : undefined}
              >
                {loadingStep === currentStepData.id ? (
                  <>分析中...</>
                ) : (
                  <>
                    <Sparkles size={12} />
                    AI分析此步骤
                  </>
                )}
              </button>
              {apiKeyMissing && (
                <button
                  onClick={() => { window.location.hash = "#/settings"; }}
                  className="flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline"
                >
                  <Settings size={11} />
                  配置 API Key
                </button>
              )}
            </div>

            {/* AI Analysis result for this step */}
            {hasAiAnalysisForStep && (
              <div className="mt-3 p-3 bg-[var(--sidebar-hover)] border border-gray-200 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-[var(--text-primary)]">AI 分析结果</span>
                  <button
                    onClick={() => handleCopy(hasAiAnalysisForStep, `ai-${currentStepData.id}`)}
                    className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {copiedId === `ai-${currentStepData.id}` ? (
                      <><Check size={10} /> 已复制</>
                    ) : (
                      <><Copy size={10} /> 复制</>
                    )}
                  </button>
                </div>
                <details>
                  <summary className="text-[11px] text-[var(--text-secondary)] cursor-pointer hover:text-[var(--text-primary)]">
                    查看分析详情
                  </summary>
                  <div className="mt-2 text-xs text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                    {hasAiAnalysisForStep}
                  </div>
                </details>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Bottom Navigation ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200 bg-white flex-shrink-0">
        <button
          className="flex items-center gap-1 px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:text-gray-300 transition-colors"
          disabled={currentStep === 0}
          onClick={() => setCurrentStep(currentStep - 1)}
        >
          <ChevronLeft size={12} />
          上一步
        </button>

        <div className="flex items-center gap-2">
          {allDone && !showResults && (
            <>
              <button
                onClick={handleGenerateFullAnalysis}
                disabled={generatingFull || apiKeyMissing}
                className={`flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-md transition-colors ${
                  apiKeyMissing
                    ? "bg-gray-100 text-gray-300 cursor-not-allowed"
                    : generatingFull
                    ? "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] animate-pulse"
                    : "bg-[var(--accent)] text-white hover:opacity-90"
                }`}
                title={apiKeyMissing ? "请先在设置中配置 API Key" : undefined}
              >
                <Sparkles size={12} />
                {generatingFull ? "生成中..." : "生成完整分析"}
              </button>
              <button
                onClick={handleViewResults}
                className="px-3 py-1.5 text-xs border border-gray-200 rounded-md hover:bg-[var(--sidebar-hover)]"
              >
                查看结果
              </button>
            </>
          )}
          {currentStep < totalSteps - 1 && (
            <button
              className="flex items-center gap-1 px-4 py-1.5 text-xs bg-[var(--text-primary)] text-white rounded-md hover:opacity-90 transition-opacity"
              onClick={handleStepComplete}
            >
              下一步
              <ChevronRight size={12} />
            </button>
          )}
          {currentStep === totalSteps - 1 && !allDone && (
            <button
              className="flex items-center gap-1 px-4 py-1.5 text-xs bg-[var(--text-primary)] text-white rounded-md hover:opacity-90 transition-opacity"
              onClick={handleStepComplete}
            >
              <CheckCircle size={12} />
              完成所有步骤
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
