/**
 * SkillHubDetail — Skill detail viewer with pattern-aware UI skeleton
 *
 * Uses SkillRuntimePattern to decide which UI skeleton to render:
 * - interactive:    text input / prompt → AI result preview → save result
 * - file_pipeline:  file/folder input → Runtime Preview → Confirmation → Summary
 * - hybrid:         file/knowledge + instruction → AI interpretation → Runtime Preview → Output
 * - launcher:       status card → environment precheck → Confirmation → Log/Result
 *
 * Renderer-only — no IPC, no Runtime execution.
 * Pattern only decides which UI skeleton to show.
 * Opening a Skill is NOT Runtime execution.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { VaultItem } from "../../../shared/types";
import type { HubSkillDefinition, SkillExecuteResult } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { classifyHubSkill } from "./classifySkillPattern";
import { SkillPatternRenderer } from "./SkillPatternRenderer";
import type { SkillFormValues } from "./GenericSkillForm";
import type { SkillResultMetadata } from "./SkillResultRenderer";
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
  const [pattern, setPattern] = useState<SkillRuntimePattern | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** Track if component is still mounted to prevent state updates after unmount */
  const mountedRef = useRef(true);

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
          // Classify the pattern — opening a Skill is NOT Runtime execution.
          // Pattern only decides which UI skeleton to show.
          setPattern(classifyHubSkill(data));
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "加载技能失败");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [skillId]);

  // ── Handle saving result ─────────────────────────────────────────────────
  const handleSaveResult = useCallback(
    (content: string) => {
      if (skill) {
        onSaveResult?.(skill.name, content);
      }
    },
    [skill, onSaveResult],
  );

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
  if (loadError || !skill || !pattern) {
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

  // ── Main view — pattern-aware UI skeleton ─────────────────────────────────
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

      {/* Content — renders pattern-specific UI skeleton */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl">
          <SkillPatternRenderer
            skill={skill}
            pattern={pattern}
            onSaveResult={handleSaveResult}
          />
        </div>
      </div>
    </div>
  );
}