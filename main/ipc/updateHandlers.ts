/**
 * Update Notification IPC Handlers — Phase 3-B
 *
 * Registers IPC handlers for update checking and opening download pages.
 * Channels: update:check, update:openDownloadPage
 */

import { ipcMain, shell } from "electron";
import { checkForUpdates, type UpdateInfo } from "../services/updateChecker";

/**
 * Register all update-related IPC handlers.
 * Must be called during app initialization (e.g., in main/index.ts).
 */
export function registerUpdateHandlers(appVersion: string): void {
  ipcMain.handle("update:check", async (): Promise<UpdateInfo | null> => {
    return checkForUpdates(appVersion);
  });

  ipcMain.handle(
    "update:openDownloadPage",
    async (_event, url: string): Promise<void> => {
      await shell.openExternal(url);
    },
  );
}
