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
 */
import { useCallback, useState } from "react";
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
import { reviewRequiredInstallConfirmationMock, notRequiredInstallConfirmationMock, blockedInstallConfirmationMock } from "./dependencyInstallConfirmationMock";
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

// ── Types ───────────────────────────────────────────────────────────────────

export type SkillFlowStep = "input" | "preview" | "result" | "draft" | "candidate" | "gate" | "handoff" | "summary";

export interface SkillPatternRendererProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
  onSaveResult?: (content: string) => void;
}

// ── Pattern skeletons ───────────────────────────────────────────────────────

interface InteractiveSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
  onSaveResult?: (content: string) => void;
}

/** interactive: text input / prompt → AI result preview → save result */
function InteractiveSkeleton({ skill, pattern, onSaveResult }: InteractiveSkeletonProps) {
  const [step, setStep] = useState<SkillFlowStep>("input");
  const [preparingSummary, setPreparingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const handleSubmit = useCallback((_values: SkillFormValues) => {
    setPreparingSummary(true);
    setError(null);
    // Mock: simulate AI processing delay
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

  return (
    <div className="space-y-4">
      <SkillIdentityHeader skill={skill} pattern={pattern} />

      {step === "input" && (
        <SkillInputZone
          skill={skill}
          pattern={pattern}
          executing={preparingSummary}
          error={error}
          onSubmit={handleSubmit}
        />
      )}

      {step === "result" && (
        <>
          <SkillResultRenderer
            content={result}
            loading={false}
            saved={false}
            onSave={handleSave}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setStep("input"); setResult(null); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回修改
            </button>
          </div>
        </>
      )}
    </div>
  );
}

interface FilePipelineSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
}

/** file_pipeline: file/folder input → Runtime Preview → Environment Validation → Confirmation → Runtime Request Draft → Summary */
function FilePipelineSkeleton({ skill, pattern }: FilePipelineSkeletonProps) {
  const [step, setStep] = useState<SkillFlowStep>("input");
  const [preparingSummary, setPreparingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<ReturnType<typeof buildMockPreview> | null>(null);
  const [summary, setSummary] = useState<ReturnType<typeof buildMockSummary> | null>(null);
  const [previewPayload, setPreviewPayload] = useState<ReturnType<typeof createPreviewPayloadFromSkill> | null>(null);
  const [draft, setDraft] = useState(safeDraft());

  const handleSubmit = useCallback((values: SkillFormValues) => {
    setPreparingSummary(true);
    setError(null);
    // Build mock preview from form values
    setTimeout(() => {
      setPreviewData(buildMockPreview(values));
      setPreviewPayload(createPreviewPayloadFromSkill(skill, pattern));
      setPreparingSummary(false);
      setStep("preview");
    }, 400);
  }, [skill, pattern]);

  const handleConfirm = useCallback(() => {
    if (!previewData) return;
    setPreparingSummary(true);
    // Transition to Runtime Request Draft after confirmation (not directly to summary)
    setTimeout(() => {
      setPreparingSummary(false);
      setStep("draft");
    }, 300);
  }, [previewData]);

  const handleDraftProceed = useCallback(() => {
    if (!previewData) return;
    // Proceed from draft to candidate (mock evaluation)
    setStep("candidate");
  }, [previewData]);

  const handleCandidateProceed = useCallback(() => {
    if (!previewData) return;
    // Proceed from candidate to gate review
    setStep("gate");
  }, [previewData]);

  const handleGateReviewComplete = useCallback(() => {
    if (!previewData) return;
    // Proceed from gate to handoff (controlled Runtime execution handoff)
    setStep("handoff");
  }, [previewData]);

  const handleHandoffComplete = useCallback(() => {
    if (!previewData) return;
    setPreparingSummary(true);
    // Proceed from handoff to summary (mock preparation)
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
    <div className="space-y-4">
      <SkillIdentityHeader skill={skill} pattern={pattern} />

      {step === "input" && (
        <SkillInputZone
          skill={skill}
          pattern={pattern}
          executing={preparingSummary}
          error={error}
          onSubmit={handleSubmit}
        />
      )}

      {step === "preview" && previewData && (
        <div className="space-y-4">
          {/* Runtime Preview Payload — preview data */}
          <RuntimePreviewPanel
            preview={previewData}
            payloadOverride={previewPayload ?? undefined}
            statuses={getDefaultStatuses()}
            showConfirmation={false}
          />

          {/* Runtime Environment Validation — interactive precheck */}
          <RuntimeEnvironmentValidationPanel
            validation={unknownValidation}
            skillContext={{ skillId: skill.id, skillName: skill.name, pattern }}
          />

          {/* Requirement Review — shows missing capabilities / dependency guidance */}
          <RequirementReviewPanel
            review={createEmptyRuntimeRequirementReview()}
          />

          {/* Dependency Install Confirmation — approval for install candidates */}
          <DependencyInstallConfirmationPanel
            payload={reviewRequiredInstallConfirmationMock()}
          />

          {/* Runtime Confirmation — standardized confirmation protocol */}
          <RuntimeConfirmationPanel
            payload={warningConfirmationMock()}
            confirming={preparingSummary}
            onConfirm={handleConfirm}
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setStep("input"); setPreviewData(null); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回修改
            </button>
          </div>
        </div>
      )}

      {/* Runtime Request Draft — after confirmation, before candidate */}
      {step === "draft" && (
        <div className="space-y-4">
          <RuntimeRequestDraftPanel draft={draft} />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => { setStep("preview"); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回确认
            </button>
            <button
              type="button"
              onClick={handleDraftProceed}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              进入 Runtime 候选阶段
            </button>
          </div>
        </div>
      )}

      {/* Runtime Execution Candidate — after draft, before gate */}
      {step === "candidate" && (
        <div className="space-y-4">
          <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => { setStep("draft"); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回候选
            </button>
            <button
              type="button"
              onClick={handleCandidateProceed}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              进入 Runtime Gate 审查
            </button>
          </div>
        </div>
      )}

      {/* Runtime Gate — after candidate, before handoff */}
      {step === "gate" && (
        <div className="space-y-4">
          <RuntimeGatePanel
            review={safeGateReview()}
            onProceed={handleGateReviewComplete}
            onBack={handleGateBack}
          />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleGateBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回候选阶段
            </button>
            <button
              type="button"
              onClick={handleGateReviewComplete}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              可进入后续 Runtime 阶段
            </button>
          </div>
        </div>
      )}

      {/* Controlled Runtime Handoff — after gate, before summary */}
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
    </div>
  );
}

/**
 * unknownValidation — shared default validation state for runtime pattern skeletons.
 * Display-only — no real detection; uses safe placeholder wording.
 */
const unknownValidation = createUnknownRuntimeEnvironmentValidation();

interface HybridSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
}

/** hybrid: file/knowledge + instruction → AI interpretation → Runtime Preview → Environment Validation → Confirmation → Runtime Request Draft → Output */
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
    // Mock: AI interpretation followed by Runtime Preview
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
    // Transition to Runtime Request Draft after confirmation
    setTimeout(() => {
      setPreparingSummary(false);
      setStep("draft");
    }, 300);
  }, [previewData]);

  const handleDraftProceed = useCallback(() => {
    if (!previewData) return;
    // Proceed from draft to candidate (mock evaluation)
    setStep("candidate");
  }, [previewData]);

  const handleCandidateProceed = useCallback(() => {
    if (!previewData) return;
    // Proceed from candidate to gate review
    setStep("gate");
  }, [previewData]);

  const handleGateReviewComplete = useCallback(() => {
    if (!previewData) return;
    // Proceed from gate to handoff (controlled Runtime execution handoff)
    setStep("handoff");
  }, [previewData]);

  const handleHandoffComplete = useCallback(() => {
    if (!previewData) return;
    setPreparingSummary(true);
    // Proceed from handoff to summary (mock preparation)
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
    <div className="space-y-4">
      <SkillIdentityHeader skill={skill} pattern={pattern} />

      {step === "input" && (
        <SkillInputZone
          skill={skill}
          pattern={pattern}
          executing={preparingSummary}
          error={error}
          onSubmit={handleSubmit}
        />
      )}

      {step === "preview" && aiResult && previewData && (
        <div className="space-y-4">
          {/* AI interpretation result */}
          <SkillResultRenderer
            content={aiResult}
            loading={false}
          />

          {/* Runtime Preview Payload */}
          <RuntimePreviewPanel
            preview={previewData}
            payloadOverride={previewPayload ?? undefined}
            statuses={getDefaultStatuses()}
            showConfirmation={false}
          />

          {/* Runtime Environment Validation — interactive precheck */}
          <RuntimeEnvironmentValidationPanel
            validation={unknownValidation}
            skillContext={{ skillId: skill.id, skillName: skill.name, pattern }}
          />

          {/* Requirement Review — shows missing capabilities / dependency guidance */}
          <RequirementReviewPanel
            review={createEmptyRuntimeRequirementReview()}
          />

          {/* Dependency Install Confirmation — approval for install candidates */}
          <DependencyInstallConfirmationPanel
            payload={reviewRequiredInstallConfirmationMock()}
          />

          {/* Runtime Confirmation — standardized confirmation protocol */}
          <RuntimeConfirmationPanel
            payload={warningConfirmationMock()}
            confirming={preparingSummary}
            onConfirm={handleConfirm}
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setStep("input"); setPreviewData(null); setAiResult(null); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回修改
            </button>
          </div>
        </div>
      )}

      {/* Runtime Request Draft — after confirmation, before candidate */}
      {step === "draft" && (
        <div className="space-y-4">
          <RuntimeRequestDraftPanel draft={draft} />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => { setStep("preview"); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回确认
            </button>
            <button
              type="button"
              onClick={handleDraftProceed}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              进入 Runtime 候选阶段
            </button>
          </div>
        </div>
      )}

      {/* Runtime Execution Candidate — after draft, before gate */}
      {step === "candidate" && (
        <div className="space-y-4">
          <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => { setStep("draft"); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回候选
            </button>
            <button
              type="button"
              onClick={handleCandidateProceed}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              进入 Runtime Gate 审查
            </button>
          </div>
        </div>
      )}

      {/* Runtime Gate — after candidate, before handoff */}
      {step === "gate" && (
        <div className="space-y-4">
          <RuntimeGatePanel
            review={safeGateReview()}
            onProceed={handleGateReviewComplete}
            onBack={handleGateBack}
          />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleGateBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回候选阶段
            </button>
            <button
              type="button"
              onClick={handleGateReviewComplete}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              可进入后续 Runtime 阶段
            </button>
          </div>
        </div>
      )}

      {/* Controlled Runtime Handoff — after gate, before summary */}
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
    </div>
  );
}

interface LauncherSkeletonProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
}

/** launcher: status card → environment precheck → Preview → Confirmation → Runtime Request Draft → Log/Result */
function LauncherSkeleton({ skill, pattern }: LauncherSkeletonProps) {
  const [step, setStep] = useState<SkillFlowStep>("input");
  const [preparingSummary, setPreparingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewPayload, setPreviewPayload] = useState<ReturnType<typeof createPreviewPayloadFromSkill> | null>(null);
  const [draft, setDraft] = useState(safeDraft());

  const handleSubmit = useCallback((_values: SkillFormValues) => {
    setPreparingSummary(true);
    setError(null);
    // Mock: simulate launch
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
    // Proceed from draft to candidate (mock evaluation)
    setStep("candidate");
  }, []);

  const handleCandidateProceed = useCallback(() => {
    // Proceed from candidate to gate review
    setStep("gate");
  }, []);

  const handleGateReviewComplete = useCallback(() => {
    // Proceed from gate to handoff (controlled Runtime execution handoff)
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
    <div className="space-y-4">
      <SkillIdentityHeader skill={skill} pattern={pattern} />

      {step === "input" && (
        <SkillInputZone
          skill={skill}
          pattern={pattern}
          executing={preparingSummary}
          error={error}
          onSubmit={handleSubmit}
        />
      )}

      {step === "preview" && (
        <div className="space-y-4">
          {/* Runtime Preview for launcher */}
          <RuntimePreviewPanel
            preview={buildMockPreview({})}
            payloadOverride={previewPayload ?? undefined}
            statuses={getDefaultStatuses()}
            showConfirmation={false}
          />

          {/* Runtime Environment Validation — interactive precheck */}
          <RuntimeEnvironmentValidationPanel
            validation={unknownValidation}
            skillContext={{ skillId: skill.id, skillName: skill.name, pattern }}
          />

          {/* Requirement Review — shows missing capabilities / dependency guidance */}
          <RequirementReviewPanel
            review={createEmptyRuntimeRequirementReview()}
          />

          {/* Dependency Install Confirmation — approval for install candidates */}
          <DependencyInstallConfirmationPanel
            payload={reviewRequiredInstallConfirmationMock()}
          />

          {/* Runtime Confirmation — standardized confirmation protocol */}
          <RuntimeConfirmationPanel
            payload={safeConfirmationMock()}
            confirming={preparingSummary}
            onConfirm={handleConfirm}
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setStep("input"); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回修改
            </button>
          </div>
        </div>
      )}

      {/* Runtime Request Draft — after confirmation, before candidate */}
      {step === "draft" && (
        <div className="space-y-4">
          <RuntimeRequestDraftPanel draft={draft} />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => { setStep("preview"); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回确认
            </button>
            <button
              type="button"
              onClick={handleDraftProceed}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              进入 Runtime 候选阶段
            </button>
          </div>
        </div>
      )}

      {/* Runtime Execution Candidate — after draft, before gate */}
      {step === "candidate" && (
        <div className="space-y-4">
          <RuntimeExecutionCandidatePanel candidate={safeCandidate()} />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => { setStep("draft"); setError(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回候选
            </button>
            <button
              type="button"
              onClick={handleCandidateProceed}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              进入 Runtime Gate 审查
            </button>
          </div>
        </div>
      )}

      {/* Runtime Gate — after candidate, before handoff */}
      {step === "gate" && (
        <div className="space-y-4">
          <RuntimeGatePanel
            review={safeGateReview()}
            onProceed={handleGateReviewComplete}
            onBack={handleGateBack}
          />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleGateBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回候选阶段
            </button>
            <button
              type="button"
              onClick={handleGateReviewComplete}
              disabled={preparingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              可进入后续 Runtime 阶段
            </button>
          </div>
        </div>
      )}

      {/* Controlled Runtime Handoff — after gate, before summary */}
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
          {/* Mock log output */}
          <WodenSection title="模拟日志预览" bordered>
            <div className="rounded-lg bg-zinc-900 px-3 py-2 font-mono text-xs text-green-400">
              <p>$ 启动环境...</p>
              <p>$ 预检通过</p>
              <p>$ 操作完成 (退出码 0)</p>
            </div>
          </WodenSection>
        </div>
      )}
    </div>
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
      // Safety fallback — should never happen
      return <InteractiveSkeleton skill={skill} pattern="interactive" onSaveResult={onSaveResult} />;
  }
}