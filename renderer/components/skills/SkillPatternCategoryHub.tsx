/**
 * SkillPatternCategoryHub — Level 1 Skill Center default view
 *
 * Shows four Runtime Capability category cards.
 * Clicking a card navigates to Level 2 (category workspace).
 * Clicking a skill chip opens that Skill directly (quick-launch).
 * Clicking "+X 更多" navigates to the category workspace.
 *
 * Card hierarchy (Woden Workspace neutral style):
 *   Header   : title (left) + skill count (right, informational)
 *   Sub-head : category description
 *   Body     : quick-launch skill chips + optional "+X 更多" overflow chip
 *   Empty    : contextual empty state note
 *
 * Top bar: global search across all categories + "+ 新建 Skill" button.
 * Global search filters chip visibility per card; zero-match cards are dimmed.
 *
 * Renderer-only — no IPC, no execution.
 * Woden neutral visual system: bg-zinc-50 cards, bg-white chips, zinc palette.
 */
import { useState } from "react";
import { Search } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";

/** Maximum quick-launch chips shown per card before "+X 更多". */
const CHIP_LIMIT = 3;

/** Definition for a pattern category card shown at Level 1. */
export interface PatternCategoryDef {
  readonly pattern: SkillRuntimePattern;
  readonly name: string;
  readonly description: string;
}

/** The four capability category definitions for Level 1. */
export const PATTERN_CATEGORY_DEFS: PatternCategoryDef[] = [
  {
    pattern: "interactive",
    name: "AI 交互",
    description: "对话、生成、分析、文本处理类 Skill",
  },
  {
    pattern: "file_pipeline",
    name: "文件处理",
    description: "文件输入、批量处理、格式转换、输出文件类 Skill",
  },
  {
    pattern: "hybrid",
    name: "AI 工作流",
    description: "用于 AI 对话、任务执行、分析与总结的提示词工作流",
  },
  {
    pattern: "launcher",
    name: "Runtime 工具",
    description: "环境、脚本、工具启动、状态检查类 Skill",
  },
];

/** Chinese label map for SkillRuntimePattern → category name. */
export const PATTERN_CATEGORY_LABELS: Record<SkillRuntimePattern, string> = {
  interactive: "AI 交互",
  file_pipeline: "文件处理",
  hybrid: "AI 工作流",
  launcher: "Runtime 工具",
};

export interface SkillPatternCategoryHubProps {
  skills: SkillDefinition[];
  loading: boolean;
  classifyPattern: (skill: SkillDefinition) => SkillRuntimePattern;
  onSelectCategory: (pattern: SkillRuntimePattern) => void;
  /** Called when user clicks a skill chip to open that Skill directly. */
  onOpenSkill?: (skill: SkillDefinition) => void;
  onCreateSkill: () => void;
  /** Phase Skill-Package-Import-v0: Open the import Skill package modal */
  onImportSkill?: () => void;
}

/**
 * Level 1 Skill Center hub.
 *
 * Global search input (top bar) filters chip visibility across all four cards.
 * Chips with text-only identities (bg-white, bordered) visually separate from
 * the card background (bg-zinc-50), matching Woden workspace action-tag style.
 *
 * The outer card is div[role="button"] (not <button>) so chip <button>
 * elements inside remain valid HTML (no nested-button violation).
 */
export function SkillPatternCategoryHub({
  skills,
  loading,
  classifyPattern,
  onSelectCategory,
  onOpenSkill,
  onCreateSkill,
  onImportSkill,
}: SkillPatternCategoryHubProps) {
  /** Hub-level global search query. Empty = no filtering. */
  const [hubSearch, setHubSearch] = useState("");
  const searchTerm = hubSearch.trim().toLowerCase();
  const isSearchActive = searchTerm.length > 0;

  // ── Base: tally total counts + collect up to CHIP_LIMIT examples per pattern ──
  const countByPattern = new Map<SkillRuntimePattern, number>();
  const examplesByPattern = new Map<SkillRuntimePattern, SkillDefinition[]>();

  for (const skill of skills) {
    const p = classifyPattern(skill);
    countByPattern.set(p, (countByPattern.get(p) ?? 0) + 1);
    const exs = examplesByPattern.get(p) ?? [];
    if (exs.length < CHIP_LIMIT) exs.push(skill);
    examplesByPattern.set(p, exs);
  }

  // ── Search: build per-pattern list of skills matching the query ──
  const filteredByPattern = new Map<SkillRuntimePattern, SkillDefinition[]>();
  if (isSearchActive) {
    for (const skill of skills) {
      const p = classifyPattern(skill);
      const n = skill.name.toLowerCase();
      const d = (skill.description ?? "").toLowerCase();
      const c = (skill.category ?? "").toLowerCase();
      if (n.includes(searchTerm) || d.includes(searchTerm) || c.includes(searchTerm)) {
        const arr = filteredByPattern.get(p) ?? [];
        arr.push(skill);
        filteredByPattern.set(p, arr);
      }
    }
  }

  return (
    <div className="px-6 py-5">
      <div className="mx-auto max-w-5xl">
        {/* ── Top bar: global search + new skill CTA ── */}
        <div className="mb-5 flex items-center gap-3">
          {/* Global search across all categories */}
          <div className="relative flex-1">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
              value={hubSearch}
              onChange={(e) => setHubSearch(e.target.value)}
              placeholder="搜索 Skill / 工作流 / 文件处理…"
              aria-label="全局搜索 Skill"
              className="h-8 w-full rounded-xl border border-zinc-200 bg-white pl-7 pr-3 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-200 transition"
            />
          </div>

          {/* New skill CTA — text-only, no duplicate plus icon */}
          <button
            type="button"
            onClick={onCreateSkill}
            className="inline-flex h-8 shrink-0 items-center rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            + 新建 Skill
          </button>

          {/* Phase Skill-Package-Import-v0: import Skill package button */}
          <button
            type="button"
            onClick={onImportSkill}
            className="inline-flex h-8 shrink-0 items-center rounded-lg border border-dashed border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-800"
          >
            导入 Skill 包
          </button>
        </div>

        {loading ? (
          <div className="text-sm text-zinc-400">正在加载技能配置…</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {PATTERN_CATEGORY_DEFS.map((cat) => {
              const count = countByPattern.get(cat.pattern) ?? 0;
              const baseExamples = examplesByPattern.get(cat.pattern) ?? [];

              // When search active: use filtered list; otherwise use base examples
              const activeSkills: SkillDefinition[] | null = isSearchActive
                ? (filteredByPattern.get(cat.pattern) ?? [])
                : null;
              const shownChips = activeSkills !== null
                ? activeSkills.slice(0, CHIP_LIMIT)
                : baseExamples;
              const matchCount = activeSkills !== null ? activeSkills.length : count;
              const overflow = matchCount - shownChips.length;
              // Dim cards with no matches during search
              const dimCard = isSearchActive && matchCount === 0;

              return (
                /*
                 * div[role="button"] — not <button> — so chip <button> elements
                 * inside are valid HTML (no nested-button violation).
                 */
                <div
                  key={cat.pattern}
                  role="button"
                  tabIndex={0}
                  aria-label={`打开 ${cat.name} 分类`}
                  onClick={() => onSelectCategory(cat.pattern)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      onSelectCategory(cat.pattern);
                    }
                  }}
                  className={`flex cursor-pointer flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-5 text-left shadow-sm transition-all duration-150 hover:border-zinc-300 hover:shadow-md${dimCard ? " opacity-50" : ""}`}
                >
                  {/* ── Header: title + informational count ── */}
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-zinc-950">{cat.name}</h3>
                    <span className="shrink-0 text-xs text-zinc-400">
                      {matchCount} 个 Skill
                    </span>
                  </div>

                  {/* ── Description ── */}
                  <p className="mb-4 text-xs leading-relaxed text-zinc-500">
                    {cat.description}
                  </p>

                  {/* ── Quick-launch chips + overflow ── */}
                  {(shownChips.length > 0 || overflow > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {shownChips.map((skill) => (
                        <button
                          key={skill.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenSkill?.(skill);
                          }}
                          className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-700 transition-colors hover:bg-zinc-100"
                        >
                          {skill.name}
                        </button>
                      ))}

                      {/* "+X 更多" overflow — navigates to category workspace */}
                      {overflow > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCategory(cat.pattern);
                          }}
                          className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-zinc-100"
                        >
                          +{overflow} 更多
                        </button>
                      )}
                    </div>
                  )}

                  {/* ── Empty / no-match state ── */}
                  {matchCount === 0 && (
                    <p className="text-[11px] text-zinc-400">
                      {isSearchActive
                        ? "无匹配 Skill"
                        : "暂无此类 Skill · 可通过「新建 Skill」创建"}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}