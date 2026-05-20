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

export const SKILL_CHANNELS = {
  LIST: "skill:list",
  GET: "skill:get",
  GET_ENTRY_PATH: "skill:getEntryPath",
  EXPORT: "skill:export",
  RENAME: "skill:rename",
} as const;

export const SKILL_CATEGORY_CHANNELS = {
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

  // ── Get entry path for a skill (returns file:// URL for iframe) ──────────────
  ipcMain.handle(SKILL_CHANNELS.GET_ENTRY_PATH, async (_event, id: string): Promise<string | null> => {
    const absPath = await skillRepo.getEntryPath(id);
    if (!absPath) return null;
    // Convert Windows absolute path to file:// URL
    // e.g. C:\Users\...\pm_thinking.html → file:///C:/Users/.../pm_thinking.html
    return "file:///" + absPath.replace(/\\/g, "/");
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
    return skillCategoryRepository.deleteCategory(id);
  });
}
