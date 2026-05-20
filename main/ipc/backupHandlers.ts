/**
 * Phase 2-D-6: Backup and Restore IPC Handlers
 *
 * Exposes backup/restore functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 */

import { ipcMain, dialog, type BrowserWindow } from "electron";
import type { BackupResult } from "../../shared/backupTypes";
import { createBackupService } from "../services/backupService";

// ── IPC Channel Names ─────────────────────────────────────────────────────────

export const BACKUP_CHANNELS = {
  EXPORT: "backup:export",
  IMPORT: "backup:import",
} as const;

// ── Handler Registration ──────────────────────────────────────────────────────

/**
 * Register all backup-related IPC handlers.
 * Call once during app initialization (main process).
 */
export function registerBackupHandlers(getMainWindow: () => BrowserWindow | null): void {
  // ── Export Backup ───────────────────────────────────────────────────────────
  ipcMain.handle(BACKUP_CHANNELS.EXPORT, async (): Promise<BackupResult> => {
    const mainWindow = getMainWindow();
    if (!mainWindow) {
      return { success: false, error: "主窗口不可用" };
    }

    try {
      // Open save dialog
      const result = await dialog.showSaveDialog(mainWindow, {
        title: "导出备份",
        defaultPath: `woden-backup-${new Date().toISOString().slice(0, 10)}.json`,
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
      const exportResult = await backupService.exportBackup(result.filePath);

      return exportResult;
    } catch (err) {
      const message = err instanceof Error ? err.message : "未知错误";
      return { success: false, error: `导出备份失败: ${message}` };
    }
  });

  // ── Import Backup ───────────────────────────────────────────────────────────
  ipcMain.handle(BACKUP_CHANNELS.IMPORT, async (): Promise<BackupResult> => {
    const mainWindow = getMainWindow();
    if (!mainWindow) {
      return { success: false, error: "主窗口不可用" };
    }

    try {
      // Open file dialog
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

      // Create backup service and import
      const backupService = await createBackupService();
      const importResult = await backupService.importBackup(result.filePaths[0]);

      return importResult;
    } catch (err) {
      const message = err instanceof Error ? err.message : "未知错误";
      return { success: false, error: `导入备份失败: ${message}` };
    }
  });
}
