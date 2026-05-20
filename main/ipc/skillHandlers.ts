/**
 * Phase Skill-0: Skill Hub IPC Handlers
 *
 * Exposes skill hub functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 */

import path from "node:path";
import { app, ipcMain } from "electron";
import { SkillRepository } from "../../database/skillRepository";
import type { SkillDefinition } from "../../shared/skills/types";

// ── IPC Channel Names ─────────────────────────────────────────────────────────

export const SKILL_CHANNELS = {
  LIST: "skill:list",
  GET: "skill:get",
  GET_ENTRY_PATH: "skill:getEntryPath",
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

  // ── Get entry path for a skill ──────────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.GET_ENTRY_PATH, async (_event, id: string): Promise<string | null> => {
    return skillRepo.getEntryPath(id);
  });
}
