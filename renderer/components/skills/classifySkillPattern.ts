/**
 * classifySkillPattern — Utility for classifying a HubSkillDefinition
 * into a SkillRuntimePattern based on available metadata.
 *
 * This is a renderer-side helper that wraps the pure shared
 * classifySkillRuntimePattern() function with defaults derived
 * from Skill input schema fields, category, and description.
 *
 * Renderer-only — no IPC, no Runtime execution.
 * Does NOT import from main/, preload/, or database/.
 */
import type { HubSkillDefinition } from "../../../shared/skills/types";
import {
  classifySkillRuntimePattern,
  type SkillRuntimePattern,
} from "../../../shared/skillRuntimePattern";

/**
 * Derive a classification input from a HubSkillDefinition.
 *
 * Heuristics:
 * - Category/description keywords suggest capability type
 * - Input field types suggest file vs text usage
 * - Skill kind suggests AI usage
 *
 * @param skill - The HubSkillDefinition to classify.
 * @returns The best-matching SkillRuntimePattern.
 */
export function classifyHubSkill(skill: HubSkillDefinition): SkillRuntimePattern {
  const fields = skill.inputSchema?.fields ?? [];
  const inputTypes = fields.map((f) => f.type);
  const hasFileInput = fields.some((f) => f.type === "file" || f.type === "folder");
  const hasTextInput = fields.some((f) => f.type === "text" || f.type === "textarea");

  const cat = (skill.category ?? "").toLowerCase();
  const desc = (skill.description ?? "").toLowerCase();

  // ── Explicit runtime metadata (imported skills) ──────────────
  // These fields are set by the package importer and must take
  // priority over any heuristic fallback.
  const runtimePattern = String((skill as { runtimePattern?: unknown }).runtimePattern ?? "").toLowerCase();
  const runtimeExecutor = String((skill as { runtimeExecutor?: unknown }).runtimeExecutor ?? "").toLowerCase();

  if (
    runtimeExecutor ||
    cat === "runtime_tool" ||
    runtimePattern === "launcher"
  ) {
    return "launcher";
  }

  // ── Heuristic: category/description keywords ────────────────
  let capabilityType: string | undefined;
  if (
    cat.includes("启动") ||
    cat.includes("launch") ||
    desc.includes("启动") ||
    desc.includes("launch")
  ) {
    capabilityType = "launcher";
  } else if (
    cat.includes("转换") ||
    cat.includes("convert") ||
    desc.includes("转换") ||
    desc.includes("convert") ||
    cat.includes("export") ||
    desc.includes("export")
  ) {
    capabilityType = "converter";
  } else if (
    cat.includes("编辑") ||
    cat.includes("edit") ||
    desc.includes("编辑") ||
    desc.includes("edit")
  ) {
    capabilityType = "editor";
  }

  // ── Determine AI usage ──────────────────────────────────────
  const usesAI = hasTextInput || (skill.promptTemplate != null);

  // ── Determine file usage ────────────────────────────────────
  const usesFiles = hasFileInput;

  // ── Determine runtime usage ─────────────────────────────────
  // A skill "uses Runtime" if it has file_pipeline or launcher
  // characteristics but not pure interactive patterns.
  const usesRuntime = hasFileInput && !usesAI;

  return classifySkillRuntimePattern({
    capabilityType,
    riskType: undefined, // No risk info at classification time
    inputTypes,
    outputTypes: skill.outputSchema?.sections ?? [],
    usesAI,
    usesFiles,
    usesRuntime,
  });
}

/**
 * Determine whether a pattern shows the Runtime Preview flow
 * (input → preview → confirmation → summary).
 *
 * Only "interactive" skips the preview step.
 */
export function patternShowsRuntimePreview(pattern: SkillRuntimePattern): boolean {
  return pattern !== "interactive";
}

/**
 * Determine whether a pattern requires explicit user confirmation
 * before proceeding to result/summary.
 */
export function patternRequiresConfirmation(pattern: SkillRuntimePattern): boolean {
  return pattern !== "interactive";
}

/**
 * Get safe action wording for the preview button, based on pattern.
 */
export function getPreviewButtonLabel(pattern: SkillRuntimePattern): string {
  switch (pattern) {
    case "interactive":
      return "预览操作";
    case "file_pipeline":
      return "预览操作";
    case "hybrid":
      return "预览操作";
    case "launcher":
      return "预览操作";
  }
}

/**
 * Get safe action wording for the confirm button, based on pattern.
 */
export function getConfirmButtonLabel(pattern: SkillRuntimePattern): string {
  switch (pattern) {
    case "interactive":
      return "保存结果";
    case "file_pipeline":
      return "确认执行";
    case "hybrid":
      return "确认执行";
    case "launcher":
      return "确认";
  }
}