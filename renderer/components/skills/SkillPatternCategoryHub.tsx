/**
 * SkillPatternCategoryHub — Level 1 Skill Center default view
 *
 * Shows four Runtime Capability category cards.
 * Clicking a card navigates to Level 2 (category workspace).
 *
 * Renderer-only — no IPC, no execution.
 * Opening a category is NOT execution of any kind.
 */
import { Code, FileText, Layers, Plus, Sparkles } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";
import type { SkillRuntimePattern } from "../../../shared/skillRuntimePattern";

/** Definition for a pattern category card shown at Level 1. */
export interface PatternCategoryDef {
  readonly pattern: SkillRuntimePattern;
  readonly name: string;
  readonly description: string;
  readonly iconEl: React.ReactNode;
  readonly badgeClass: string;
}

/** The four capability category definitions for Level 1. */
export const PATTERN_CATEGORY_DEFS: PatternCategoryDef[] = [
  {
    pattern: "interactive",
    name: "AI 交互",
    description: "对话、生成、分析、文本处理类 Skill",
    iconEl: <Sparkles size={18} strokeWidth={1.5} />,
    badgeClass: "bg-blue-50 text-blue-600 border-blue-100",
  },
  {
    pattern: "file_pipeline",
    name: "文件处理",
    description: "文件输入、批量处理、格式转换、输出文件类 Skill",
    iconEl: <FileText size={18} strokeWidth={1.5} />,
    badgeClass: "bg-amber-50 text-amber-600 border-amber-100",
  },
  {
    pattern: "hybrid",
    name: "AI 工作流",
    description: "文件/知识库 + 指令 + AI 判断的复合流程",
    iconEl: <Layers size={18} strokeWidth={1.5} />,
    badgeClass: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  {
    pattern: "launcher",
    name: "Runtime 工具",
    description: "环境、脚本、工具启动、状态检查类 Skill",
    iconEl: <Code size={18} strokeWidth={1.5} />,
    badgeClass: "bg-emerald-50 text-emerald-600 border-emerald-100",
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
  onCreateSkill: () => void;
}

/**
 * Renders the Level 1 Skill Center hub: four large capability category cards.
 * Each card shows the pattern name, description, skill count, and up to two
 * example skill names drawn from the actual loaded skill list.
 */
export function SkillPatternCategoryHub({
  skills,
  loading,
  classifyPattern,
  onSelectCategory,
  onCreateSkill,
}: SkillPatternCategoryHubProps) {
  // Tally counts and examples per pattern
  const countByPattern = new Map<SkillRuntimePattern, number>();
  const examplesByPattern = new Map<SkillRuntimePattern, string[]>();

  for (const skill of skills) {
    const p = classifyPattern(skill);
    countByPattern.set(p, (countByPattern.get(p) ?? 0) + 1);
    const exs = examplesByPattern.get(p) ?? [];
    if (exs.length < 2) exs.push(skill.name);
    examplesByPattern.set(p, exs);
  }

  return (
    <div className="px-6 py-5">
      <div className="mx-auto max-w-5xl">
        {/* Top bar: hint text + new skill CTA */}
        <div className="mb-5 flex items-center justify-between">
          <p className="text-xs text-zinc-400">选择一个能力分类查看相关 Skill</p>
          <button
            type="button"
            onClick={onCreateSkill}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            <Plus size={13} />
            + 新建 Skill
          </button>
        </div>

        {loading ? (
          <div className="text-sm text-zinc-400">正在加载技能配置…</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {PATTERN_CATEGORY_DEFS.map((cat) => {
              const count = countByPattern.get(cat.pattern) ?? 0;
              const examples = examplesByPattern.get(cat.pattern) ?? [];
              return (
                <button
                  key={cat.pattern}
                  type="button"
                  aria-label={`打开 ${cat.name} 分类`}
                  onClick={() => onSelectCategory(cat.pattern)}
                  className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-5 text-left shadow-sm transition-all duration-150 hover:border-zinc-300 hover:shadow-md"
                >
                  {/* Icon badge */}
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${cat.badgeClass}`}
                  >
                    {cat.iconEl}
                  </div>

                  {/* Name + count */}
                  <div className="flex w-full items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-zinc-950">{cat.name}</h3>
                    <span className="text-xs text-zinc-400">{count} 个</span>
                  </div>

                  {/* Description */}
                  <p className="text-xs leading-relaxed text-zinc-500">{cat.description}</p>

                  {/* Example skill names */}
                  {examples.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {examples.map((skillName) => (
                        <span
                          key={skillName}
                          className="rounded-md border border-zinc-100 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-500"
                        >
                          {skillName}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Empty state note */}
                  {count === 0 && (
                    <p className="text-[11px] text-zinc-400">
                      暂无此类 Skill · 可通过「新建 Skill」创建
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
