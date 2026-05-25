import React, { useEffect, useRef, useState } from "react";
import { EllipsisVertical, Sparkles } from "lucide-react";
import type { SkillDefinition, SkillProjectRecord } from "../../../shared/skills/types";
import { Button } from "../ui/button";
import { WodenCategoryBadge } from "../ui/woden-badge";
import { WodenCard } from "../ui/woden-card";
import { SkillCardActionMenu } from "./SkillCardActionMenu";

function renderSkillIcon(icon: string): React.ReactNode {
  const trimmed = icon.trim();
  if (trimmed === "sparkles") {
    return <Sparkles size={16} className="text-[var(--text-secondary)]" />;
  }
  return <span className="text-base">{trimmed}</span>;
}

interface SkillCardProps {
  skill: SkillDefinition;
  project?: SkillProjectRecord | null;
  onOpen: (skill: SkillDefinition) => void;
}

function getSafeCategory(skill: SkillDefinition): string {
  const category = (skill as Record<string, unknown>).capabilityCategory as string | undefined;
  if (!category) return "通用工具";

  const map: Record<string, string> = {
    view: "查看 / 分析",
    analyze: "查看 / 分析",
    convert: "转换 / 导出",
    export: "转换 / 导出",
    edit: "编辑 / 整理",
    rename: "编辑 / 整理",
    organize: "编辑 / 整理",
    delete: "删除请求",
    utility: "通用工具",
  };

  return map[category.toLowerCase()] ?? "通用工具";
}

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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const lastUsed = formatRelativeTime(project?.lastUsedAt ?? null);
  const category = getSafeCategory(skill);

  useEffect(() => {
    if (!menuOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [menuOpen]);

  function handleOpenClick(e: React.MouseEvent) {
    e.stopPropagation();
    onOpen(skill);
  }

  function handleMenuClick(e: React.MouseEvent) {
    e.stopPropagation();
    setMenuOpen((prev) => !prev);
  }

  return (
    <WodenCard
      interactive
      onClick={() => onOpen(skill)}
      compact
      className="group relative min-h-[84px] rounded-xl border-zinc-200 bg-white shadow-sm hover:shadow-md"
      as="div"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-[var(--text-secondary)]">
          {renderSkillIcon(skill.icon)}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-zinc-950">{skill.name}</h3>
            <WodenCategoryBadge category={category} className="shrink-0" />
          </div>
          <p className="line-clamp-1 text-xs text-zinc-500">{skill.description}</p>
          <p className="text-[11px] text-zinc-400">{lastUsed}</p>
        </div>

        <div className="relative flex shrink-0 items-center gap-1.5" ref={menuRef}>
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenClick}
            aria-label={`打开 ${skill.name}`}
            className="h-8 px-3 text-xs"
          >
            打开
          </Button>

          <Button
            variant="icon"
            size="icon"
            onClick={handleMenuClick}
            aria-label="更多操作"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            className="h-8 w-8"
          >
            <EllipsisVertical size={14} />
          </Button>

          {menuOpen && (
            <SkillCardActionMenu
              onRename={() => {}}
              onRecategorize={() => {}}
              onDuplicate={() => {}}
              onViewDetails={() => {}}
              onDeleteRequest={() => {}}
              onClose={() => setMenuOpen(false)}
            />
          )}
        </div>
      </div>
    </WodenCard>
  );
}
