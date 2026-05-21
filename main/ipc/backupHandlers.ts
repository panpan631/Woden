/**
 * Phase 2-D-6: Backup and Restore IPC Handlers
 *
 * Exposes backup/restore functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 */

import { ipcMain, dialog, type BrowserWindow } from "electron";
import type { BackupResult, ImportMode, ImportOptions, ImportPreview, SelectiveExportOptions } from "../../shared/backupTypes";
import { createBackupService } from "../services/backupService";

// ── IPC Channel Names ─────────────────────────────────────────────────────────

const BACKUP_CHANNELS = {
  EXPORT: "backup:export",
  PREVIEW_IMPORT: "backup:previewImport",
  IMPORT: "backup:import",
} as const;

let pendingImportPath: string | null = null;

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, "");
}

function defaultBackupName(options?: SelectiveExportOptions): string {
  const full = !options || Object.values(options).every(Boolean);
  if (full) return `woden-backup-v9-${dateStamp()}.json`;
  const selected = Object.entries(options)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key)
    .join("-");
  return `woden-backup-v9-${selected || "empty"}-${dateStamp()}.json`;
}

// ── Handler Registration ──────────────────────────────────────────────────────

/**
 * Register all backup-related IPC handlers.
 * Call once during app initialization (main process).
 */
export function registerBackupHandlers(getMainWindow: () => BrowserWindow | null): void {
  // ── Export Backup ───────────────────────────────────────────────────────────
  ipcMain.handle(BACKUP_CHANNELS.EXPORT, async (_event, options?: SelectiveExportOptions): Promise<BackupResult> => {
    const mainWindow = getMainWindow();
    if (!mainWindow) {
      return { success: false, error: "主窗口不可用" };
    }

    try {
      // Open save dialog
      const result = await dialog.showSaveDialog(mainWindow, {
        title: "导出备份",
        defaultPath: defaultBackupName(options),
        filters: [
          { name: "JSON 备份文件", extensions: ["json"] },
          { name: "所有文件", extensions: ["*"] },
        ],
      });

      if (result.canceled || !result.filePath) {
        return { success: false, error: "用户取消了导出" };
      }

      // Create backup service and export
      const backupService = await createBackupService();
      const exportResult = await backupService.exportBackup(result.filePath, options);

      return exportResult;
    } catch (err) {
      const message = err instanceof Error ? err.message : "未知错误";
      return { success: false, error: `导出备份失败: ${message}` };
    }
  });

  ipcMain.handle(BACKUP_CHANNELS.PREVIEW_IMPORT, async (): Promise<ImportPreview | null> => {
    const mainWindow = getMainWindow();
    if (!mainWindow) return null;

    const result = await dialog.showOpenDialog(mainWindow, {
      title: "选择备份文件",
      filters: [
        { name: "JSON 备份文件", extensions: ["json"] },
        { name: "所有文件", extensions: ["*"] },
      ],
      properties: ["openFile"],
    });

    if (result.canceled || result.filePaths.length === 0) return null;
    pendingImportPath = result.filePaths[0];
    const backupService = await createBackupService();
    return backupService.previewImport(pendingImportPath);
  });

  // ── Import Backup ───────────────────────────────────────────────────────────
  ipcMain.handle(BACKUP_CHANNELS.IMPORT, async (_event, modeOrOptions: ImportMode | ImportOptions = "merge"): Promise<BackupResult> => {
    const mainWindow = getMainWindow();
    if (!mainWindow) {
      return { success: false, error: "主窗口不可用" };
    }

    try {
      // Create backup service and import
      if (!pendingImportPath) {
        const result = await dialog.showOpenDialog(mainWindow, {
          title: "导入备份",
          filters: [
            { name: "JSON 备份文件", extensions: ["json"] },
            { name: "所有文件", extensions: ["*"] },
          ],
          properties: ["openFile"],
        });
        if (result.canceled || result.filePaths.length === 0) {
          return { success: false, error: "用户取消了导入" };
        }
        pendingImportPath = result.filePaths[0];
      }
      const backupService = await createBackupService();
      const importResult = await backupService.importBackup(pendingImportPath, modeOrOptions);
      pendingImportPath = null;
      return importResult;
    } catch (err) {
      const message = err instanceof Error ? err.message : "未知错误";
      return { success: false, error: `导入备份失败: ${message}` };
    }
  });
}