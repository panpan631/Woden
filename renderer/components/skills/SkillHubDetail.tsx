/**
 * Phase Skill-Hub-v1: Skill Hub Detail Panel
 *
 * Combines GenericSkillForm + SkillResultRenderer for end-to-end
 * Skill execution using AI pipeline.
 *
 * Flow:
 *   1. Load HubSkillDefinition from IPC
 *   2. Render dynamic form + Vault context selector
 *   3. Execute via skill:execute IPC → AIClient (with vault context)
 *   4. Display structured result
 *   5. Save result to Workspace conversation history
 *   6. Save result to Knowledge Vault (Phase Skill-Result-Vault-v0)
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { VaultItem } from "../../../shared/types";
import type { HubSkillDefinition, SkillExecuteResult } from "../../../shared/skills/types";
import { GenericSkillForm, type SkillFormValues } from "./GenericSkillForm";
import { SkillResultRenderer, type SkillResultMetadata } from "./SkillResultRenderer";
import { VaultContextSelector } from "./VaultContextSelector";
import { Button } from "../ui/button";

export interface SkillHubDetailProps {
  skillId: string;
  onBack: () => void;
  /** Called when user wants to save result to Workspace conversation */
  onSaveResult?: (skillName: string, content: string) => void;
  /** Called when user wants to save result to Knowledge Vault */
  onSaveToVault?: (skillName: string, category: string, content: string, inputSummary: string) => void;
}

export function SkillHubDetail({ skillId, onBack, onSaveResult, onSaveToVault }: SkillHubDetailProps) {
  const [skill, setSkill] = useState<HubSkillDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [executing, setExecuting] = useState(false);
  const [result, setResult] = useState<SkillExecuteResult | null>(null);
  const [executeError, setExecuteError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [savedToVault, setSavedToVault] = useState(false);
  const [savingToVault, setSavingToVault] = useState(false);
  const [vaultSaveError, setVaultSaveError] = useState<string | null>(null);
  const [vaultNoteIds, setVaultNoteIds] = useState<string[]>([]);
  /** Phase Skill-Result-Vault-v0: Track vault item IDs created from this result to prevent duplicate saves */
  const savedVaultItemIds = useRef<Set<string>>(new Set());
  /** Phase Skill-Result-Vault-v0: Track if we've already saved this result's content to prevent duplicates */
  const resultContentRef = useRef<string | null>(null);
  /** Phase Skill-Stabilize: Execution lock ref to prevent duplicate runs from rapid clicks */
  const executionLockRef = useRef(false);
  /** Phase Skill-Stabilize: Track if component is still mounted to prevent state updates after unmount */
  const mountedRef = useRef(true);
  /** Phase Skill-Stabilize: Ref guard to prevent duplicate vault saves from rapid clicks */
  const vaultSaveLockRef = useRef(false);
  const [lastFormValues, setLastFormValues] = useState<SkillFormValues | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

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

  // ── Execute skill ───────────────────────────────────────────────────────
  const handleExecute = useCallback(
    async (formValues: SkillFormValues) => {
      // Phase Skill-Stabilize: Ref-based lock prevents duplicate IPC calls from rapid clicks
      if (executionLockRef.current) return;
      executionLockRef.current = true;

      setExecuting(true);
      setExecuteError(null);
      setResult(null);
      setSaved(false);
      setSavedToVault(false);
      setSavingToVault(false);
      setVaultSaveError(null);
      savedVaultItemIds.current = new Set();
      resultContentRef.current = null;
      setLastFormValues(formValues);
      try {
        const res = await window.workspace.skills.execute(skillId, formValues, vaultNoteIds);
        // Phase Skill-Stabilize: Guard against state updates after unmount
        if (mountedRef.current) {
          setResult(res);
          setTimeout(() => {
            resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 150);
        }
      } catch (err) {
        if (mountedRef.current) {
          setExecuteError(err instanceof Error ? err.message : "执行失败");
        }
      } finally {
        if (mountedRef.current) {
          setExecuting(false);
        }
        executionLockRef.current = false;
      }
    },
    [skillId, vaultNoteIds],
  );

  // ── Save result to conversation ────────────────────────────────────────
  const handleSave = useCallback(() => {
    if (!result?.content || !skill) return;
    onSaveResult?.(skill.name, result.content);
    setSaved(true);
  }, [result, skill, onSaveResult]);

  // ── Save result to vault ───────────────────────────────────────────────
  const handleSaveToVault = useCallback(async () => {
    // Phase Skill-Stabilize: Ref-based lock prevents duplicate saves from rapid clicks
    if (vaultSaveLockRef.current) return;
    vaultSaveLockRef.current = true;

    if (!result?.content || !skill) {
      vaultSaveLockRef.current = false;
      return;
    }
    // Prevent save if already saved
    if (resultContentRef.current === result.content && savedVaultItemIds.current.size > 0) {
      vaultSaveLockRef.current = false;
      return;
    }
    // Prevent save while saving
    if (savingToVault) {
      vaultSaveLockRef.current = false;
      return;
    }
    // Prevent save of empty content
    if (!result.content.trim()) {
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
        extractedText: `<!-- sourceType: skill | sourceId: ${skill.id} | sourceTitle: ${skill.name} -->\n\n${result.content}`,
        sourcePath: undefined,
      });
      savedVaultItemIds.current.add(noteItem.id);
      resultContentRef.current = result.content;
      setSavedToVault(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "保存到知识库失败";
      setVaultSaveError(msg);
      setSavedToVault(false);
    } finally {
      setSavingToVault(false);
      vaultSaveLockRef.current = false;
    }
  }, [result, skill, savingToVault, result?.content]);
  // Note: result.content in deps is intentional — we want fresh content when result changes
  // but the ref comparison prevents duplicate saves.

  // ── Build metadata ──────────────────────────────────────────────────────
  const metadata: SkillResultMetadata | null = result && skill
    ? {
        skillId,
        skillName: skill.name,
        generatedAt: new Date().toISOString(),
        properties: {
          类别: skill.category,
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

      {/* Content: Vault Context + Form + Result */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Vault Context Selector */}
          <VaultContextSelector
            selectedIds={vaultNoteIds}
            onSelectionChange={(ids) => setVaultNoteIds(ids)}
          />

          {/* Form */}
          <GenericSkillForm
            skill={skill}
            executing={executing}
            error={executeError}
            onSubmit={handleExecute}
          />

          {/* Result */}
          <div ref={resultRef}>
            <SkillResultRenderer
              content={result?.content ?? null}
              metadata={metadata}
              loading={executing}
              error={result?.error ?? null}
              saved={saved}
              savedToVault={savedToVault}
              savingToVault={savingToVault}
              vaultSaveError={vaultSaveError}
              onRetry={() => {
                setExecuteError(null);
                setResult(null);
              }}
              onSave={handleSave}
              onSaveToVault={handleSaveToVault}
              executeScript={async ({ code, language }) => {
                return window.workspace.skills.executeScript(code, language);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}