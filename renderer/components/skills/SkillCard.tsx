import React from "react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";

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

export function SkillCard({ skill, project, onOpen }: SkillCardProps) {
  const hasAnalysis = project?.aiAnalysis && project.aiAnalysis !== "null" && project.aiAnalysis !== "";
  const lastUsed = formatRelativeTime(project?.lastUsedAt ?? null);

  return (
    <div className="flex flex-col rounded-xl border border-gray-200 bg-white hover:border-[var(--accent)]/30 hover:shadow-sm transition-all cursor-pointer overflow-hidden"
         onClick={() => onOpen(skill)}
         data-testid={`skill-card-${skill.id}`}>
      {/* Top row: icon + badge */}
      <div className="flex items-start justify-between px-4 pt-4 pb-2">
        <div className="text-2xl leading-none" aria-hidden="true">
          {skill.icon || "📘"}
        </div>
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--sidebar-active)] text-[var(--text-secondary)]">
          {skill.category}
        </span>
      </div>

      {/* Content */}
      <div className="px-4 pb-3 flex-1 flex flex-col gap-1.5">
        <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">{skill.name}</h3>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
          {skill.description}
        </p>
        <p className="text-[11px] text-[var(--text-secondary)] mt-auto pt-1">
          {lastUsed}
        </p>
      </div>

      {/* Bottom: analysis badge + action */}
      <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-100 bg-[var(--sidebar-hover)]">
        <div className="flex items-center gap-1.5">
          {hasAnalysis && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] font-medium">
              <span>✦</span> 已有分析
            </span>
          )}
        </div>
        <button
          className="px-3 py-1 text-xs font-medium text-[var(--text-primary)] bg-white border border-gray-200 rounded-md hover:bg-[var(--sidebar-hover)] transition-colors"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(skill);
          }}
        >
          打开
        </button>
      </div>
    </div>
  );
}
