import React from "react";
import { ChevronRight, Sparkles } from "lucide-react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";

/** Map a skill icon string to a Lucide component. Falls back to the raw string (emoji) for unmapped icons. */
function renderSkillIcon(icon: string): React.ReactNode {
  const trimmed = icon.trim();
  if (trimmed === "sparkles") return <Sparkles size={18} className="text-[var(--text-secondary)]" />;
  // fallback: render emoji string as-is
  return trimmed;
}

interface SkillCardProps {
  skill: SkillDefinition;
  project?: SkillProjectRecord | null;
  onOpen: (skill: SkillDefinition) => void;
}

/** Format a date string into a human-readable relative time ("3天前" format). */
function formatRelativeTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "从未使用";
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);

  if (diffSeconds < 60) return "刚刚";
  if (diffMinutes < 60) return `${diffMinutes} 分钟前`;
  if (diffHours < 24) return `${diffHours} 小时前`;
  if (diffDays < 7) return `${diffDays} 天前`;
  if (diffWeeks < 4) return `${diffWeeks} 周前`;
  if (diffMonths < 12) return `${diffMonths} 个月前`;
  return new Date(dateStr).toLocaleDateString("zh-CN");
}

// ── Component ─────────────────────────────────────────────────────────────────

export function SkillCard({
  skill,
  project,
  onOpen,
}: SkillCardProps) {
  const lastUsed = formatRelativeTime(project?.lastUsedAt ?? null);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`技能：${skill.name}`}
      onClick={() => onOpen(skill)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") ) {
          e.preventDefault();
          onOpen(skill);
        }
      }}
      data-testid={`skill-card-${skill.id}`}
      className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-sm transition-all duration-200 hover:shadow-md cursor-pointer group focus-within:ring-2 focus-within:ring-[var(--color-accent)]/30 focus-within:ring-offset-1"
    >
      {/* ── Left: large icon container ── */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)]" aria-hidden="true">
        {renderSkillIcon(skill.icon)}
      </div>

      {/* ── Middle: title, description, usage status ── */}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
          {skill.name}
        </h3>
        <p className="truncate text-xs text-[var(--text-secondary)] leading-relaxed">
          {skill.description}
        </p>
        <p className="text-[11px] text-[var(--text-secondary)]">
          {lastUsed}
        </p>
      </div>

      {/* ── Right: subtle chevron ── */}
      <ChevronRight size={16} className="shrink-0 text-[var(--text-secondary)] opacity-40 group-hover:opacity-100 transition-opacity" />
    </div>
  );
}