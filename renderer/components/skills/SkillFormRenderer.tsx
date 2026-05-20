import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, ClipboardCopy, Download, FileText, RefreshCw, Save, Sparkles } from "lucide-react";
import type { FormStep, SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { pmThinkingSkill } from "../../../shared/skills/builtins/pmThinking";
import { Button } from "../ui/button";
import {
  OVERALL_SYSTEM_PROMPT,
  backgroundFields,
  buildAnalysisPrompt,
  buildChapterPrompt,
  buildFullPrompt,
  chapterSystemPrompt,
  fieldDescription,
  fieldPlaceholder,
  getBackground,
  isBackgroundComplete,
  modeNames,
  readField,
  type FrameworkMode,
  type SkillFormState,
} from "./skillPromptBuilder";

interface SkillFormRendererProps {
  skill: SkillDefinition;
  project: SkillProjectRecord;
  modeId: string;
  formData: SkillFormState;
  onFormChange: (data: SkillFormState) => void;
  onProjectRename: (label: string) => void;
  onSave: () => void;
  onSaveAiAnalysis: (analysis: string) => void;
  onBackToList: () => void;
}

type ResultFormat = "pdf" | "word" | "txt" | "markdown" | "json";

function getSteps(mode: FrameworkMode): FormStep[] {
  const config = (pmThinkingSkill.modes as Array<{ id: string; formSteps?: FormStep[] }>).find((item) => item.id === mode);
  return config?.formSteps ?? [];
}

function hasMeaningfulData(data: SkillFormState): boolean {
  return Object.entries(data).some(([key, value]) => !key.startsWith("__") && key !== "background" && typeof value === "string" && value.trim().length > 0);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, "");
}

export function SkillFormRenderer({
  skill,
  project,
  modeId,
  formData,
  onFormChange,
  onProjectRename,
  onSave,
  onSaveAiAnalysis,
  onBackToList,
}: SkillFormRendererProps) {
  const initialMode = (formData.__mode as FrameworkMode) || (modeId === "analyze" ? "analyze" : "build");
  const [mode, setMode] = useState<FrameworkMode>(initialMode);
  const [projectName, setProjectName] = useState(project.tabLabel);
  const [editingName, setEditingName] = useState(false);
  const [saved, setSaved] = useState(false);
  const [checkingKey, setCheckingKey] = useState(true);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(true);
  const [aiAnalysis, setAiAnalysis] = useState(project.aiAnalysis ?? "");
  const [copied, setCopied] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [chapterQuestion, setChapterQuestion] = useState<Record<string, string>>({});
  const [chapterAnswer, setChapterAnswer] = useState<Record<string, string>>({});
  const [chapterLoading, setChapterLoading] = useState<string | null>(null);
  const [chapterHistory, setChapterHistory] = useState<Record<string, Array<{ role: "user" | "ai"; text: string }>>>({});
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const steps = useMemo(() => getSteps(mode), [mode]);
  const background = getBackground(formData);
  const showModePicker = !formData.__modeSelected && !hasMeaningfulData(formData) && !project.lastUsedAt;
  const showBackgroundStep = Boolean(formData.__modeSelected) && !formData.__backgroundComplete && !isBackgroundComplete(mode, background);

  useEffect(() => {
    async function loadAiStatus() {
      try {
        const active = await window.workspace.aiProviders.getActive();
        setHasApiKey(Boolean(active?.apiKey?.trim()));
      } catch {
        const settings = await window.workspace.ai.getSettings().catch(() => null);
        setHasApiKey(Boolean(settings?.apiKey?.trim()));
      } finally {
        setCheckingKey(false);
      }
    }
    void loadAiStatus();
  }, []);

  // Auto-save debounced at 1000ms (Fix 6: longer debounce)
  const scheduleAutoSave = useCallback(() => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      onSave();
    }, 1000);
  }, [onSave]);

  // Cleanup auto-save timer on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, []);

  const updateField = useCallback((id: string, value: string) => {
    onFormChange({ ...formData, __modeSelected: "1", __mode: mode, [id]: value });
    scheduleAutoSave();
  }, [formData, mode, onFormChange, scheduleAutoSave]);

  const updateBackground = useCallback((id: string, value: string) => {
    onFormChange({ ...formData, __modeSelected: "1", __mode: mode, background: { ...background, [id]: value } });
    scheduleAutoSave();
  }, [formData, mode, background, onFormChange, scheduleAutoSave]);

  const chooseMode = useCallback(async (nextMode: FrameworkMode) => {
    setMode(nextMode);
    onFormChange({ ...formData, __modeSelected: "1", __mode: nextMode });
    await window.workspace.skillProjects.update(project.id, { modeId: nextMode });
  }, [formData, onFormChange, project.id]);

  const saveProjectName = useCallback(() => {
    const nextName = projectName.trim() || skill.name;
    setProjectName(nextName);
    onProjectRename(nextName);
    setEditingName(false);
  }, [projectName, skill.name, onProjectRename]);

  const saveCurrentProject = useCallback(() => {
    onSave();
    setSaved(true);
    setNotice("已保存");
    window.setTimeout(() => {
      setSaved(false);
      setNotice(null);
    }, 2000);
  }, [onSave]);

  const runAiAnalysis = useCallback(async () => {
    if (!hasApiKey || checkingKey) return;
    setAnalyzing(true);
    setAnalysisError(null);
    setNotice("AI 正在分析，请稍候...");
    try {
      const response = await window.workspace.ai.ask(
        buildAnalysisPrompt(mode, steps, formData, projectName),
        OVERALL_SYSTEM_PROMPT,
      );
      setAiAnalysis(response);
      setAnalysisOpen(true);
      onSaveAiAnalysis(response);
      setNotice("AI 分析已生成");
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI 分析失败";
      setAnalysisError(message);
      setNotice(message);
    } finally {
      setAnalyzing(false);
    }
  }, [hasApiKey, checkingKey, mode, steps, formData, projectName, onSaveAiAnalysis]);

  const runChapterAi = useCallback(async (step: FormStep) => {
    if (!hasApiKey || checkingKey) return;
    const question = chapterQuestion[step.id]?.trim();
    if (!question) return; // Fix 5: empty check

    setChapterLoading(step.id);
    try {
      const response = await window.workspace.ai.ask(
        buildChapterPrompt(mode, step, formData, projectName, question),
        chapterSystemPrompt(step.label),
      );
      // Fix 5: support multi-turn conversation
      const prevHistory = chapterHistory[step.id] ?? [];
      setChapterHistory((current) => ({
        ...current,
        [step.id]: [...prevHistory, { role: "user" as const, text: question }, { role: "ai" as const, text: response }],
      }));
      setChapterAnswer((current) => ({ ...current, [step.id]: response }));
      setChapterQuestion((current) => ({ ...current, [step.id]: "" })); // clear input
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "章节分析失败";
      setChapterAnswer((current) => ({ ...current, [step.id]: errMsg }));
    } finally {
      setChapterLoading(null);
    }
  }, [hasApiKey, checkingKey, chapterQuestion, chapterHistory, mode, steps, formData, projectName]);

  const copyPrompt = useCallback(async () => {
    await navigator.clipboard.writeText(buildFullPrompt(mode, steps, formData, projectName, true));
    setCopied(true);
    setNotice("完整 Prompt 已复制");
    window.setTimeout(() => setCopied(false), 2000);
  }, [mode, steps, formData, projectName]);

  const savePromptTxt = useCallback(async () => {
    const defaultName = `产品思考框架-${projectName}-${dateStamp()}.txt`;
    const result = await window.workspace.skillProjects.exportPrompt(defaultName, buildFullPrompt(mode, steps, formData, projectName, true));
    setNotice(result?.success ? `Prompt 已保存到：${result.filePath ?? ""}` : "已取消保存");
  }, [projectName, mode, steps, formData]);

  const copyAnalysisContent = useCallback(async () => {
    if (!aiAnalysis) return;
    await navigator.clipboard.writeText(aiAnalysis);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }, [aiAnalysis]);

  const exportProject = useCallback(async (format: ResultFormat) => {
    const result = await window.workspace.skillProjects.export(project.id, format);
    setNotice(result?.success ? `已导出到：${result.filePath ?? ""}` : "已取消导出");
  }, [project.id]);

  const enterChapters = useCallback(() => {
    if (!isBackgroundComplete(mode, background)) {
      setNotice("请先填写必填的项目背景");
      return;
    }
    onFormChange({ ...formData, __modeSelected: "1", __mode: mode, __backgroundComplete: "1", background });
  }, [mode, background, formData, onFormChange]);

  if (showModePicker) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--content-bg)] p-8">
        <div className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
          <button className="rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-8 text-left shadow-sm transition hover:bg-[var(--sidebar-hover)]" onClick={() => void chooseMode("build")}>
            <div className="text-3xl">🏗️</div>
            <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">构建模式</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">从 0 到 1 构建产品，梳理定位、商业模式、需求、路线图和增长路径。</p>
          </button>
          <button className="rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-8 text-left shadow-sm transition hover:bg-[var(--sidebar-hover)]" onClick={() => void chooseMode("analyze")}>
            <div className="text-3xl">🔍</div>
            <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">分析模式</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">对现有产品深度分析，拆解用户、商业模式、竞争、增长和机会风险。</p>
          </button>
        </div>
      </div>
    );
  }

  if (showBackgroundStep) {
    return (
      <div className="flex h-full flex-col bg-[var(--content-bg)]">
        <Header mode={mode} projectName={projectName} editingName={editingName} saved={saved} copied={copied} onModeChange={(next) => void chooseMode(next)} onEditName={setEditingName} onNameChange={setProjectName} onSaveName={saveProjectName} onCopyPrompt={() => void copyPrompt()} onSavePrompt={() => void savePromptTxt()} onSave={saveCurrentProject} />
        <main className="flex flex-1 justify-center overflow-auto px-8 py-8">
          <section className="w-full max-w-3xl rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">项目背景</h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">先把上下文说清楚，后续章节 AI 分析会自动携带这些信息。</p>
            <div className="mt-5 grid gap-4">
              {backgroundFields(mode).map((field) => (
                <label key={field.id} className="grid gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">{field.label}{field.required && <span className="text-[var(--accent)]"> *</span>}</span>
                  <textarea className="min-h-24 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 py-3 text-sm leading-6 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" value={background[field.id] ?? ""} onChange={(event) => updateBackground(field.id, event.target.value)} placeholder={field.placeholder} />
                </label>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="primary" onClick={enterChapters}>进入章节 →</Button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (showResult) {
    return (
      <div className="flex h-full flex-col bg-[var(--content-bg)]">
      <Header mode={mode} projectName={projectName} editingName={editingName} saved={saved} copied={copied} onModeChange={(next) => void chooseMode(next)} onEditName={setEditingName} onNameChange={setProjectName} onSaveName={saveProjectName} onCopyPrompt={() => void copyPrompt()} onSavePrompt={() => void savePromptTxt()} onSave={saveCurrentProject} />
        <div className="flex items-center justify-between border-b border-[var(--content-border)] px-6 py-3">
          <p className="text-xs text-[var(--text-secondary)]">{modeNames[mode]} · 创建时间 {new Date(project.createdAt).toLocaleString("zh-CN")}</p>
          <div className="flex gap-2"><Button onClick={() => setShowResult(false)}><ArrowLeft size={14} />返回编辑</Button><Button onClick={onBackToList}>返回技能列表</Button></div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
          <div className="mx-auto grid max-w-4xl gap-4">
            {steps.map((step) => {
              const filled = step.fields.filter((field) => readField(formData, field.id).trim());
              if (filled.length === 0) return null;
              return <details key={step.id} className="rounded-xl border border-[var(--content-border)] bg-[var(--content-bg)] p-4 shadow-sm"><summary className="cursor-pointer text-sm font-semibold text-[var(--text-primary)]">{step.label}</summary><div className="mt-3 grid gap-3">{filled.map((field) => <div key={field.id}><p className="text-xs font-medium text-[var(--text-secondary)]">{field.label}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">{readField(formData, field.id)}</p></div>)}</div></details>;
            })}
            {aiAnalysis && <section className="rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] p-4 shadow-sm"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-[var(--text-primary)]">AI 分析报告</h3><Button size="sm" onClick={() => void copyAnalysisContent()}><ClipboardCopy size={13} />{copied ? "已复制" : "复制"}</Button></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">{aiAnalysis}</p></section>}
            <section className="rounded-xl border border-[var(--content-border)] bg-[var(--content-bg)] p-4 shadow-sm"><p className="text-sm font-semibold text-[var(--text-primary)]">导出本项目：{projectName}</p><div className="mt-3 flex flex-wrap gap-2">{(["pdf", "word", "txt", "markdown", "json"] as ResultFormat[]).map((format) => <Button key={format} onClick={() => void exportProject(format)}><Download size={13} />{format.toUpperCase()}</Button>)}</div></section>
          </div>
        </div>
      </div>
    );
  }

  // Fix 3 + Fix 4: Layout with fixed bottom bar and chapter cards
  return (
    <div className="flex h-full flex-col bg-[var(--content-bg)]">
      {/* Top toolbar - fixed height */}
      <Header mode={mode} projectName={projectName} editingName={editingName} saved={saved} copied={copied} onModeChange={(next) => void chooseMode(next)} onEditName={setEditingName} onNameChange={setProjectName} onSaveName={saveProjectName} onCopyPrompt={() => void copyPrompt()} onSavePrompt={() => void savePromptTxt()} onSave={saveCurrentProject} notice={notice} />

      {/* Main content area with sidebar + scrollable content */}
      <div className="flex min-h-0 flex-1">
        {/* Left sidebar navigation - fixed, independently scrollable */}
        <aside className="hidden w-56 shrink-0 overflow-auto border-r border-[var(--content-border)] p-4 lg:block">
          <div className="grid gap-1">
            {steps.map((step, idx) => (
              <a
                key={step.id}
                href={`#chapter-${step.id}`}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--sidebar-active)] text-[10px] font-medium text-[var(--text-primary)]">{idx + 1}</span>
                {step.label}
              </a>
            ))}
          </div>
        </aside>

        {/* Right content area - independently scrollable, with padding for fixed bottom bar */}
        <main className="min-w-0 flex-1 overflow-y-auto px-8 py-6">
          <div className="mx-auto max-w-4xl">
            {/* Fix 4: Chapter cards with spacing */}
            {steps.map((step, idx) => (
              <section
                key={step.id}
                id={`chapter-${step.id}`}
                className="scroll-mt-6 mb-12 rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] p-6 shadow-sm"
              >
                {/* Chapter header */}
                <div className="mb-4 border-b border-[var(--content-border)] pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--button-primary-text)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h3 className="text-xl font-semibold text-[var(--text-primary)]">{step.label}</h3>
                  </div>
                  {/* FormStep has no description field; use a summary hint via fields count */}
                  <p className="mt-2 text-sm leading-5 text-[var(--text-secondary)]">
                    {step.fields.length} 个字段 · 填写完成后可点击导航栏切换章节
                  </p>
                </div>

                {/* Chapter fields */}
                <div className="grid gap-5">
                  {step.fields.map((field) => (
                    <label key={field.id} className="grid gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">{field.label}</span>
                      <span className="text-xs leading-5 text-[var(--text-secondary)]">{fieldDescription(field.id)}</span>
                      {field.type === "textarea" ? (
                        <textarea
                          className="min-h-28 w-full resize-y rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 py-3 text-sm leading-6 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                          defaultValue={readField(formData, field.id)}
                          onChange={(event) => updateField(field.id, event.target.value)}
                          placeholder={fieldPlaceholder(field.id, field.placeholder)}
                        />
                      ) : (
                        <input
                          className="h-10 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                          defaultValue={readField(formData, field.id)}
                          onChange={(event) => updateField(field.id, event.target.value)}
                          placeholder={fieldPlaceholder(field.id, field.placeholder)}
                        />
                      )}
                    </label>
                  ))}
                </div>

                {/* Fix 5: Chapter AI dialog - bigger, with multi-turn support */}
                <div className="mt-6 rounded-xl border border-[var(--content-border)] bg-[var(--input-bg)] p-4">
                  <p className="text-xs font-medium text-[var(--text-primary)] mb-3">💬 本章节 AI 对话</p>

                  {/* Multi-turn history */}
                  {(chapterHistory[step.id] ?? []).length > 0 && (
                    <div className="mb-3 grid gap-2 max-h-48 overflow-y-auto">
                      {(chapterHistory[step.id] ?? []).map((msg, mi) => (
                        <div
                          key={mi}
                          className={`rounded-lg px-3 py-2 text-sm leading-6 ${
                            msg.role === "user"
                              ? "bg-[var(--accent)]/10 text-[var(--text-primary)] ml-8"
                              : "bg-[var(--content-bg)] border border-[var(--content-border)] text-[var(--text-primary)] mr-8"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-medium text-[var(--text-secondary)]">
                              {msg.role === "user" ? "你" : "AI"}
                            </span>
                            {msg.role === "ai" && (
                              <button
                                className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                onClick={() => navigator.clipboard.writeText(msg.text)}
                                title="复制"
                              >
                                📋
                              </button>
                            )}
                          </div>
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Input + Send button */}
                  <div className="flex gap-2 items-start">
                    <textarea
                      className="min-h-[80px] w-full resize-y rounded-lg border border-[var(--input-border)] bg-[var(--content-bg)] px-3 py-2 text-sm leading-6 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                      value={chapterQuestion[step.id] ?? ""}
                      onChange={(event) => setChapterQuestion((current) => ({ ...current, [step.id]: event.target.value }))}
                      placeholder={`针对「${step.label}」提问...`}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          void runChapterAi(step);
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      className="shrink-0 mt-0"
                      onClick={() => void runChapterAi(step)}
                      disabled={!hasApiKey || chapterLoading === step.id || !(chapterQuestion[step.id]?.trim())}
                    >
                      {chapterLoading === step.id ? <RefreshCw size={13} className="animate-spin" /> : <Sparkles size={13} />}
                      提问
                    </Button>
                  </div>

                  {/* Latest answer display */}
                  {chapterAnswer[step.id] && chapterLoading !== step.id && (
                    <div className="mt-3 rounded-lg border border-[var(--content-border)] bg-[var(--content-bg)] p-3">
                      <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">{chapterAnswer[step.id]}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {step.fields.map((field) => (
                          <Button
                            key={field.id}
                            size="sm"
                            onClick={() => updateField(field.id, `${readField(formData, field.id)}\n\n${chapterAnswer[step.id]}`.trim())}
                          >
                            应用到{field.label}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            ))}

            {/* AI Analysis section */}
            <section className="mb-12 rounded-2xl border border-[var(--content-border)] bg-[var(--content-bg)] shadow-sm">
              <button
                className="flex w-full items-center justify-between px-6 py-4 text-left text-sm font-semibold text-[var(--text-primary)]"
                onClick={() => setAnalysisOpen((value) => !value)}
              >
                <span className="flex items-center gap-2"><FileText size={15} /> AI 分析</span>
                <span className="text-[var(--text-secondary)]">{analysisOpen ? "▲" : "▼"}</span>
              </button>
              {analysisOpen && (
                <div className="border-t border-[var(--content-border)] p-6">
                  {analyzing ? (
                    <p className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                      <RefreshCw size={14} className="animate-spin" />AI 正在分析，请稍候...
                    </p>
                  ) : analysisError ? (
                    <div className="grid gap-2">
                      <p className="text-sm text-[var(--accent)]">{analysisError}</p>
                      <Button size="sm" onClick={() => void runAiAnalysis()}>重试</Button>
                    </div>
                  ) : aiAnalysis ? (
                    <div>
                      <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">{aiAnalysis}</p>
                      <div className="mt-3">
                        <Button size="sm" onClick={() => void copyAnalysisContent()}>
                          <ClipboardCopy size={13} />{copied ? "已复制" : "复制"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--text-secondary)]">点击右下角"AI分析"生成结论。</p>
                  )}
                </div>
              )}
            </section>

            {/* Spacer for fixed bottom bar */}
            <div className="h-24" />
          </div>
        </main>
      </div>

      {/* Fix 3: Fixed bottom button bar - always visible */}
      <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-end gap-3 border-t border-[var(--content-border)] bg-[var(--content-bg)] px-8 py-4 shadow-md">
        <Button
          onClick={() => void runAiAnalysis()}
          disabled={!hasApiKey || checkingKey || analyzing}
          title={!hasApiKey ? "请先在 AI 配置页面填写 API Key" : undefined}
        >
          <Sparkles size={15} />
          {analyzing ? "分析中..." : "✦ AI分析"}
        </Button>
        <Button variant="primary" onClick={saveCurrentProject}>
          {saved ? <Check size={15} /> : <Save size={15} />}
          {saved ? "已保存" : "保存"}
        </Button>
        <Button variant="primary" onClick={() => setShowResult(true)}>
          完成并查看结果 →
        </Button>
      </div>
    </div>
  );
}

function Header({ mode, projectName, editingName, saved, copied, notice, onModeChange, onEditName, onNameChange, onSaveName, onCopyPrompt, onSavePrompt, onSave }: {
  mode: FrameworkMode;
  projectName: string;
  editingName: boolean;
  saved: boolean;
  copied: boolean;
  notice?: string | null;
  onModeChange: (mode: FrameworkMode) => void;
  onEditName: (value: boolean) => void;
  onNameChange: (value: string) => void;
  onSaveName: () => void;
  onCopyPrompt: () => void;
  onSavePrompt: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="rounded-full bg-[var(--sidebar-active)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]">当前：{modeNames[mode]}</span>
        {editingName ? <input className="h-8 min-w-64 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm outline-none" defaultValue={projectName} onChange={(event) => onNameChange(event.target.value)} onBlur={onSaveName} onKeyDown={(event) => { if (event.key === "Enter") onSaveName(); }} autoFocus /> : <button className="truncate text-sm font-semibold text-[var(--text-primary)]" onClick={() => onEditName(true)}>{projectName}</button>}
        <div className="flex rounded-lg border border-[var(--content-border)] bg-[var(--input-bg)] p-0.5">
          {(["build", "analyze"] as FrameworkMode[]).map((item) => (
            <button key={item} className={`rounded-md px-2 py-1 text-xs ${mode === item ? "bg-[var(--content-bg)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-secondary)]"}`} onClick={() => onModeChange(item)}>
              {modeNames[item]}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={onCopyPrompt}><ClipboardCopy size={13} />{copied ? "已复制" : "📋 导出 Prompt"}</Button>
        <Button size="sm" onClick={onSavePrompt}><Download size={13} />保存 Prompt</Button>
        <Button size="sm" onClick={onSave}><Save size={13} />{saved ? "已保存" : "保存"}</Button>
      </div>
      {notice && <p className="text-xs text-[var(--text-secondary)]">{notice}</p>}
    </div>
  );
}
