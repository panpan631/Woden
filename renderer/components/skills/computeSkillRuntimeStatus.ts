import type { SkillDefinition, SkillRuntimeStatus } from "../../../shared/skills/types";

/**
 * Result of computing a Skill's runtime status from environment detection.
 */
export interface SkillRuntimeStatusResult {
  status: SkillRuntimeStatus;
  missing: string[];
}

/**
 * Compute the runtime status for a single Skill based on locally available tools.
 *
 * Rules:
 * - If skill has no requiredTools → "unwired" (imported but not configured)
 * - If all required tools are available → "ready"
 * - If any required tools are missing → "missing_tools"
 * - "blocked" is reserved for future validation/risk checks (not computed here)
 *
 * Pure function — no I/O, no side effects.
 */
export function computeSkillRuntimeStatus(
  skill: SkillDefinition,
  availableTools: string[],
): SkillRuntimeStatusResult {
  const required = skill.requiredTools;

  // No required tools defined → unwired (imported but not connected)
  if (!required || required.length === 0) {
    return { status: "unwired", missing: [] };
  }

  const missing = required.filter(
    (tool) => !availableTools.includes(tool),
  );

  if (missing.length > 0) {
    return { status: "missing_tools", missing };
  }

  return { status: "ready", missing: [] };
}

/**
 * Compute runtime statuses for multiple Skills in one batch.
 */
export function computeAllSkillRuntimeStatuses(
  skills: SkillDefinition[],
  availableTools: string[],
): Map<string, SkillRuntimeStatusResult> {
  const map = new Map<string, SkillRuntimeStatusResult>();
  for (const skill of skills) {
    map.set(skill.id, computeSkillRuntimeStatus(skill, availableTools));
  }
  return map;
}