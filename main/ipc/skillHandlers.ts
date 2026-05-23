/**
 * Phase Skill-0: Skill Hub IPC Handlers
 *
 * Exposes skill hub functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 */

import path from "node:path";
import { app, ipcMain, dialog } from "electron";
import fs from "node:fs";
import { SkillRepository } from "../../database/skillRepository";
import type { SkillDefinition } from "../../shared/skills/types";
import * as skillCategoryRepository from "../../database/skillCategoryRepository";
import type { SkillCategory } from "../../database/skillCategoryRepository";

// ── IPC Channel Names ─────────────────────────────────────────────────────────

const SKILL_CHANNELS = {
  LIST: "skill:list",
  GET: "skill:get",
  EXPORT: "skill:export",
  RENAME: "skill:rename",
  DELETE: "skill:delete",
  SET_CATEGORY: "skill:setCategory",
  HIDE: "skill:hide",
  LIST_HIDDEN_IDS: "skill:listHiddenIds",
} as const;

const SKILL_CATEGORY_CHANNELS = {
  LIST: "skillCategory:list",
  CREATE: "skillCategory:create",
  RENAME: "skillCategory:rename",
  DELETE: "skillCategory:delete",
} as const;

// ── Handler Registration ──────────────────────────────────────────────────────

/**
 * Register all skill-related IPC handlers.
 * Call once during app initialization (main process).
 */
export function registerSkillHandlers(skillRepo: SkillRepository): void {
  // ── List all installed skills ─────────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.LIST, async (): Promise<SkillDefinition[]> => {
    return skillRepo.list();
  });

  // ── Get single skill by id ─────────────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.GET, async (_event, id: string): Promise<SkillDefinition | null> => {
    return skillRepo.get(id);
  });

  // ── Export skill as .wdskill file ──────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.EXPORT, async (_event, skillId: string): Promise<string | null> => {
    const skill = await skillRepo.get(skillId);
    if (!skill) return null;

    // Build SkillConfig JSON for export
    const config = {
      id: skill.id,
      name: skill.name,
      description: skill.description,
      category: skill.category,
      kind: skill.kind,
      version: skill.version ?? "1.0.0",
      exportedAt: new Date().toISOString(),
    };

    // Show save dialog
    const result = await dialog.showSaveDialog({
      title: "导出技能",
      defaultPath: `${skill.name}.wdskill`,
      filters: [{ name: "WD Skill 文件", extensions: ["wdskill"] }],
    });

    if (result.canceled || !result.filePath) return null;

    // Write JSON file
    fs.writeFileSync(result.filePath, JSON.stringify(config, null, 2), "utf-8");
    return result.filePath;
  });

  // ── Rename a skill ────────────────────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.RENAME, async (_event, id: string, name: string): Promise<SkillDefinition | null> => {
    return skillRepo.rename(id, name);
  });

  // ── Delete a skill (built-in skills are protected) ────────────────────────
  ipcMain.handle(SKILL_CHANNELS.DELETE, async (_event, id: string): Promise<boolean> => {
    return skillRepo.delete(id);
  });

  // ── Set category on a custom skill ────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.SET_CATEGORY, async (_event, id: string, category: string): Promise<SkillDefinition | null> => {
    return skillRepo.setCategory(id, category);
  });

  // ── Hide a built-in/official skill ────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.HIDE, async (_event, id: string): Promise<boolean> => {
    return skillRepo.hideOfficialSkill(id);
  });

  // ── List hidden official skill IDs ────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.LIST_HIDDEN_IDS, async (): Promise<string[]> => {
    return skillRepo.listHiddenOfficialSkillIds();
  });

  // ── Skill Categories ──────────────────────────────────────────────────────
  ipcMain.handle(SKILL_CATEGORY_CHANNELS.LIST, async (): Promise<SkillCategory[]> => {
    return skillCategoryRepository.listCategories();
  });

  ipcMain.handle(SKILL_CATEGORY_CHANNELS.CREATE, async (_event, name: string): Promise<SkillCategory> => {
    return skillCategoryRepository.createCategory(name);
  });

  ipcMain.handle(SKILL_CATEGORY_CHANNELS.RENAME, async (_event, id: string, name: string): Promise<SkillCategory | null> => {
    return skillCategoryRepository.renameCategory(id, name);
  });

  ipcMain.handle(SKILL_CATEGORY_CHANNELS.DELETE, async (_event, id: string): Promise<boolean> => {
    const category = skillCategoryRepository.getCategory(id);
    if (!category) return false;

    const deleted = skillCategoryRepository.deleteCategory(id);
    if (deleted) {
      // Reset affected skills to 未分类 (empty category)
      await skillRepo.resetCategoryByName(category.name);
    }
    return deleted;
  });
}