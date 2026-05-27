/**
 * SkillDraftStore v0
 *
 * In-memory, renderer-only store for SkillDraft records.
 *
 * This store holds draft SkillDefinitions that have been confirmed (but NOT
 * executed/persisted). Drafts are ephemeral — they live only in memory and
 * are NOT written to any database, IPC channel, or filesystem.
 *
 * Authority boundary:
 * - Renderer = zero execution authority
 * - Drafts here are always marked as "草稿 / 未接执行"
 * - No Runtime execution, no IPC, no subprocess, no filesystem mutation
 *
 * Ownership: renderer/utils/ only
 */

import type { SkillDefinition } from "../../shared/skills/types";

/** In-memory draft registry — keyed by skill ID. */
let drafts = new Map<string, SkillDefinition>();

/**
 * Add a single confirmed draft SkillDefinition to the store.
 * Silently overwrites if the same ID already exists.
 */
export function addDraft(skill: SkillDefinition): void {
  drafts.set(skill.id, { ...skill });
}

/**
 * Remove a draft by ID. No-op if not found.
 */
export function removeDraft(skillId: string): void {
  drafts.delete(skillId);
}

/**
 * Return a shallow copy of all stored drafts as an array.
 */
export function getAllDrafts(): SkillDefinition[] {
  return Array.from(drafts.values());
}

/**
 * Check whether a specific skill ID exists as a draft.
 */
export function hasDraft(skillId: string): boolean {
  return drafts.has(skillId);
}

/**
 * Return a shallow copy of a single draft, or null.
 */
export function getDraft(skillId: string): SkillDefinition | null {
  return drafts.get(skillId) ?? null;
}

/**
 * Replace the entire draft store with a new array of drafts.
 * Used by SkillsPage to merge drafts into the main skill list on reload.
 */
export function setAllDrafts(skillList: SkillDefinition[]): void {
  drafts = new Map(skillList.map((s) => [s.id, { ...s }]));
}

/**
 * Merge drafts into a full skill list, deduplicating by ID.
 * Draft entries override any existing skill with the same ID.
 *
 * Returns a new array — does not mutate inputs.
 */
export function mergeDraftsIntoSkillList(skills: SkillDefinition[]): SkillDefinition[] {
  const existingIds = new Set(skills.map((s) => s.id));
  const allDrafts = getAllDrafts();

  // Filter out drafts that already exist in the skill list (they'd be duplicates)
  const uniqueDrafts = allDrafts.filter((d) => !existingIds.has(d.id));

  return [...skills, ...uniqueDrafts];
}

/**
 * Clear all drafts from memory.
 */
export function clearAllDrafts(): void {
  drafts.clear();
}