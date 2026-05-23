import React from "react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { Layers, BarChart2, TrendingUp, FileText } from "lucide-react";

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

function getCategoryIcon(category: string): React.ReactNode {
  switch (category) {
    case "产品":
      return <Layers size={18} />;
    case "运营":
      return <BarChart2 size={18} />;
    case "销售":
      return <TrendingUp size={18} />;
    default:
      return <FileText size={18} />;
  }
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
      className="flex flex-col h-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] shadow-sm transition-all duration-200 hover:shadow-md cursor-pointer overflow-hidden group focus-within:ring-2 focus-within:ring-[var(--color-accent)]/30 focus-within:ring-offset-1"
    >
      {/* ── Top row: icon ── */}
      <div className="flex items-start px-4 pt-4 pb-2">
        <div className="text-[var(--text-secondary)]" aria-hidden="true">
          {getCategoryIcon(skill.category)}
        </div>
      </div>

      {/* ── Category badge ── */}
      <div className="px-4 pb-1">
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--sidebar-active)] text-[var(--text-secondary)]">
          {skill.category}
        </span>
      </div>

      {/* ── Title + description + last used ── */}
      <div className="px-4 pb-4 flex-1 flex flex-col gap-1 min-h-0">
        <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-tight line-clamp-2">
          {skill.name}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
          {skill.description}
        </p>
        <p className="text-[11px] text-[var(--text-secondary)] mt-auto pt-1">
          {lastUsed}
        </p>
      </div>
    </div>
  );
}