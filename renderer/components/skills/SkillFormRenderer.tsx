/**
 * SkillFormRenderer — unified skill workspace page (Woden Unified Runtime UI).
 *
 * Layout follows: Input → Review → Preview → Result
 * Uses WodenSection, WodenCard, WodenPageShell for consistent design language.
 *
 * Renderer-only — no execution, no IPC, no RuntimePlan consumption.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ClipboardCopy,
  Download,
  FileText,
  RefreshCw,
  Eye,
  EyeOff,
  CheckCircle2,
  Lightbulb,
} from "lucide-react";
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
import { ChapterChat } from "./ChapterChat";
import { SkillFormHeader } from "./SkillFormHeader";
import { SkillModePicker } from "./SkillModePicker";
import { SkillBackgroundStep } from "./SkillBackgroundStep";
import { SkillBottomBar } from "./SkillBottomBar";
import { WodenSection } from "../ui/woden-section";
import { WodenCard } from "../ui/woden-card";
import { WodenEmptyState } from "../ui/woden-empty-state";
import { WodenPageShell } from "../ui/woden-page-shell";
import { WodenPageHeader } from "../ui/woden-page-header";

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
  const [previewOpen, setPreviewOpen] = useState(false);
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

  const scheduleAutoSave = useCallback(() => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      onSave();
    }, 1000);
  }, [onSave]);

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
    setNotice("Project saved");
    window.setTimeout(() => {
      setSaved(false);
      setNotice(null);
    }, 2000);
  }, [onSave]);

  const runAiAnalysis = useCallback(async () => {
    if (!hasApiKey || checkingKey) return;
    setAnalyzing(true);
    setAnalysisError(null);
    setNotice("AI analysis in progress...");
    try {
      const response = await window.workspace.ai.ask(
        buildAnalysisPrompt(mode, steps, formData, projectName),
        OVERALL_SYSTEM_PROMPT,
      );
      setAiAnalysis(response);
      setAnalysisOpen(true);
      onSaveAiAnalysis(response);
      setNotice("AI analysis generated");
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI analysis failed";
      setAnalysisError(message);
      setNotice(message);
    } finally {
      setAnalyzing(false);
    }
  }, [hasApiKey, checkingKey, mode, steps, formData, projectName, onSaveAiAnalysis]);

  const copyPrompt = useCallback(async () => {
    await navigator.clipboard.writeText(buildFullPrompt(mode, steps, formData, projectName, true));
    setCopied(true);
    setNotice("Full prompt copied to clipboard");
    window.setTimeout(() => setCopied(false), 2000);
  }, [mode, steps, formData, projectName]);

  const savePromptTxt = useCallback(async () => {
    const defaultName = `thinking-framework-${projectName}-${dateStamp()}.txt`;
    const result = await window.workspace.skillProjects.exportPrompt(defaultName, buildFullPrompt(mode, steps, formData, projectName, true));
    setNotice(result?.success ? `Prompt saved to: ${result.filePath ?? ""}` : "Save cancelled");
  }, [projectName, mode, steps, formData]);

  const copyAnalysisContent = useCallback(async () => {
    if (!aiAnalysis) return;
    await navigator.clipboard.writeText(aiAnalysis);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }, [aiAnalysis]);

  const exportProject = useCallback(async (format: ResultFormat) => {
    const result = await window.workspace.skillProjects.export(project.id, format);
    setNotice(result?.success ? `Exported to: ${result.filePath ?? ""}` : "Export cancelled");
  }, [project.id]);

  const enterChapters = useCallback(() => {
    if (!isBackgroundComplete(mode, background)) {
      setNotice("Please fill in required background fields first");
      return;
    }
    onFormChange({ ...formData, __modeSelected: "1", __mode: mode, __backgroundComplete: "1", background });
  }, [mode, background, formData, onFormChange]);

  // ── Mode Picker ──
  if (showModePicker) {
    return <SkillModePicker onChooseMode={(mode) => void chooseMode(mode)} />;
  }

  // ── Background Step ──
  if (showBackgroundStep) {
    return (
      <SkillBackgroundStep
        mode={mode}
        background={background}
        onBackgroundChange={updateBackground}
        onContinue={enterChapters}
        header={
          <SkillFormHeader
            mode={mode}
            projectName={projectName}
            editingName={editingName}
            saved={saved}
            copied={copied}
            onBackToList={onBackToList}
            onModeChange={(next) => void chooseMode(next)}
            onEditName={setEditingName}
            onNameChange={setProjectName}
            onSaveName={saveProjectName}
            onCopyPrompt={() => void copyPrompt()}
            onSavePrompt={() => void savePromptTxt()}
            onSave={saveCurrentProject}
          />
        }
      />
    );
  }

  // ── Result View ──
  if (showResult) {
    return (
      <div className="flex h-full flex-col bg-[var(--content-bg)]">
        <SkillFormHeader
          mode={mode}
          projectName={projectName}
          editingName={editingName}
          saved={saved}
          copied={copied}
          onBackToList={onBackToList}
          onModeChange={(next) => void chooseMode(next)}
          onEditName={setEditingName}
          onNameChange={setProjectName}
          onSaveName={saveProjectName}
          onCopyPrompt={() => void copyPrompt()}
          onSavePrompt={() => void savePromptTxt()}
          onSave={saveCurrentProject}
        />
        <div className="flex items-center justify-between border-b border-[var(--content-border)] px-6 py-3">
          <p className="text-xs text-[var(--text-secondary)]">
            {modeNames[mode]} · Created {new Date(project.createdAt).toLocaleString()}
          </p>
          <div className="flex gap-2">
            <Button onClick={() => setShowResult(false)}><ArrowLeft size={14} />Back to edit</Button>
            <Button onClick={onBackToList}>Back to Skill Center</Button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {/* ── Result section ── */}
            <WodenSection title="Result" bordered>
              <div className="space-y-4">
                {steps.map((step) => {
                  const filled = step.fields.filter((field) => readField(formData, field.id).trim());
                  if (filled.length === 0) return null;
                  return (
                    <WodenCard key={step.id} compact>
                      <details>
                        <summary className="cursor-pointer text-sm font-semibold text-[var(--text-primary)]">{step.label}</summary>
                        <div className="mt-3 grid gap-3">
                          {filled.map((field) => (
                            <div key={field.id}>
                              <p className="text-xs font-medium text-[var(--text-secondary)]">{field.label}</p>
                              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">{readField(formData, field.id)}</p>
                            </div>
                          ))}
                        </div>
                      </details>
                    </WodenCard>
                  );
                })}

                {aiAnalysis && (
                  <WodenSection title="AI Analysis" bordered>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[var(--text-secondary)]">Analysis generated</p>
                      <Button size="sm" onClick={() => void copyAnalysisContent()}>
                        <ClipboardCopy size={13} />{copied ? "Copied" : "Copy"}
                      </Button>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">{aiAnalysis}</p>
                  </WodenSection>
                )}

                <WodenSection title="Export" bordered>
                  <p className="text-xs text-[var(--text-secondary)] mb-3">Export this project: {projectName}</p>
                  <div className="flex flex-wrap gap-2">
                    {(["pdf", "word", "txt", "markdown", "json"] as ResultFormat[]).map((format) => (
                      <Button key={format} onClick={() => void exportProject(format)}>
                        <Download size={13} />{format.toUpperCase()}
                      </Button>
                    ))}
                  </div>
                </WodenSection>
              </div>
            </WodenSection>

            {/* ── Safety reminder ── */}
            <p className="text-[11px] text-[var(--text-secondary)] text-center">
              Runtime remains the execution authority. Review does not execute anything.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Main workspace: Input → Review → Preview → Result ──
  return (
    <div className="flex h-full flex-col bg-[var(--content-bg)]">
      <SkillFormHeader
        mode={mode}
        projectName={projectName}
        editingName={editingName}
        saved={saved}
        copied={copied}
        notice={notice}
        onBackToList={onBackToList}
        onModeChange={(next) => void chooseMode(next)}
        onEditName={setEditingName}
        onNameChange={setProjectName}
        onSaveName={saveProjectName}
        onCopyPrompt={() => void copyPrompt()}
        onSavePrompt={() => void savePromptTxt()}
        onSave={saveCurrentProject}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left sidebar nav */}
        <aside className="hidden w-56 shrink-0 overflow-auto border-r border-[var(--content-border)] p-4 lg:block">
          <nav className="space-y-1">
            {steps.map((step, idx) => (
              <a
                key={step.id}
                href={`#chapter-${step.id}`}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--sidebar-active)] text-[10px] font-medium text-[var(--text-primary)]">
                  {idx + 1}
                </span>
                {step.label}
              </a>
            ))}
            {/* Section indicators */}
            <div className="mt-4 border-t border-[var(--content-border)] pt-3 space-y-1">
              <span className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <FileText size={12} />Input
              </span>
              <span className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <Eye size={12} />Review
              </span>
              <span className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <EyeOff size={12} />Preview
              </span>
              <span className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <CheckCircle2 size={12} />Result
              </span>
            </div>
          </nav>
        </aside>

        {/* Scrollable content */}
        <main className="flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto max-w-3xl space-y-8">
            {/* ── Input Section ── */}
            {steps.length > 0 && (
              <WodenSection title="Input" subtitle="Fill in the fields below to define your project context." bordered>
                <div className="space-y-6">
                  {steps.map((step, idx) => (
                    <WodenCard
                      key={step.id}
                      id={`chapter-${step.id}`}
                      className="scroll-mt-6"
                    >
                      {/* Chapter header */}
                      <div className="mb-4 border-b border-[var(--card-border)] pb-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--sidebar-active)] text-xs font-bold text-[var(--text-primary)]">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <h3 className="text-base font-semibold text-[var(--text-primary)]">{step.label}</h3>
                        </div>
                      </div>

                      {/* Fields */}
                      <div className="grid gap-4">
                        {step.fields.map((field) => (
                          <label key={field.id} className="grid gap-1.5">
                            <span className="text-sm font-medium text-[var(--text-primary)]">{field.label}</span>
                            <span className="text-[11px] text-[var(--text-secondary)]">{fieldDescription(field.id)}</span>
                            {field.type === "textarea" ? (
                              <textarea
                                className="min-h-24 w-full resize-y rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 py-3 text-sm leading-6 text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                                defaultValue={readField(formData, field.id)}
                                onChange={(event) => updateField(field.id, event.target.value)}
                                placeholder={fieldPlaceholder(field.id, field.placeholder)}
                              />
                            ) : (
                              <input
                                className="h-10 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                                defaultValue={readField(formData, field.id)}
                                onChange={(event) => updateField(field.id, event.target.value)}
                                placeholder={fieldPlaceholder(field.id, field.placeholder)}
                              />
                            )}
                          </label>
                        ))}
                      </div>

                      {/* Chapter chat per card */}
                      <div className="mt-4">
                        <ChapterChat
                          step={step}
                          projectName={projectName}
                          mode={mode}
                          fieldValues={Object.fromEntries(
                            step.fields.map((f) => [f.id, readField(formData, f.id)])
                          )}
                          hasApiKey={hasApiKey}
                          checkingKey={checkingKey}
                          onApplyToField={(fieldId, content) =>
                            updateField(fieldId, `${readField(formData, fieldId)}\n\n${content}`.trim())
                          }
                        />
                      </div>
                    </WodenCard>
                  ))}
                </div>
              </WodenSection>
            )}

            {/* ── Review Section (AI Analysis) ── */}
            <WodenSection
              title="Review"
              subtitle="Review does not execute anything. Runtime remains the execution authority."
              bordered
            >
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
                <button
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[var(--text-primary)]"
                  onClick={() => setAnalysisOpen((v) => !v)}
                >
                  <span className="flex items-center gap-2"><FileText size={15} /> AI Analysis</span>
                  <span className="text-[var(--text-secondary)]">{analysisOpen ? "▲" : "▼"}</span>
                </button>
                {analysisOpen && (
                  <div className="border-t border-[var(--card-border)] px-4 py-4">
                    {analyzing ? (
                      <p className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                        <RefreshCw size={14} className="animate-spin" />AI analysis in progress...
                      </p>
                    ) : analysisError ? (
                      <div className="space-y-2">
                        <p className="text-sm text-[var(--accent)]">{analysisError}</p>
                        <Button size="sm" onClick={() => void runAiAnalysis()}>Retry</Button>
                      </div>
                    ) : aiAnalysis ? (
                      <div>
                        <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--text-primary)]">{aiAnalysis}</p>
                        <div className="mt-3">
                          <Button size="sm" onClick={() => void copyAnalysisContent()}>
                            <ClipboardCopy size={13} />{copied ? "Copied" : "Copy"}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-[var(--text-secondary)]">
                        Generate a review from the bottom bar to see AI analysis here.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </WodenSection>

            {/* ── Preview Section (placeholder) ── */}
            <WodenSection
              title="Preview"
              subtitle="Preview required before Runtime confirmation."
              bordered
            >
              <WodenEmptyState
                title="Preview not yet available"
                description="Preview will appear after input is prepared and review is complete."
                icon={<EyeOff size={16} />}
                small
              />
            </WodenSection>

            {/* ── Result Section (placeholder until generated) ── */}
            <WodenSection
              title="Result"
              subtitle="Result appears after Runtime execution."
              bordered
            >
              <WodenEmptyState
                title="No result yet"
                description="Complete Input and Review, then generate a result to see it here."
                icon={<CheckCircle2 size={16} />}
                small
              />
            </WodenSection>

            {/* ── Safety boundary reminder ── */}
            <p className="text-[11px] text-[var(--text-secondary)] text-center">
              Runtime remains the execution authority. Confirmation is required before Runtime actions.
            </p>
          </div>
        </main>
      </div>

      <SkillBottomBar
        analyzing={analyzing}
        hasApiKey={hasApiKey}
        checkingKey={checkingKey}
        saved={saved}
        onAnalyze={() => void runAiAnalysis()}
        onSave={saveCurrentProject}
        onFinish={() => setShowResult(true)}
      />
    </div>
  );
}