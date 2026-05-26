/**
 * SkillIdentityHeader — Compact Skill detail hero
 *
 * Woden Skill Center style:
 * - white background, soft gray borders
 * - compact typography
 * - automatic capability icon badge
 * - right-side actions (收藏, 状态 badge, etc.)
 *
 * Renderer-only — no IPC, no Runtime execution.
 */
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";
import { getPatternChineseLabel } from "../../../shared/skillRuntimePattern";
import type { HubSkillDefinition } from "../../../shared/skills/types";
import { SkillCapabilityIcon } from "./skillIconSystem";
import { Heart, BookOpen, ShieldCheck } from "lucide-react";

export interface SkillIdentityHeaderProps {
  skill: HubSkillDefinition;
  pattern: SkillRuntimePattern;
  /** When true, hide action buttons (收藏, 官方技能, 使用指引) */
  hideActions?: boolean;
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

export function SkillIdentityHeader({ skill, pattern, hideActions = false }: SkillIdentityHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      {/* Left: icon + info */}
      <div className="flex items-start gap-3 min-w-0">
        {/* Icon — automatic capability-based icon in circular badge */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-500">
          <SkillCapabilityIcon skill={skill} size={18} />
        </div>

        {/* Info stack */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-zinc-900 truncate">
              {skill.name}
            </h2>
            <span
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight ${patternBadgeClass(pattern)}`}
            >
              {getPatternChineseLabel(pattern)}
            </span>
          </div>

          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500">
            <span>{skill.category}</span>
            <span aria-hidden="true">·</span>
            <span className="text-zinc-400">v{skill.version}</span>
          </div>

          {skill.description && (
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 line-clamp-2">
              {skill.description}
            </p>
          )}

          {/* Runtime info strip shown when actions are hidden (workspace mode) */}
          {hideActions && (
            <div className="mt-1.5 flex items-center gap-3 text-[10px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <span className="block h-1.5 w-1.5 rounded-full bg-zinc-300" />
                运行方式：Python Runtime
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="block h-1.5 w-1.5 rounded-full bg-zinc-300" />
                权限：只读输入 + 新建输出
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right: actions (hidden when hideActions is true) */}
      {!hideActions && (
        <div className="flex shrink-0 items-center gap-1.5">
          {/* 收藏 placeholder */}
          <button
            type="button"
            title="收藏"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 transition-colors gap-1"
          >
            <Heart size={13} />
            <span className="hidden sm:inline">收藏</span>
          </button>

          {/* 官方技能 badge placeholder */}
          <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-1 text-[10px] font-medium text-zinc-500">
            <ShieldCheck size={11} />
            官方技能
          </span>

          {/* 使用指引 placeholder */}
          <button
            type="button"
            title="使用指引"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 transition-colors gap-1"
          >
            <BookOpen size={13} />
            <span className="hidden sm:inline">使用指引</span>
          </button>
        </div>
      )}
    </div>
  );
}