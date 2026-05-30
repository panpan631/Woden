/**
 * Phase Skill-0: Skill Hub IPC Handlers
 *
 * Exposes skill hub functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 *
 * Official/built-in skills come from the shared registry.
 * Custom/imported skills are stored in the database.
 */

import { dialog, ipcMain } from "electron";
import fs from "node:fs";
import { SkillRepository } from "../../database/skillRepository";
import * as skillCategoryRepository from "../../database/skillCategoryRepository";
import type { SkillCategory } from "../../database/skillCategoryRepository";
import { builtInSkills } from "../../shared/skills/builtins";
import type { HubSkillDefinition, SkillDefinition } from "../../shared/skills/types";
import { checkRequiredTools } from "../services/environmentDetector";

const SKILL_CHANNELS = {
  LIST: "skill:list",
  GET: "skill:get",
  GET_HUB_DEFINITION: "skill:getHubDefinition",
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

function hubToSkillDefinition(hub: HubSkillDefinition): SkillDefinition {
  return {
    id: hub.id,
    name: hub.name,
    description: hub.description,
    category: hub.category,
    version: hub.version ?? "1.0.0",
    kind: hub.kind ?? "built-in",
    icon: hub.icon,
    entryFile: (hub as any).entryFile,
    runtimePattern: hub.runtimePattern,
    runtimeExecutor: hub.runtimeExecutor,
    requiredTools: hub.requiredTools,
    requiredPermissions: hub.requiredPermissions,
  };
}

function skillDefToHubDefinition(skill: SkillDefinition): HubSkillDefinition {
  return {
    ...skill,
    inputSchema: undefined,
    promptTemplate: undefined,
    outputSchema: undefined,
  };
}

let skillHandlersRegistered = false;

export function registerSkillHandlers(skillRepo: SkillRepository): void {
  if (skillHandlersRegistered) {
    return;
  }
  skillHandlersRegistered = true;

  ipcMain.handle(SKILL_CHANNELS.LIST, async (): Promise<SkillDefinition[]> => {
    const hiddenIds = await skillRepo.listHiddenOfficialSkillIds();
    const hiddenSet = new Set(hiddenIds);

    const officialSkills = builtInSkills
      .filter((skill) => !hiddenSet.has(skill.id))
      .map(hubToSkillDefinition);

    const dbSkills = await skillRepo.list();
    const customSkills = dbSkills.filter((skill) => skill.kind !== "built-in");

    return [...officialSkills, ...customSkills];
  });

  ipcMain.handle(SKILL_CHANNELS.GET, async (_event, id: string): Promise<SkillDefinition | null> => {
    const registrySkill = builtInSkills.find((skill) => skill.id === id);
    if (registrySkill) {
      return hubToSkillDefinition(registrySkill);
    }

    return skillRepo.get(id);
  });

  ipcMain.handle(
    SKILL_CHANNELS.GET_HUB_DEFINITION,
    async (_event, id: string): Promise<HubSkillDefinition | null> => {
      const registrySkill = builtInSkills.find((skill) => skill.id === id);
      if (registrySkill) {
        return registrySkill;
      }

      const dbSkill = await skillRepo.get(id);
      if (dbSkill) {
        return skillDefToHubDefinition(dbSkill);
      }

      return null;
    },
  );

  ipcMain.handle(SKILL_CHANNELS.EXPORT, async (_event, skillId: string): Promise<string | null> => {
    let skill: SkillDefinition | null = null;
    const registrySkill = builtInSkills.find((entry) => entry.id === skillId);
    if (registrySkill) {
      skill = hubToSkillDefinition(registrySkill);
    } else {
      skill = await skillRepo.get(skillId);
    }

    if (!skill) {
      return null;
    }

    const config = {
      id: skill.id,
      name: skill.name,
      description: skill.description,
      category: skill.category,
      kind: skill.kind,
      version: skill.version ?? "1.0.0",
      exportedAt: new Date().toISOString(),
    };

    const result = await dialog.showSaveDialog({
      title: "导出技能",
      defaultPath: `${skill.name}.wdskill`,
      filters: [{ name: "WD Skill 文件", extensions: ["wdskill"] }],
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    fs.writeFileSync(result.filePath, JSON.stringify(config, null, 2), "utf-8");
    return result.filePath;
  });

  ipcMain.handle(
    SKILL_CHANNELS.RENAME,
    async (_event, id: string, name: string): Promise<SkillDefinition | null> => {
      return skillRepo.rename(id, name);
    },
  );

  ipcMain.handle(SKILL_CHANNELS.DELETE, async (_event, id: string): Promise<boolean> => {
    return skillRepo.delete(id);
  });

  ipcMain.handle(
    SKILL_CHANNELS.SET_CATEGORY,
    async (_event, id: string, category: string): Promise<SkillDefinition | null> => {
      return skillRepo.setCategory(id, category);
    },
  );

  ipcMain.handle(SKILL_CHANNELS.HIDE, async (_event, id: string): Promise<boolean> => {
    return skillRepo.hideOfficialSkill(id);
  });

  ipcMain.handle(SKILL_CHANNELS.LIST_HIDDEN_IDS, async (): Promise<string[]> => {
    return skillRepo.listHiddenOfficialSkillIds();
  });

  ipcMain.handle("skill:checkRequiredTools", async (_event, requiredTools: string[]) => {
    return checkRequiredTools(requiredTools);
  });

  ipcMain.handle("skill:detectEnvironment", async () => {
    const { detectEnvironment } = await import("../services/environmentDetector.js");
    return detectEnvironment();
  });

  ipcMain.handle(SKILL_CATEGORY_CHANNELS.LIST, async (): Promise<SkillCategory[]> => {
    return skillCategoryRepository.listCategories();
  });

  ipcMain.handle(
    SKILL_CATEGORY_CHANNELS.CREATE,
    async (_event, name: string): Promise<SkillCategory> => {
      return skillCategoryRepository.createCategory(name);
    },
  );

  ipcMain.handle(
    SKILL_CATEGORY_CHANNELS.RENAME,
    async (_event, id: string, name: string): Promise<SkillCategory | null> => {
      return skillCategoryRepository.renameCategory(id, name);
    },
  );

  ipcMain.handle(SKILL_CATEGORY_CHANNELS.DELETE, async (_event, id: string): Promise<boolean> => {
    const category = skillCategoryRepository.getCategory(id);
    if (!category) {
      return false;
    }

    const deleted = skillCategoryRepository.deleteCategory(id);
    if (deleted) {
      await skillRepo.resetCategoryByName(category.name);
    }
    return deleted;
  });
}
