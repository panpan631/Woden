import React, { useState, useRef, useEffect } from "react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { Layers, BarChart2, TrendingUp, FileText, MoreHorizontal, ExternalLink, Share2, Edit3, Trash2, Tag, EyeOff } from "lucide-react";

interface SkillCardProps {
  skill: SkillDefinition;
  project?: SkillProjectRecord | null;
  onOpen: (skill: SkillDefinition) => void;
  onRename?: (skill: SkillDefinition) => void;
  onExport?: (skill: SkillDefinition) => void;
  onDelete?: (skill: SkillDefinition) => void;
  onCategory?: (skill: SkillDefinition) => void;
  onHide?: (skill: SkillDefinition) => void;
  /** Visual variant – "my" shows icon, menu, footer; "built-in" is read-only. */
  variant?: "my" | "built-in";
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

// ── Three-dot dropdown – matches WorkspaceCard pattern ────────────────────────

function DropdownMenu({
  onOpen,
  onShare,
  onRename,
  onDelete,
  onCategory,
  onHide,
  isBuiltIn,
}: {
  onOpen: () => void;
  onShare?: () => void;
  onRename?: () => void;
  onDelete?: () => void;
  onCategory?: () => void;
  onHide?: () => void;
  isBuiltIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={ref} className="relative z-[9999]">
      <button
        type="button"
        className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors text-[var(--color-icon-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)] !p-0"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        aria-label="更多操作"
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-36 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] shadow-lg"
          style={{ zIndex: 9999 }}
        >
          {/* Open – always present */}
          <DropdownItem
            icon={ExternalLink}
            label="打开"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onOpen();
            }}
          />
          {/* Export – shown for built-in skills that support real file export */}
          {onShare && (
            <DropdownItem
              icon={Share2}
              label="导出"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onShare();
              }}
            />
          )}
          {/* Rename – custom skills only */}
          {!isBuiltIn && onRename && (
            <DropdownItem
              icon={Edit3}
              label="重命名"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onRename();
              }}
            />
          )}
          {/* Category – custom skills only */}
          {!isBuiltIn && onCategory && (
            <DropdownItem
              icon={Tag}
              label="分类"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onCategory();
              }}
            />
          )}
          {/* Delete – custom skills only */}
          {!isBuiltIn && onDelete && (
            <DropdownItem
              icon={Trash2}
              label="删除"
              danger
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onDelete();
              }}
            />
          )}
          {/* Hide – built-in skills only */}
          {isBuiltIn && onHide && (
            <DropdownItem
              icon={EyeOff}
              label="隐藏"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onHide();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function DropdownItem({
  icon: Icon,
  label,
  danger,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  danger?: boolean;
  onClick: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors ${
        danger
          ? "text-red-600 hover:bg-red-50"
          : "text-[var(--color-text-primary)] hover:bg-[var(--color-hover)]"
      }`}
    >
      <Icon size={13} />
      {label}
    </button>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function SkillCard({
  skill,
  project,
  onOpen,
  onRename,
  onExport,
  onDelete,
  onCategory,
  onHide,
  variant = "my",
}: SkillCardProps) {
  const lastUsed = formatRelativeTime(project?.lastUsedAt ?? null);
  const isBuiltIn = skill.kind === "built-in" || variant === "built-in";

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
      {/* ── Top row: icon + three-dot menu ── */}
      <div className="flex items-start justify-between px-4 pt-4 pb-2">
        <div className="text-[var(--text-secondary)]" aria-hidden="true">
          {getCategoryIcon(skill.category)}
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <DropdownMenu
            onOpen={() => onOpen(skill)}
            onShare={onExport ? () => onExport(skill) : undefined}
            onRename={!isBuiltIn && onRename ? () => onRename(skill) : undefined}
            onDelete={!isBuiltIn && onDelete ? () => onDelete(skill) : undefined}
            onCategory={!isBuiltIn && onCategory ? () => onCategory(skill) : undefined}
            onHide={isBuiltIn && onHide ? () => onHide(skill) : undefined}
            isBuiltIn={isBuiltIn}
          />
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