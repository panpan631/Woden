/**
 * Phase Skill-0: Skill Hub IPC Handlers
 *
 * Exposes skill hub functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 *
 * Official/built-in skills come from the shared registry (shared/skills/builtins).
 * Custom/imported skills are stored in the database.
 */

import path from "node:path";
import { app, ipcMain, dialog } from "electron";
import fs from "node:fs";
import { SkillRepository } from "../../database/skillRepository";
import type { SkillDefinition, HubSkillDefinition } from "../../shared/skills/types";
import { builtInSkills } from "../../shared/skills/builtins";
import { validateSkillPackage } from "../../shared/skillPackageValidator";
import type { SkillPackageValidationResult } from "../../shared/skillPackageValidator";
import * as skillCategoryRepository from "../../database/skillCategoryRepository";
import type { SkillCategory } from "../../database/skillCategoryRepository";
import { checkRequiredTools } from "../services/environmentDetector";

// ── IPC Channel Names ─────────────────────────────────────────────────────────

const SKILL_CHANNELS = {
  LIST: "skill:list",
  GET: "skill:get",
  /** Phase Skill-Hub-Detail: Get full HubSkillDefinition by id (supports both built-in and imported). */
  GET_HUB_DEFINITION: "skill:getHubDefinition",
  EXPORT: "skill:export",
  RENAME: "skill:rename",
  DELETE: "skill:delete",
  SET_CATEGORY: "skill:setCategory",
  HIDE: "skill:hide",
  LIST_HIDDEN_IDS: "skill:listHiddenIds",
  /** Phase Skill-Package-Import-v0: Validate a Skill package without saving (for preview) */
  VALIDATE_PACKAGE: "skill:validatePackage",
  /** Phase Skill-Package-Import-v0: Validate and import a Skill package */
  IMPORT_SKILL_PACKAGE: "skill:importPackage",
  /** Phase Skill-Package-Import-v0: Open native file picker and read .json/.woden file contents */
  PICK_PACKAGE_FILE: "skill:pickPackageFile",
} as const;

const SKILL_CATEGORY_CHANNELS = {
  LIST: "skillCategory:list",
  CREATE: "skillCategory:create",
  RENAME: "skillCategory:rename",
  DELETE: "skillCategory:delete",
} as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Map a HubSkillDefinition from the registry to the flat SkillDefinition shape
 * used by the UI and IPC. HubSkillDefinition carries extra fields like
 * inputSchema, promptTemplate, and outputSchema that the card list does not need.
 */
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

/**
 * Upgrade a flat SkillDefinition (e.g. from DB) to HubSkillDefinition shape.
 * Imported/custom skills stored in DB won't have inputSchema/promptTemplate/outputSchema,
 * so we leave those fields undefined — the detail UI handles missing optional fields gracefully.
 */
function skillDefToHubDefinition(skill: SkillDefinition): HubSkillDefinition {
  return {
    ...skill,
    inputSchema: undefined,
    promptTemplate: undefined,
    outputSchema: undefined,
  };
}

// ── Handler Registration ──────────────────────────────────────────────────────

/**
 * Register all skill-related IPC handlers.
 * Call once during app initialization (main process).
 */
let skillHandlersRegistered = false;

export function registerSkillHandlers(skillRepo: SkillRepository): void {
  if (skillHandlersRegistered) {
    return;
  }
  skillHandlersRegistered = true;

  // ── List all installed skills ─────────────────────────────────────────────
  // Official skills come from the registry; custom/imported from DB.
  // Hidden official skills are filtered out.
  ipcMain.handle(SKILL_CHANNELS.LIST, async (): Promise<SkillDefinition[]> => {
    const hiddenIds = await skillRepo.listHiddenOfficialSkillIds();
    const hiddenSet = new Set(hiddenIds);

    // Official skills from registry (filter out hidden)
    const officialSkills = builtInSkills
      .filter((s) => !hiddenSet.has(s.id))
      .map(hubToSkillDefinition);

    // Custom / imported / user skills from DB (non-built-in)
    const dbSkills = await skillRepo.list();
    const customSkills = dbSkills.filter((s) => s.kind !== "built-in");
    console.log("[skill:list] customSkills count:", customSkills.length);
    customSkills.forEach(s => console.log("[skill:list] custom:", s.id, s.name, s.kind, s.category));

    const allSkills = [...officialSkills, ...customSkills];
    console.log("[skill:list] total skills:", allSkills.length);
    return allSkills;
  });

  // ── Get single skill by id ─────────────────────────────────────────────────
  // Check registry first, then fall back to DB for custom/imported skills.
  ipcMain.handle(SKILL_CHANNELS.GET, async (_event, id: string): Promise<SkillDefinition | null> => {
    const registrySkill = builtInSkills.find((s) => s.id === id);
    if (registrySkill) return hubToSkillDefinition(registrySkill);

    return skillRepo.get(id);
  });

  // ── Get full HubSkillDefinition by id ──────────────────────────────────────
  // Used by SkillHubDetail page which needs the full definition including
  // inputSchema, promptTemplate, and outputSchema for pattern classification.
  // Checks built-in registry first, then falls back to DB.
  ipcMain.handle(SKILL_CHANNELS.GET_HUB_DEFINITION, async (_event, id: string): Promise<HubSkillDefinition | null> => {
    // 1. Check built-in registry first — has full HubSkillDefinition with inputSchema etc.
    const registrySkill = builtInSkills.find((s) => s.id === id);
    if (registrySkill) return registrySkill;

    // 2. Fall back to DB for custom/imported skills (flat SkillDefinition → upgrade to HubSkillDefinition)
    const dbSkill = await skillRepo.get(id);
    if (dbSkill) return skillDefToHubDefinition(dbSkill);

    // 3. Not found in either source
    return null;
  });

  // ── Export skill as .wdskill file ──────────────────────────────────────────
  ipcMain.handle(SKILL_CHANNELS.EXPORT, async (_event, skillId: string): Promise<string | null> => {
    // Resolve from registry first, then DB
    let skill: SkillDefinition | null = null;
    const registrySkill = builtInSkills.find((s) => s.id === skillId);
    if (registrySkill) {
      skill = hubToSkillDefinition(registrySkill);
    } else {
      skill = await skillRepo.get(skillId);
    }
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

  // ── Validate Skill Package (preview) ────────────────────────────────────────
  // Phase Skill-Package-Import-v0: Validates a skill package JSON WITHOUT saving.
  // Used by the renderer to show an import preview before the user confirms.
  ipcMain.handle(SKILL_CHANNELS.VALIDATE_PACKAGE, async (_event, pkgJson: unknown): Promise<SkillPackageValidationResult & { dbStatus?: "ok" | "duplicate" | "skip" }> => {
    const validation = validateSkillPackage(pkgJson);
    if (!validation.ok) {
      return validation;
    }

    const normalized = validation.normalizedSkill!;

    // Check for duplicate skillId without saving
    const existing = await skillRepo.get(normalized.id);
    if (existing) {
      return {
        ok: false,
        errors: [`Skill "${normalized.name}" 已存在 (id: ${normalized.id})。如需重新导入，请先删除现有 Skill。`],
        warnings: validation.warnings,
        dbStatus: "duplicate",
      };
    }

    return { ...validation, dbStatus: "ok" };
  });

  // ── Import Skill Package ────────────────────────────────────────────────────
  // Phase Skill-Package-Import-v0: Validates a skill package JSON and persists
  // the imported skill to the database. No execution, no auto-install.
  ipcMain.handle(SKILL_CHANNELS.IMPORT_SKILL_PACKAGE, async (_event, pkgJson: unknown): Promise<SkillPackageValidationResult & { dbResult?: "saved" | "duplicate" | "error"; dbError?: string }> => {
    // 1. Validate the package
    const validation = validateSkillPackage(pkgJson);
    if (!validation.ok) {
      console.log("[importPackage] validation not ok:", validation.errors);
      return { ...validation, dbResult: undefined };
    }

    const normalized = validation.normalizedSkill!;
    console.log("[importPackage] normalized skill id:", normalized.id, "name:", normalized.name, "category:", normalized.category);

    // 2. Check for duplicate skillId
    const existing = await skillRepo.get(normalized.id);
    if (existing) {
      console.log("[importPackage] DUPLICATE found:", existing.id, existing.name);
      return {
        ...validation,
        errors: [`Skill "${normalized.name}" 已存在 (id: ${normalized.id})。如需重新导入，请先删除现有 Skill。`],
        ok: false,
        dbResult: "duplicate",
      };
    }

    // 3. Persist the imported skill to DB
    try {
      const importedSkill: SkillDefinition = {
        id: normalized.id,
        name: normalized.name,
        description: normalized.description,
        category: normalized.category,
        version: normalized.version,
        kind: "imported",
        icon: "📦",
        entryFile: undefined,
        runtimePattern: normalized.runtimePattern,
        runtimeExecutor: normalized.runtimeExecutor,
        requiredTools: normalized.requiredTools,
        requiredPermissions: normalized.requiredPermissions,
      };
      console.log("[importPackage] saving to DB:", JSON.stringify(importedSkill));
      await skillRepo.save(importedSkill);
      console.log("[importPackage] save SUCCESS");
      return { ...validation, dbResult: "saved" };
    } catch (err) {
      console.log("[importPackage] save ERROR:", String(err));
      return {
        ...validation,
        errors: [`导入失败: ${String(err)}`],
        ok: false,
        dbResult: "error",
        dbError: String(err),
      };
    }
  });

  // ── Read Package File (drag-and-drop path) ─────────────────────────────────
  // Phase Skill-Package-Import-v0-fix: Read a file by absolute path from the
  // renderer (obtained via webUtils.getPathForFile from a dropped File).
  // Returns utf-8 text content. Uses same fs.readFileSync as PICK_PACKAGE_FILE.
  ipcMain.handle("skill:readPackageFile", async (_event, filePath: string): Promise<string> => {
    return fs.readFileSync(filePath, "utf-8");
  });

  // ── Pick Skill Package File ────────────────────────────────────────────────
  // Phase Skill-Package-Import-v0: Opens native file dialog for .json / .woden
  // files, reads the selected file contents, and returns them to the renderer.
  ipcMain.handle(
    SKILL_CHANNELS.PICK_PACKAGE_FILE,
    async (): Promise<{ content: string; fileName: string; filePath: string } | { canceled: true }> => {
      const result = await dialog.showOpenDialog({
        title: "导入 Skill 包",
        properties: ["openFile"],
        filters: [
          { name: "Skill 包文件", extensions: ["json", "woden"] },
          { name: "所有文件", extensions: ["*"] },
        ],
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true };
      }

      const filePath = result.filePaths[0];
      const fileName = path.basename(filePath);
      const content = fs.readFileSync(filePath, "utf-8");
      return { content, fileName, filePath };
    },
  );

  // ── Check Required Tools (Phase Required-Tools Detection) ───────────────────
  ipcMain.handle("skill:checkRequiredTools", async (_event, requiredTools: string[]) => {
    return checkRequiredTools(requiredTools);
  });

  // ── Detect All Environment Tools ──────────────────────────────────────────
  ipcMain.handle("skill:detectEnvironment", async () => {
    const { detectEnvironment } = await import("../services/environmentDetector.js");
    return detectEnvironment();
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