/**
 * Phase Skill-Hub-v1: Skill Execution IPC Handlers
 *
 * Exposes skill execution pipeline to renderer via `skill:execute` and
 * `skill:getHubDefinition` channels.
 */

import { ipcMain } from "electron";
import { builtInSkills } from "../../shared/skills/builtins";
import { executeSkill } from "../services/skillExecutor";
import { formatVaultNotesForPrompt } from "../../shared/skills/vaultContext";
import type { VaultItem } from "../../shared/types";
import type { VaultRepository } from "../../database/vaultRepository";
import type { HubSkillDefinition, SkillExecuteRequest, SkillExecuteResult } from "../../shared/skills/types";

export const SKILL_EXECUTION_CHANNELS = {
  EXECUTE: "skill:execute",
  GET_HUB_DEFINITION: "skill:getHubDefinition",
  LIST_HUB_SKILLS: "skill:listHubSkills",
  LIST_BUILTIN_SKILLS: "skill:listBuiltinSkills",
} as const;

/**
 * Register skill execution IPC handlers.
 * Must be called in main process after AIClient is initialized.
 */
export function registerSkillExecutionHandlers(vaultRepo: VaultRepository): void {
  // ── Get full HubSkillDefinition by id ───────────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.GET_HUB_DEFINITION,
    (_event, skillId: string): HubSkillDefinition | null => {
      return builtInSkills.find((s) => s.id === skillId) ?? null;
    },
  );

  // ── List all Hub Skill definitions ──────────────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.LIST_HUB_SKILLS,
    (): HubSkillDefinition[] => {
      return builtInSkills;
    },
  );

  // ── List built-in skill definitions (alias) ─────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.LIST_BUILTIN_SKILLS,
    (): HubSkillDefinition[] => {
      return builtInSkills;
    },
  );

  // ── Execute a skill ─────────────────────────────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.EXECUTE,
    async (_event, request: SkillExecuteRequest): Promise<SkillExecuteResult> => {
      const skill = builtInSkills.find((s) => s.id === request.skillId);
      if (!skill) {
        return {
          content: "",
          error: `Skill "${request.skillId}" not found.`,
        };
      }

      // Phase Vault-Skill: Fetch vault notes if requested
      let vaultContext: string | undefined;
      if (request.vaultNoteIds && request.vaultNoteIds.length > 0) {
        const notes: VaultItem[] = [];
        for (const id of request.vaultNoteIds) {
          const note = await vaultRepo.get(id);
          if (note) notes.push(note);
        }
        vaultContext = formatVaultNotesForPrompt(notes);
      }

      return executeSkill(skill, request.formValues, vaultContext);
    },
  );
}