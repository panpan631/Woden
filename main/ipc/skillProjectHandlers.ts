import { ipcMain, dialog } from "electron";
import * as skillProjectRepository from "../../database/skillProjectRepository";
import * as fs from "fs";
import * as path from "path";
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
  EXPORT: "skillProject:export",
  EXPORT_PROMPT: "skillProject:exportPrompt",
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

// ── Export handler ──────────────────────────────────────────────────────────

ipcMain.handle(
  CHANNELS.EXPORT,
  async (_event, projectId: string, format: string): Promise<{ success: boolean; filePath?: string } | null> => {
    const project = skillProjectRepository.getProject(projectId);
    if (!project) return null;

    // Build export data
    const formData = JSON.parse(project.formData || "{}");
    const exportData = {
      id: project.id,
      skillId: project.skillId,
      name: project.tabLabel,
      modeId: project.modeId,
      formData: formData,
      aiAnalysis: project.aiAnalysis ? JSON.parse(project.aiAnalysis) : null,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      exportedAt: new Date().toISOString(),
    };

    // Determine file extension and filter
    const extMap: Record<string, string> = {
      pdf: ".json",
      word: ".json",
      txt: ".txt",
      markdown: ".md",
      json: ".json",
    };

    const ext = extMap[format] || ".json";
    const defaultName = `${project.tabLabel || "skill-project"}${ext}`;

    const result = await dialog.showSaveDialog({
      title: "导出技能项目",
      defaultPath: defaultName,
      filters: format === "json" || format === "pdf" || format === "word"
        ? [{ name: "JSON 文件", extensions: ["json"] }]
        : format === "txt"
        ? [{ name: "文本文件", extensions: ["txt"] }]
        : [{ name: "Markdown 文件", extensions: ["md"] }],
    });

    if (result.canceled || !result.filePath) return { success: false };

    // Write content
    let content: string;
    if (format === "json" || format === "pdf" || format === "word") {
      content = JSON.stringify(exportData, null, 2);
    } else if (format === "txt") {
      const lines: string[] = [
        `# ${exportData.name}`,
        `模式: ${exportData.modeId}`,
        `导出时间: ${exportData.exportedAt}`,
        "",
        "---",
        "",
      ];
      for (const [key, value] of Object.entries(exportData.formData)) {
        lines.push(`${key}: ${String(value)}`);
      }
      if (exportData.aiAnalysis) {
        lines.push("", "---", "", "AI 分析:");
        lines.push(String(exportData.aiAnalysis));
      }
      content = lines.join("\n");
    } else {
      const lines: string[] = [
        `# ${exportData.name}`,
        ``,
        `**模式**: ${exportData.modeId}`,
        `**导出时间**: ${exportData.exportedAt}`,
        ``,
        `---`,
        ``,
      ];
      for (const [key, value] of Object.entries(exportData.formData)) {
        lines.push(`## ${key}`, ``, `${String(value)}`, ``);
      }
      if (exportData.aiAnalysis) {
        lines.push(`---`, ``, `## AI 分析`, ``, String(exportData.aiAnalysis));
      }
      content = lines.join("\n");
    }

    try {
      fs.writeFileSync(result.filePath, content, "utf-8");
      return { success: true, filePath: result.filePath };
    } catch (err) {
      console.error("Export failed:", err);
      return { success: false };
    }
  }
);

ipcMain.handle(
  CHANNELS.EXPORT_PROMPT,
  async (_event, defaultName: string, content: string): Promise<{ success: boolean; filePath?: string } | null> => {
    const result = await dialog.showSaveDialog({
      title: "保存完整 Prompt",
      defaultPath: defaultName,
      filters: [{ name: "文本文件", extensions: ["txt"] }],
    });
    if (result.canceled || !result.filePath) return { success: false };
    try {
      fs.writeFileSync(result.filePath, content, "utf-8");
      return { success: true, filePath: result.filePath };
    } catch (error) {
      console.error("Export prompt failed:", error);
      return { success: false };
    }
  }
);

export function getSkillProjectChannels(): string[] {
  return Object.values(CHANNELS);
}
