import { ipcMain } from "electron";
import * as skillProjectRepository from "../../database/skillProjectRepository";
import type { SkillProjectRecord } from "../../database/skillProjectRepository";

// ── Channel constants ─────────────────────────────────────────────────────────

const CHANNELS = {
  LIST: "skillProject:list",
  GET: "skillProject:get",
  CREATE: "skillProject:create",
  UPDATE: "skillProject:update",
  DELETE: "skillProject:delete",
  UPDATE_FORM_DATA: "skillProject:updateFormData",
  RENAME: "skillProject:rename",
  SAVE_AI_ANALYSIS: "skillProject:saveAiAnalysis",
  UPDATE_LAST_USED: "skillProject:updateLastUsed",
  MARK_COMPLETED: "skillProject:markCompleted",
} as const;

// ── Handlers ──────────────────────────────────────────────────────────────────

export function registerSkillProjectHandlers(): void {
  ipcMain.handle(CHANNELS.LIST, (_event, skillId?: string): SkillProjectRecord[] => {
    return skillProjectRepository.listProjects(skillId);
  });

  ipcMain.handle(CHANNELS.GET, (_event, id: string): SkillProjectRecord | null => {
    return skillProjectRepository.getProject(id);
  });

  ipcMain.handle(
    CHANNELS.CREATE,
    (
      _event,
      params: { skillId: string; tabLabel: string; modeId: string; formData?: string }
    ): SkillProjectRecord => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      return skillProjectRepository.createProject(
        id,
        params.skillId,
        params.tabLabel,
        params.modeId,
        params.formData ?? "{}"
      );
    }
  );

  ipcMain.handle(
    CHANNELS.UPDATE,
    (
      _event,
      id: string,
      data: { tabLabel?: string; modeId?: string; formData?: string }
    ): SkillProjectRecord | null => {
      return skillProjectRepository.updateProject(id, data);
    }
  );

  ipcMain.handle(CHANNELS.DELETE, (_event, id: string): boolean => {
    return skillProjectRepository.deleteProject(id);
  });

  ipcMain.handle(
    CHANNELS.UPDATE_FORM_DATA,
    (_event, id: string, formData: string): SkillProjectRecord | null => {
      return skillProjectRepository.updateProjectFormData(id, formData);
    }
  );

  ipcMain.handle(
    CHANNELS.RENAME,
    (_event, id: string, tabLabel: string): SkillProjectRecord | null => {
      return skillProjectRepository.renameProject(id, tabLabel);
    }
  );

  // ── Phase Skill-1.5: AI Analysis & lifecycle ─────────────────────────
  ipcMain.handle(
    CHANNELS.SAVE_AI_ANALYSIS,
    (_event, id: string, analysis: string): SkillProjectRecord | null => {
      return skillProjectRepository.saveAiAnalysis(id, analysis);
    }
  );

  ipcMain.handle(
    CHANNELS.UPDATE_LAST_USED,
    (_event, id: string): SkillProjectRecord | null => {
      return skillProjectRepository.updateLastUsed(id);
    }
  );

  ipcMain.handle(
    CHANNELS.MARK_COMPLETED,
    (_event, id: string): SkillProjectRecord | null => {
      return skillProjectRepository.markCompleted(id);
    }
  );
}

// ── Channel list for registration ─────────────────────────────────────────────

export function getSkillProjectChannels(): string[] {
  return Object.values(CHANNELS);
}
