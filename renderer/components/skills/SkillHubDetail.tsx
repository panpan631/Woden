/**
 * Phase Skill-Runtime-Preview-Flow-v0
 *
 * Transform Skill internal pages from:
 *   simple form + generate button
 * into:
 *   Input → Runtime Preview → Confirmation → Summary flow.
 *
 * Flow:
 *   1. Load HubSkillDefinition from IPC
 *   2. Render dynamic form + Vault context selector
 *   3. [预览操作] → show Runtime Preview panel (mock, no execution)
 *   4. [确认执行] → show mock Execution Summary panel
 *   5. Result can be saved to Workspace conversation / Knowledge Vault
 *
 * Renderer-only UI — no real Runtime execution, no IPC execution.
 * Future Phase 2.1 Runtime Environment Validation will supply real data.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { VaultItem } from "../../../shared/types";
import type { HubSkillDefinition, SkillExecuteResult } from "../../../shared/skills/types";
import { GenericSkillForm, type SkillFormValues } from "./GenericSkillForm";
import { RuntimePreviewPanel, buildMockPreview, getDefaultStatuses } from "./RuntimePreviewPanel";
import { ExecutionSummaryPanel, buildMockSummary } from "./ExecutionSummaryPanel";
import type { RuntimePreviewData } from "./RuntimePreviewPanel";
import type { ExecutionSummaryData } from "./ExecutionSummaryPanel";
import { VaultContextSelector } from "./VaultContextSelector";
import { SkillResultRenderer, type SkillResultMetadata } from "./SkillResultRenderer";
import { Button } from "../ui/button";

export interface SkillHubDetailProps {
  skillId: string;
  onBack: () => void;
  /** Called when user wants to save result to Workspace conversation */
  onSaveResult?: (skillName: string, content: string) => void;
  /** Called when user wants to save result to Knowledge Vault */
  onSaveToVault?: (skillName: string, category: string, content: string, inputSummary: string) => void;
}

// ── Flow step enum ──────────────────────────────────────────────────────────

type FlowStep = "input" | "preview" | "summary";

export function SkillHubDetail({ skillId, onBack, onSaveResult, onSaveToVault }: SkillHubDetailProps) {
  const [skill, setSkill] = useState<HubSkillDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [flowStep, setFlowStep] = useState<FlowStep>("input");
  const [previewData, setPreviewData] = useState<RuntimePreviewData | null>(null);
  const [summaryData, setSummaryData] = useState<ExecutionSummaryData | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedToVault, setSavedToVault] = useState(false);
  const [savingToVault, setSavingToVault] = useState(false);
  const [vaultSaveError, setVaultSaveError] = useState<string | null>(null);
  const [vaultNoteIds, setVaultNoteIds] = useState<string[]>([]);
  /** Track vault item IDs created from this result to prevent duplicate saves */
  const savedVaultItemIds = useRef<Set<string>>(new Set());
  /** Track if we've already saved this result's content to prevent duplicates */
  const resultContentRef = useRef<string | null>(null);
  /** Track if component is still mounted to prevent state updates after unmount */
  const mountedRef = useRef(true);
  /** Ref guard to prevent duplicate vault saves from rapid clicks */
  const vaultSaveLockRef = useRef(false);
  const [lastFormValues, setLastFormValues] = useState<SkillFormValues | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // ── Load skill definition ─────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await window.workspace.skills.getHubDefinition(skillId);
        if (!data) {
          setLoadError("技能定义未找到");
        } else {
          setSkill(data);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "加载技能失败");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [skillId]);

  // ── Build input summary from form values ──────────────────────────────
  function buildInputSummary(formValues: SkillFormValues): string {
    const parts: string[] = [];
    if (formValues.topic) parts.push(`主题: ${formValues.topic}`);
    if (formValues.context) parts.push(`上下文: ${formValues.context}`);
    if (formValues.keywords) parts.push(`关键词: ${formValues.keywords}`);
    if (formValues.detail && formValues.detail !== formValues.topic) {
      parts.push(`详细描述: ${formValues.detail}`);
    }
    return parts.join("; ") || "表单输入";
  }

  // ── Step 1: Form submit → show preview ────────────────────────────────
  const handlePreview = useCallback(
    (formValues: SkillFormValues) => {
      setLastFormValues(formValues);
      const mockPreview = buildMockPreview(formValues);
      setPreviewData(mockPreview);
      setFlowStep("preview");
      setSaved(false);
      setSavedToVault(false);
      setSavingToVault(false);
      setVaultSaveError(null);
      savedVaultItemIds.current = new Set();
      resultContentRef.current = null;
    },
    [],
  );

  // ── Step 2: Confirm execution → show summary ──────────────────────────
  const handleConfirm = useCallback(() => {
    setConfirming(true);
    // Simulate brief execution delay
    setTimeout(() => {
      if (!mountedRef.current) return;
      const summary = buildMockSummary(
        previewData?.outputFile ?? "merged_output.txt",
        previewData?.targetFolder ?? "C:/example/txt/",
      );
      setSummaryData(summary);
      setFlowStep("summary");
      setConfirming(false);
      setTimeout(() => {
        summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }, 600);
  }, [previewData]);

  // ── Back to input ─────────────────────────────────────────────────────
  const handleBackToInput = useCallback(() => {
    setFlowStep("input");
    setPreviewData(null);
    setSummaryData(null);
    setSaved(false);
    setSavedToVault(false);
  }, []);

  // ── Save result to conversation ────────────────────────────────────────
  const handleSave = useCallback(() => {
    if (!skill) return;
    const content = buildSummaryContent();
    onSaveResult?.(skill.name, content);
    setSaved(true);
  }, [skill, onSaveResult, previewData, summaryData]);

  // ── Save result to vault ───────────────────────────────────────────────
  const handleSaveToVault = useCallback(async () => {
    if (vaultSaveLockRef.current) return;
    vaultSaveLockRef.current = true;

    if (!skill || !summaryData) {
      vaultSaveLockRef.current = false;
      return;
    }
    if (resultContentRef.current && savedVaultItemIds.current.size > 0) {
      vaultSaveLockRef.current = false;
      return;
    }
    if (savingToVault) {
      vaultSaveLockRef.current = false;
      return;
    }

    const content = buildSummaryContent();
    if (!content.trim()) {
      vaultSaveLockRef.current = false;
      return;
    }

    setSavingToVault(true);
    setVaultSaveError(null);
    try {
      const noteItem = await window.workspace.vaultCreate({
        title: `Skill result: ${skill.name}`,
        type: "note",
        pathOrUrl: "",
        tags: ["skill", skill.id],
        extractedText: `<!-- sourceType: skill | sourceId: ${skill.id} | sourceTitle: ${skill.name} -->\n\n${content}`,
        sourcePath: undefined,
      });
      savedVaultItemIds.current.add(noteItem.id);
      resultContentRef.current = content;
      setSavedToVault(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "保存到知识库失败";
      setVaultSaveError(msg);
      setSavedToVault(false);
    } finally {
      setSavingToVault(false);
      vaultSaveLockRef.current = false;
    }
  }, [skill, summaryData, savingToVault]);

  // ── Build summary content string ────────────────────────────────────────
  function buildSummaryContent(): string {
    if (!summaryData) return "";
    const lines = [
      `# 执行结果`,
      ``,
      `- 已读取：${summaryData.filesRead} 个文件`,
      `- 输出文件：${summaryData.outputFile}`,
      `- 保存位置：${summaryData.saveLocation}`,
      `- 执行耗时：${summaryData.duration}`,
      ``,
      `## 执行详情`,
      ``,
      `目标文件夹：${previewData?.targetFolder ?? "N/A"}`,
      `文件类型：${previewData?.fileTypes ?? "N/A"}`,
      `执行方式：${previewData?.executionMethod ?? "N/A"}`,
      `风险等级：${previewData?.riskLevel ?? "N/A"}`,
    ];
    if (lastFormValues) {
      lines.push(``, `## 输入参数`, ``);
      for (const [key, value] of Object.entries(lastFormValues)) {
        if (value) lines.push(`- ${key}: ${value}`);
      }
    }
    return lines.join("\n");
  }

  // ── Build metadata ──────────────────────────────────────────────────────
  const metadata: SkillResultMetadata | null = skill && summaryData
    ? {
        skillId,
        skillName: skill.name,
        generatedAt: new Date().toISOString(),
        properties: {
          类别: skill.category,
          执行耗时: summaryData.duration,
          已读取文件: `${summaryData.filesRead} 个`,
          ...(vaultNoteIds.length > 0 ? { 知识库引用: `${vaultNoteIds.length} 条笔记` } : {}),
        },
      }
    : null;

  // ── Loading state ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-3 border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-4">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
            <ArrowLeft size={14} />
            返回
          </Button>
          <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            加载中…
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center text-sm" style={{ color: "var(--text-secondary)" }}>
          正在加载技能配置…
        </div>
      </div>
    );
  }

  // ── Error loading skill ─────────────────────────────────────────────────
  if (loadError || !skill) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-3 border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-4">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
            <ArrowLeft size={14} />
            返回
          </Button>
          <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            错误
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center text-sm text-red-600">
          {loadError ?? "技能未找到"}
        </div>
      </div>
    );
  }

  // ── Main view ───────────────────────────────────────────────────────────
  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
            <ArrowLeft size={14} />
            返回
          </Button>
          <div>
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {skill.name}
            </h2>
            <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {skill.category}
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Vault Context Selector — visible in input step */}
          {flowStep === "input" && (
            <VaultContextSelector
              selectedIds={vaultNoteIds}
              onSelectionChange={(ids) => setVaultNoteIds(ids)}
            />
          )}

          {/* Step 1: Input Form */}
          {flowStep === "input" && (
            <GenericSkillForm
              skill={skill}
              executing={false}
              error={null}
              onSubmit={handlePreview}
            />
          )}

          {/* Step 2: Runtime Preview */}
          {flowStep === "preview" && previewData && (
            <div className="space-y-4">
              {/* Back to input hint */}
              <button
                onClick={handleBackToInput}
                className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ArrowLeft size={12} />
                返回修改输入
              </button>

              <RuntimePreviewPanel
                preview={previewData}
                statuses={getDefaultStatuses()}
                showConfirmation
                confirming={confirming}
                onConfirm={handleConfirm}
              />
            </div>
          )}

          {/* Step 3: Execution Summary */}
          {flowStep === "summary" && summaryData && (
            <div ref={summaryRef} className="space-y-4">
              {/* Back to input hint */}
              <button
                onClick={handleBackToInput}
                className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ArrowLeft size={12} />
                返回重新执行
              </button>

              <ExecutionSummaryPanel
                summary={summaryData}
                metadata={{
                  "目标文件夹": previewData?.targetFolder ?? "N/A",
                  "风险等级": previewData?.riskLevel ?? "N/A",
                  "技能版本": skill.version,
                }}
              />

              {/* Save / Result section */}
              <SkillResultRenderer
                content={buildSummaryContent()}
                metadata={metadata}
                loading={false}
                error={null}
                saved={saved}
                savedToVault={savedToVault}
                savingToVault={savingToVault}
                vaultSaveError={vaultSaveError}
                onRetry={handleBackToInput}
                onSave={handleSave}
                onSaveToVault={handleSaveToVault}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}