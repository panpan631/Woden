/**
 * SkillPatternRenderer — Pattern-specific UI skeletons
 *
 * Renders different UI skeletons depending on the Runtime Pattern classification.
 * Each pattern produces a distinct layout:
 *
 * interactive:    text input / prompt → AI result preview → save result
 * file_pipeline:  file/folder input → Runtime Preview → Confirmation → Summary
 * hybrid:         file/knowledge + instruction → AI interpretation → Runtime Preview → Output
 * launcher:       status card → environment precheck → Confirmation → Log/Result
 *
 * Renderer-only — no IPC, no Runtime execution.
 * Opening a Skill is NOT Runtime execution.
 *
 * Visual: Woden Skill Center style — white/zinc/slate neutral palette.
 * Clean two-column workspace layout with soft cards and subtle shadows.
 */
import { useCallback, useState, type ReactNode } from "react";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { type SkillFormValues } from "./GenericSkillForm";
import { SkillIdentityHeader } from "./SkillIdentityHeader";
import { SkillInputZone } from "./SkillInputZone";
import { SkillResultRenderer } from "./SkillResultRenderer";
import { RuntimePreviewPanel, buildMockPreview, getDefaultStatuses } from "./RuntimePreviewPanel";
import { ExecutionSummaryPanel, buildMockSummary } from "./ExecutionSummaryPanel";
import { WodenSection } from "../ui/woden-section";
import { getPreviewButtonLabel, getConfirmButtonLabel } from "./classifySkillPattern";
import { RuntimeConfirmationPanel } from "./RuntimeConfirmationPanel";
import { safeConfirmationMock, warningConfirmationMock } from "./runtimeConfirmationMock";
import { DependencyInstallConfirmationPanel } from "./DependencyInstallConfirmationPanel";
import {
  reviewRequiredInstallConfirmationMock,
  notRequiredInstallConfirmationMock,
  blockedInstallConfirmationMock,
} from "./dependencyInstallConfirmationMock";
import { RequirementReviewPanel } from "./RequirementReviewPanel";
import { createEmptyRuntimeRequirementReview } from "../../../shared/runtimeRequirementReview";
import type { RuntimeRequirementReview } from "../../../shared/runtimeRequirementReview";
import type { DependencyInstallConfirmation } from "../../../shared/dependencyInstallConfirmation";
import { createDependencyInstallConfirmationFromRequirementReview } from "../../../shared/dependencyInstallConfirmation";
import { RuntimeEnvironmentValidationPanel } from "./RuntimeEnvironmentValidationPanel";
import { createUnknownRuntimeEnvironmentValidation } from "../../../shared/runtimeEnvironmentValidation";
import { readyValidation, warningValidation } from "./runtimeEnvironmentValidationMock";
import { createPreviewPayloadFromSkill } from "./runtimePreviewPayloadMock";
import { RuntimeRequestDraftPanel } from "./RuntimeRequestDraftPanel";
import { safeDraft, warningDraft, blockedDraft, readOnlyDraft } from "./runtimeRequestDraftMock";
import { RuntimeExecutionCandidatePanel } from "./RuntimeExecutionCandidatePanel";
import { safeCandidate, blockedCandidate } from "./runtimeExecutionCandidateMock";
import { RuntimeGatePanel } from "./RuntimeGatePanel";
import { safeGateReview } from "./runtimeGateMock";
import { ControlledRuntimeHandoff } from "./ControlledRuntimeHandoff";
import { RuntimeStatusCheckCard } from "./RuntimeStatusCheckCard";
import { RuntimeFlowCompactCard } from "./RuntimeFlowCompactCard";
import { RuntimeRequestPlaceholderCard } from "./RuntimeRequestPlaceholderCard";
import { RuntimeStatusCard } from "./RuntimeStatusCard";
import { RuntimePipelineStatus } from "./RuntimePipelineStatus";
import { RuntimeRequestForm, type RuntimeRequestFormValues } from "./RuntimeRequestForm";
import {
  RuntimeGateReviewPanel,
  buildRuntimeGateReviewDraft,
  createMockGateReviewDraft,
} from "./RuntimeGateReviewPanel";
import type { RuntimeRequestDraft } from "../../../shared/runtimeRequestDraft";
import type { RuntimeGateReviewDraft } from "../../../shared/runtimeGateReviewStatus";
import { FolderOpen, Save } from "lucide-react";

// ── Types ───────────────────────────────────────────────────────────────────

export type SkillFlowStep = "input" | "preview" | "result" | "draft" | "candidate" | "gate" | "handoff" | "summary";

export interface SkillPatternRendererProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
  onSaveResult?: (content: string) => void;
}

// ── Shared Detail Layout (Woden Skill Center style) ─────────────────────────

interface DetailLayoutProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
  leftContent: ReactNode;
  rightTitle: string;
  rightContent: ReactNode;
}

/**
 * DetailLayout — clean two-column workspace with identity strip.
 * Visual: white bg, zinc borders, compact spacing, no dashed boxes.
 */
function DetailLayout({ skill, pattern, leftContent, rightTitle, rightContent }: DetailLayoutProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Identity strip (full width) */}
      <div className="shrink-0 border-b border-zinc-100 px-4 py-3">
        <SkillIdentityHeader skill={skill} pattern={pattern} />
      </div>

      {/* 2-column workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Input Workspace — 400px fixed */}
        <div className="w-[400px] shrink-0 space-y-3 overflow-y-auto border-r border-zinc-100 p-4">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            输入工作区
          </span>
          {leftContent}
        </div>

        {/* Right: Result / Runtime Flow Panel */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            {rightTitle}
          </span>
          {rightContent}
        </div>
      </div>
    </div>
  );
}

// ── Empty state placeholder ─────────────────────────────────────────────────

function EmptyRightPlaceholder({ text, subtext }: { text: string; subtext: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 py-16 text-center">
      <p className="text-sm text-zinc-400">{text}</p>
      <p className="mt-1 text-xs text-zinc-300">{subtext}</p>
    </div>
  );
}

// ── Action button group (back / proceed) ────────────────────────────────────

function BackButton({ onClick, label = "返回修改" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
    >
      {label}
    </button>
  );
}

function ProceedButton({
  onClick,
  label,
  disabled = false,
}: {
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
    >
      {label}
    </button>
  );
}

// ── Interactive skeleton ─────────────────────────────────────────────────────

interface InteractiveSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
  onSaveResult?: (content: string) => void;
}

function InteractiveSkeleton({ skill, pattern, onSaveResult }: InteractiveSkeletonProps) {
  const [step, setStep] = useState<SkillFlowStep>("input");
  const [preparingSummary, setPreparingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const handleSubmit = useCallback((_values: SkillFormValues) => {
    setPreparingSummary(true);
    setError(null);
    setTimeout(() => {
      setPreparingSummary(false);
      setResult("这是 AI 基于输入生成的结果预览。\n\n实际结果将在集成 AI 后生成。");
      setStep("result");
    }, 800);
  }, []);

  const handleSave = useCallback(() => {
    if (result && onSaveResult) {
      onSaveResult(result);
    }
  }, [result, onSaveResult]);

  const handleBack = useCallback(() => {
    setStep("input");
    setResult(null);
    setError(null);
  }, []);

  return (
    <DetailLayout
      skill={skill}
      pattern={pattern}
      leftContent={
        <SkillInputZone
          skill={skill}
          pattern={pattern}
          executing={preparingSummary}
          error={error}
          onSubmit={handleSubmit}
        />
      }
      rightTitle="结果预览"
      rightContent={
        step === "input" ? (
          <EmptyRightPlaceholder
            text="填写输入后点击「预览操作」"
            subtext="AI 结果将在此处显示"
          />
        ) : (
          step === "result" && result ? (
            <div className="space-y-3">
              <SkillResultRenderer
                content={result}
                loading={false}
                saved={false}
                onSave={handleSave}
              />
              <BackButton onClick={handleBack} />
            </div>
          ) : null
        )
      }
    />
  );
}

// ── File Pipeline skeleton — Skill Workspace layout ─────────────────────────
//
// Phase: Skill Runtime Preparation Workspace (v1)
// Replaces the old "preview page / backend form" with a clean two-column
// preparation workspace. This is NOT an execution result page.
//
// Left column:  Input configuration (file/folder) + Output save settings
// Right column: Runtime status checks + Flow diagram + Gate placeholder
//
// Renderer-only — mock states, no IPC, no real execution, no subprocess.

interface FilePipelineSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
}

/**
 * OutputSaveSettingsCard — lightweight output folder selector
 *
 * Rendered as a compact card in the left column. Shares the output filename
 * from the form (simplified — reuses the current values from the parent).
 */
function OutputSaveSettingsCard() {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 px-3 py-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          <Save size={12} />
          输出保存设置
        </span>
      </div>
      <div className="space-y-3 px-3 py-3">
        {/* Output folder selector */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-zinc-600">
            保存到
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              placeholder="未选择文件夹"
              className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-500 cursor-default"
              value=""
            />
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 transition-colors"
            >
              <FolderOpen size={12} />
              选择文件夹
            </button>
          </div>
        </div>

        {/* Note about filename reuse */}
        <p className="text-[10px] leading-relaxed text-zinc-400">
          执行完成后将输出到所选文件夹
        </p>
      </div>
    </div>
  );
}

function FilePipelineSkeleton({ skill, pattern }: FilePipelineSkeletonProps) {
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGateReview, setShowGateReview] = useState(false);
  const [reviewDraft, setReviewDraft] = useState<RuntimeGateReviewDraft | null>(null);

  const handleSubmit = useCallback((values: RuntimeRequestFormValues) => {
    setExecuting(true);
    setError(null);
    // Mock: simulate request generation
    setTimeout(() => {
      setExecuting(false);

      const skillName = skill.name;
      const skillCategory = (skill as any).category ?? "文件处理";

      // Create a RuntimeRequestDraft from the form values
      const requestDraft: RuntimeRequestDraft = {
        id: `draft-${Date.now()}`,
        skillId: skill.id,
        skillName,
        pattern: "file_pipeline",
        state: "draft",
        riskLevel: "safe",
        summary: values.additionalRequirements || "文件处理请求",
        inputs: [
          {
            id: "in-file",
            label: "输入文件",
            type: "file",
            value: values.inputPath,
            required: true,
          },
        ],
        outputs: [
          {
            id: "out-file",
            label: "输出文件",
            type: "file",
            target: values.outputDir,
            preview: values.outputFileName || "自动生成",
          },
        ],
        actions: [
          {
            id: "act-process",
            label: "处理文件",
            category: "generate",
            description: "读取输入文件并生成输出文件",
            riskLevel: "safe",
            enabled: true,
          },
        ],
        requiresConfirmation: false,
        readOnly: false,
        confirmationCompleted: false,
        environmentValidated: false,
        generatedAt: new Date().toISOString(),
      };

      const draft = buildRuntimeGateReviewDraft(requestDraft, skillName, skillCategory);
      setReviewDraft(draft);
      setShowGateReview(true);
    }, 600);
  }, [skill]);

  const handleBackFromGate = useCallback(() => {
    setShowGateReview(false);
    setReviewDraft(null);
    setError(null);
  }, []);

  // If Gate Review is active, show it (full-screen overlay within the skill section)
  if (showGateReview && reviewDraft) {
    return (
      <RuntimeGateReviewPanel
        reviewDraft={reviewDraft}
        onBack={handleBackFromGate}
      />
    );
  }

  // Default: show the two-column input/workspace layout
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Identity strip (full width) — NO action buttons */}
      <div className="shrink-0 border-b border-zinc-100 px-4 py-3">
        <SkillIdentityHeader skill={skill} pattern={pattern} hideActions />
      </div>

      {/* 2-column workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left column: Input configuration + Output save settings ── */}
        <div className="w-[400px] shrink-0 space-y-3 overflow-y-auto border-r border-zinc-100 p-4">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            输入配置
          </span>

          {/* Combined Runtime Request form — input, output, submit */}
          <RuntimeRequestForm
            onSubmit={handleSubmit}
            executing={executing}
            error={error}
          />
        </div>

        {/* ── Right column: Runtime status + pipeline + placeholder ── */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Runtime 准备
          </span>

          {/* Runtime 状态 — compact status indicators */}
          <RuntimeStatusCard />

          {/* Runtime pipeline 状态 — vertical stage list */}
          <RuntimePipelineStatus />

          {/* Gate 状态占位 — no execution results */}
          <RuntimeRequestPlaceholderCard />
        </div>
      </div>
    </div>
  );
}

/**
 * unknownValidation — shared default validation state for runtime pattern skeletons.
 */
const unknownValidation = createUnknownRuntimeEnvironmentValidation();

// ── Hybrid skeleton ─────────────────────────────────────────────────────────

interface HybridSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
}

function HybridSkeleton({ skill, pattern }: HybridSkeletonProps) {
  const [step, setStep] = useState<SkillFlowStep>("input");
  const [preparingSummary, setPreparingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<ReturnType<typeof buildMockPreview> | null>(null);
  const [summary, setSummary] = useState<ReturnType<typeof buildMockSummary> | null>(null);
  const [previewPayload, setPreviewPayload] = useState<ReturnType<typeof createPreviewPayloadFromSkill> | null>(null);
  const [draft, setDraft] = useState(safeDraft());

  const handleSubmit = useCallback((values: SkillFormValues) => {
    setPreparingSummary(true);
    setError(null);
    setTimeout(() => {
      setAiResult("AI 已分析输入内容，准备执行文件处理。\n\n解释结果将在此处显示。");
      setPreviewData(buildMockPreview(values));
      setPreviewPayload(createPreviewPayloadFromSkill(skill, pattern));
      setPreparingSummary(false);
      setStep("preview");
    }, 800);
  }, [skill, pattern]);

  const handleConfirm = useCallback(() => {
    if (!previewData) return;
    setPreparingSummary(true);
    setTimeout(() => {
      setPreparingSummary(false);
      setStep("draft");
    }, 300);
  }, [previewData]);

  const handleDraftProceed = useCallback(() => {
    if (!previewData) return;
    setStep("candidate");
  }, [previewData]);

  const handleCandidateProceed = useCallback(() => {
    if (!previewData) return;
    setStep("gate");
  }, [previewData]);

  const handleGateReviewComplete = useCallback(() => {
    if (!previewData) return;
    setStep("handoff");
  }, [previewData]);

  const handleHandoffComplete = useCallback(() => {
    if (!previewData) return;
    setPreparingSummary(true);
    setTimeout(() => {
      setSummary(buildMockSummary(previewData.outputFile, previewData.targetFolder));
      setPreparingSummary(false);
      setStep("summary");
    }, 600);
  }, [previewData]);

  const handleGateBack = useCallback(() => {
    setStep("candidate");
  }, []);

  return (
    <DetailLayout
      skill={skill}
      pattern={pattern}
      leftContent={
        <SkillInputZone
          skill={skill}
          pattern={pattern}
          executing={preparingSummary}
          error={error}
          onSubmit={handleSubmit}
        />
      }
      rightTitle="Runtime 流程"
      rightContent={
        <>
          {step === "input" && (
            <EmptyRightPlaceholder
              text="填写输入后点击「预览操作」"
              subtext="Runtime 流程将在此处显示"
            />
          )}

          {step === "preview" && aiResult && previewData && (
            <div className="space-y-4">
              <SkillResultRenderer content={aiResult} loading={false} />
              <RuntimePreviewPanel
                preview={previewData}
                payloadOverride={previewPayload ?? undefined}
                statuses={getDefaultStatuses()}
                showConfirmation={false}
              />
              <RuntimeEnvironmentValidationPanel
                validation={unknownValidation}
                skillContext={{ skillId: skill.id, skillName: skill.name, pattern }}
              />
              <RequirementReviewPanel
                review={createEmptyRuntimeRequirementReview()}
              />
              <DependencyInstallConfirmationPanel
                payload={reviewRequiredInstallConfirmationMock()}
              />
              <RuntimeConfirmationPanel
                payload={warningConfirmationMock()}
                confirming={preparingSummary}
                onConfirm={handleConfirm}
              />
              <BackButton onClick={() => { setStep("input"); setPreviewData(null); setAiResult(null); setError(null); }} />
            </div>
          )}

          {step === "draft" && (
            <div className="space-y-4">
              <RuntimeRequestDraftPanel draft={draft} />
              <div className="flex items-center justify-end gap-3">
                <BackButton onClick={() => { setStep("preview"); setError(null); }} />
                <ProceedButton onClick={handleDraftProceed} disabled={preparingSummary} label="进入 Runtime 候选阶段" />
              </div>
            </div>
          )}

          {step === "candidate" && (
            <div className="space-y-4">
              <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
              <div className="flex items-center justify-end gap-3">
                <BackButton onClick={() => { setStep("draft"); setError(null); }} label="返回候选" />
                <ProceedButton onClick={handleCandidateProceed} disabled={preparingSummary} label="进入 Runtime Gate 审查" />
              </div>
            </div>
          )}

          {step === "gate" && (
            <div className="space-y-4">
              <RuntimeGatePanel
                review={safeGateReview()}
                onProceed={handleGateReviewComplete}
                onBack={handleGateBack}
              />
              <div className="flex items-center justify-end gap-3">
                <BackButton onClick={handleGateBack} label="返回候选阶段" />
                <ProceedButton onClick={handleGateReviewComplete} disabled={preparingSummary} label="可进入后续 Runtime 阶段" />
              </div>
            </div>
          )}

          {step === "handoff" && (
            <ControlledRuntimeHandoff
              gateReview={safeGateReview()}
              onHandoffComplete={handleHandoffComplete}
              onBack={() => setStep("gate")}
            />
          )}

          {step === "summary" && summary && (
            <ExecutionSummaryPanel summary={summary} />
          )}
        </>
      }
    />
  );
}

// ── Launcher skeleton ───────────────────────────────────────────────────────

interface LauncherSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
}

function LauncherSkeleton({ skill, pattern }: LauncherSkeletonProps) {
  const [step, setStep] = useState<SkillFlowStep>("input");
  const [preparingSummary, setPreparingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewPayload, setPreviewPayload] = useState<ReturnType<typeof createPreviewPayloadFromSkill> | null>(null);
  const [draft, setDraft] = useState(safeDraft());

  const handleSubmit = useCallback((_values: SkillFormValues) => {
    setPreparingSummary(true);
    setError(null);
    setTimeout(() => {
      setPreviewPayload(createPreviewPayloadFromSkill(skill, pattern));
      setPreparingSummary(false);
      setStep("preview");
    }, 500);
  }, [skill, pattern]);

  const handleConfirm = useCallback(() => {
    setPreparingSummary(true);
    setTimeout(() => {
      setPreparingSummary(false);
      setStep("draft");
    }, 300);
  }, []);

  const handleDraftProceed = useCallback(() => {
    setStep("candidate");
  }, []);

  const handleCandidateProceed = useCallback(() => {
    setStep("gate");
  }, []);

  const handleGateReviewComplete = useCallback(() => {
    setStep("handoff");
  }, []);

  const handleHandoffComplete = useCallback(() => {
    setPreparingSummary(true);
    setTimeout(() => {
      setPreparingSummary(false);
      setStep("summary");
    }, 800);
  }, []);

  const handleGateBack = useCallback(() => {
    setStep("candidate");
  }, []);

  return (
    <DetailLayout
      skill={skill}
      pattern={pattern}
      leftContent={
        <SkillInputZone
          skill={skill}
          pattern={pattern}
          executing={preparingSummary}
          error={error}
          onSubmit={handleSubmit}
        />
      }
      rightTitle="Runtime 流程"
      rightContent={
        <>
          {step === "input" && (
            <EmptyRightPlaceholder
              text="填写输入后点击「预览操作」"
              subtext="Runtime 流程将在此处显示"
            />
          )}

          {step === "preview" && (
            <div className="space-y-4">
              <RuntimePreviewPanel
                preview={buildMockPreview({})}
                payloadOverride={previewPayload ?? undefined}
                statuses={getDefaultStatuses()}
                showConfirmation={false}
              />
              <RuntimeEnvironmentValidationPanel
                validation={unknownValidation}
                skillContext={{ skillId: skill.id, skillName: skill.name, pattern }}
              />
              <RequirementReviewPanel
                review={createEmptyRuntimeRequirementReview()}
              />
              <DependencyInstallConfirmationPanel
                payload={reviewRequiredInstallConfirmationMock()}
              />
              <RuntimeConfirmationPanel
                payload={safeConfirmationMock()}
                confirming={preparingSummary}
                onConfirm={handleConfirm}
              />
              <BackButton onClick={() => { setStep("input"); setError(null); }} />
            </div>
          )}

          {step === "draft" && (
            <div className="space-y-4">
              <RuntimeRequestDraftPanel draft={draft} />
              <div className="flex items-center justify-end gap-3">
                <BackButton onClick={() => { setStep("preview"); setError(null); }} />
                <ProceedButton onClick={handleDraftProceed} disabled={preparingSummary} label="进入 Runtime 候选阶段" />
              </div>
            </div>
          )}

          {step === "candidate" && (
            <div className="space-y-4">
              <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />
              <div className="flex items-center justify-end gap-3">
                <BackButton onClick={() => { setStep("draft"); setError(null); }} label="返回候选" />
                <ProceedButton onClick={handleCandidateProceed} disabled={preparingSummary} label="进入 Runtime Gate 审查" />
              </div>
            </div>
          )}

          {step === "gate" && (
            <div className="space-y-4">
              <RuntimeGatePanel
                review={safeGateReview()}
                onProceed={handleGateReviewComplete}
                onBack={handleGateBack}
              />
              <div className="flex items-center justify-end gap-3">
                <BackButton onClick={handleGateBack} label="返回候选阶段" />
                <ProceedButton onClick={handleGateReviewComplete} disabled={preparingSummary} label="可进入后续 Runtime 阶段" />
              </div>
            </div>
          )}

          {step === "handoff" && (
            <ControlledRuntimeHandoff
              gateReview={safeGateReview()}
              onHandoffComplete={handleHandoffComplete}
              onBack={() => setStep("gate")}
            />
          )}

          {step === "summary" && (
            <div className="space-y-4">
              <ExecutionSummaryPanel
                summary={buildMockSummary("launcher-output.log", "/workspace")}
                metadata={{
                  "操作": "已启动",
                  "退出码": "0",
                  "日志": "无错误",
                }}
              />
              <WodenSection title="模拟日志预览" bordered>
                <div className="rounded-lg bg-zinc-900 px-3 py-2 font-mono text-xs text-green-400">
                  <p>$ 启动环境...</p>
                  <p>$ 预检通过</p>
                  <p>$ 操作完成 (退出码 0)</p>
                </div>
              </WodenSection>
            </div>
          )}
        </>
      }
    />
  );
}

// ── Main Component ──────────────────────────────────────────────────────────

/**
 * SkillPatternRenderer — renders the appropriate UI skeleton
 * based on the Runtime Pattern classification.
 *
 * Opening a Skill is NOT Runtime execution.
 * Pattern only decides which UI skeleton to show.
 */
export function SkillPatternRenderer({ skill, pattern, onSaveResult }: SkillPatternRendererProps) {
  switch (pattern) {
    case "interactive":
      return <InteractiveSkeleton skill={skill} pattern={pattern} onSaveResult={onSaveResult} />;
    case "file_pipeline":
      return <FilePipelineSkeleton skill={skill} pattern={pattern} />;
    case "hybrid":
      return <HybridSkeleton skill={skill} pattern={pattern} />;
    case "launcher":
      return <LauncherSkeleton skill={skill} pattern={pattern} />;
    default:
      return <InteractiveSkeleton skill={skill} pattern="interactive" onSaveResult={onSaveResult} />;
  }
}