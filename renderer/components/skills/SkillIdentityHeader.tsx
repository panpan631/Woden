/**
 * SkillIdentityHeader — Reusable top identity area for Skill detail pages
 *
 * Displays:
 * - Skill icon + name
 * - Category + version
 * - Runtime Pattern badge (Chinese label)
 * - Brief description
 *
 * Renderer-only — no IPC, no Runtime execution.
 */
import { Lightbulb } from "lucide-react";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { getPatternChineseLabel } from "../../../shared/skillRuntimePattern";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import { WodenCard } from "../ui/woden-card";

export interface SkillIdentityHeaderProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
}

/** Mapping from pattern to badge color class */
function patternBadgeClass(pattern: SkillRuntimePattern): string {
  switch (pattern) {
    case "interactive":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "file_pipeline":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "hybrid":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "launcher":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
}

export function SkillIdentityHeader({ skill, pattern }: SkillIdentityHeaderProps) {
  return (
    <WodenCard compact>
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
          <Lightbulb size={18} className="text-zinc-600" />
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {skill.name}
            </h2>
            <span
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${patternBadgeClass(pattern)}`}
            >
              {getPatternChineseLabel(pattern)}
            </span>
          </div>

          <div className="mt-0.5 flex items-center gap-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
            <span>{skill.category}</span>
            <span aria-hidden="true">·</span>
            <span>v{skill.version}</span>
          </div>

          {skill.description && (
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {skill.description}
            </p>
          )}
        </div>
      </div>
    </WodenCard>
  );
}