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
 *
 * Visual: Woden Skill Center — white/zinc/slate neutral palette.
 * Clean toolbar, minimal borders, compact spacing.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { classifyHubSkill } from "./classifySkillPattern";
import { SkillPatternRenderer } from "./SkillPatternRenderer";

export interface SkillHubDetailProps {
  skillId: string;
  /** Optional pre-loaded skill object. If provided, used as source of truth
   *  instead of fetching via skillId. Preserves runtimeExecutor/runtimePattern
   *  from the caller's SkillDefinition. */
  skill?: HubSkillDefinition;
  onBack: () => void;
  /** Called when user wants to save result to Workspace conversation */
  onSaveResult?: (skillName: string, content: string) => void;
  /** Called when user wants to save result to Knowledge Vault */
  onSaveToVault?: (skillName: string, category: string, content: string, inputSummary: string) => void;
}

export function SkillHubDetail({ skillId, skill: skillProp, onBack, onSaveResult, onSaveToVault }: SkillHubDetailProps) {
  const [skill, setSkill] = useState<HubSkillDefinition | null>(skillProp ?? null);
  const [pattern, setPattern] = useState<SkillRuntimePattern | null>(skillProp ? classifyHubSkill(skillProp) : null);
  const [loading, setLoading] = useState(!skillProp);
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

  // ── Load skill definition (only when skill prop is not provided) ────────
  useEffect(() => {
    if (skillProp) {
      // Full skill object provided — no need to fetch
      return;
    }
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
  }, [skillId, skillProp]);

  // ── Handle saving result ─────────────────────────────────────────────────
  const handleSaveResult = useCallback(
    (content: string) => {
      if (skill) {
        onSaveResult?.(skill.name, content);
      }
    },
    [skill, onSaveResult],
  );

  // ── Loading state (Woden style) ─────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex h-full flex-col bg-white">
        <div className="flex shrink-0 items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            <ArrowLeft size={14} />
            返回
          </button>
          <span className="text-xs font-semibold text-zinc-400">
            加载中…
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-300">
          正在加载技能配置…
        </div>
      </div>
    );
  }

  // ── Error loading skill (Woden style) ──────────────────────────────────
  if (loadError || !skill || !pattern) {
    return (
      <div className="flex h-full flex-col bg-white">
        <div className="flex shrink-0 items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            <ArrowLeft size={14} />
            返回
          </button>
          <span className="text-xs font-semibold text-red-500">
            错误
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center text-sm text-red-400">
          {loadError ?? "技能未找到"}
        </div>
      </div>
    );
  }

  // ── Main view — pattern-aware UI skeleton ─────────────────────────────────
  return (
    <div className="flex h-full flex-col bg-white">
      {/* Minimal toolbar — no border-b, identity strip provides visual separation */}
      <div className="flex shrink-0 items-center px-4 py-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
        >
          <ArrowLeft size={14} />
          返回
        </button>
        <div className="ml-auto" />
      </div>

      {/* Content — renders pattern-specific UI skeleton */}
      <div className="flex-1 overflow-hidden">
        {console.log(
          "[SkillHubDetail]",
          skill.id,
          skill.name,
          skill.runtimeExecutor,
          skill.runtimePattern
        )}
        <SkillPatternRenderer
          skill={skill}
          pattern={pattern}
          onSaveResult={handleSaveResult}
        />
      </div>
    </div>
  );
}