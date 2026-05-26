/**
 * skillIconSystem — Automatic Skill capability icon system
 *
 * Woden automatically assigns icons based on Skill capability/category/pattern.
 * Users do NOT upload custom Skill icons.
 *
 * Uses lucide-react outline icons for consistent styling.
 * Never displays raw icon text/strings from skill metadata.
 *
 * Renderer-only — no IPC, no main/preload dependencies.
 */
import {
  BarChart2,
  Code,
  FileText,
  FolderOpen,
  LayoutGrid,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SkillDefinition } from "../../../shared/skills/types";

type IconSize = 12 | 14 | 16 | 18 | 20 | 24;

/**
 * Map a skill to the appropriate lucide icon based on its metadata.
 *
 * Uses skill.icon as a hint, then falls back to category/description matching.
 * Never returns the raw icon string.
 */
export function getSkillIconDescriptor(skill: SkillDefinition): LucideIcon {
  const cat = (skill.category ?? "").toLowerCase();
  const desc = (skill.description ?? "").toLowerCase();
  const icon = (skill.icon ?? "").toLowerCase().trim();

  // ── Use icon field as hint ──────────────────────────────────
  if (icon) {
    if (icon.includes("sparkles") || icon.includes("brain") || icon.includes("ai"))
      return Sparkles;
    if (icon.includes("file") || icon.includes("doc") || icon.includes("text"))
      return FileText;
    if (icon.includes("folder") || icon.includes("dir"))
      return FolderOpen;
    if (icon.includes("terminal") || icon.includes("console") || icon.includes("code"))
      return Code;
    if (icon.includes("chart") || icon.includes("bar") || icon.includes("graph"))
      return BarChart2;
    if (icon.includes("grid") || icon.includes("layout") || icon.includes("box"))
      return LayoutGrid;
    if (icon.includes("wrench") || icon.includes("tool") || icon.includes("setting"))
      return Wrench;
  }

  // ── Category-based mapping ──────────────────────────────────
  if (cat.includes("产品") || cat.includes("思考") || cat.includes("ai"))
    return Sparkles;
  if (cat.includes("工具") || cat.includes("utility") || cat.includes("通用"))
    return Wrench;
  if (cat.includes("启动") || cat.includes("launch"))
    return Code;
  if (cat.includes("数据") || cat.includes("data") || cat.includes("分析"))
    return BarChart2;
  if (cat.includes("转换") || cat.includes("convert") || cat.includes("导出"))
    return FileText;

  // ── Description keyword matching ────────────────────────────
  if (
    desc.includes("文件") ||
    desc.includes("文档") ||
    desc.includes("rename") ||
    desc.includes("export")
  )
    return FileText;
  if (
    desc.includes("终端") ||
    desc.includes("script") ||
    desc.includes("run") ||
    desc.includes("执行")
  )
    return Code;
  if (
    desc.includes("ai") ||
    desc.includes("思考") ||
    desc.includes("生成") ||
    desc.includes("分析") ||
    desc.includes("框架")
  )
    return Sparkles;
  if (desc.includes("数据") || desc.includes("图表") || desc.includes("统计"))
    return BarChart2;
  if (desc.includes("启动") || desc.includes("打开"))
    return LayoutGrid;

  // ── Fallback ────────────────────────────────────────────────
  return Sparkles;
}

export interface SkillCapabilityIconProps {
  skill: SkillDefinition;
  size?: IconSize;
  className?: string;
}

/**
 * Renders an automatic icon for a skill based on its capability.
 *
 * - Uses lucide-react outline icons for consistent styling.
 * - Never displays raw icon text.
 * - Consistent stroke width (1.5) across all icons.
 */
export function SkillCapabilityIcon({
  skill,
  size = 16,
  className,
}: SkillCapabilityIconProps) {
  const Icon = getSkillIconDescriptor(skill);
  return (
    <Icon
      size={size}
      className={className ?? "text-zinc-500"}
      strokeWidth={1.5}
    />
  );
}