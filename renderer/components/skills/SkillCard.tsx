import React, { useState, useRef, useEffect } from "react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { Layers, BarChart2, TrendingUp, FileText, MoreHorizontal } from "lucide-react";

interface SkillCardProps {
  skill: SkillDefinition;
  project?: SkillProjectRecord | null;
  onOpen: (skill: SkillDefinition) => void;
  onRename?: (skill: SkillDefinition) => void;
  onExport?: (skill: SkillDefinition) => void;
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
      return <Layers size={20} />;
    case "运营":
      return <BarChart2 size={20} />;
    case "销售":
      return <TrendingUp size={20} />;
    default:
      return <FileText size={20} />;
  }
}

export function SkillCard({ skill, project, onOpen, onRename, onExport }: SkillCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  const hasAnalysis = project?.aiAnalysis && project.aiAnalysis !== "null" && project.aiAnalysis !== "";
  const lastUsed = formatRelativeTime(project?.lastUsedAt ?? null);
  const isBuiltIn = skill.kind === "built-in";

  return (
    <div className="flex flex-col rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] hover:border-[var(--accent)]/30 hover:shadow-sm transition-all cursor-pointer overflow-visible"
         onClick={() => onOpen(skill)}
         data-testid={`skill-card-${skill.id}`}>
      {/* Top row: icon + menu */}
      <div className="flex items-start justify-between px-4 pt-4 pb-2">
        <div className="text-[var(--text-secondary)]" aria-hidden="true">
          {getCategoryIcon(skill.category)}
        </div>
        <div className="relative" ref={menuRef}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            className="p-1 rounded-md hover:bg-[var(--sidebar-hover)] transition-colors text-[var(--text-secondary)]"
          >
            <MoreHorizontal size={16} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-8 z-50 w-36 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-lg shadow-lg py-1">
              <button
                className="w-full px-3 py-1.5 text-xs text-left text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onOpen(skill);
                }}
              >
                打开
              </button>
              <button
                className="w-full px-3 py-1.5 text-xs text-left text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onRename?.(skill);
                }}
              >
                重命名
              </button>
              <button
                className="w-full px-3 py-1.5 text-xs text-left text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onExport?.(skill);
                }}
              >
                分享
              </button>
              <button
                className={`w-full px-3 py-1.5 text-xs text-left transition-colors ${
                  isBuiltIn
                    ? "text-gray-300 cursor-not-allowed"
                    : "text-red-500 hover:bg-red-50"
                }`}
                disabled={isBuiltIn}
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  if (!isBuiltIn) {
                    // Delete logic here if needed
                  }
                }}
              >
                删除
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Category badge */}
      <div className="px-4 pb-1">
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
      <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--border-color)] bg-[var(--sidebar-hover)]">
        <div className="flex items-center gap-1.5">
          {hasAnalysis && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] font-medium">
              <span>✦</span> 已有分析
            </span>
          )}
        </div>
        <button
          className="px-3 py-1 text-xs font-medium text-[var(--text-primary)] bg-[var(--card-bg)] border border-[var(--border-color)] rounded-md hover:bg-[var(--sidebar-hover)] transition-colors"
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
