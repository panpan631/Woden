/**
 * toolDownloadHandlers — IPC handlers for safe tool download / page open.
 *
 * Authority:
 *   - main process only — uses shell.openExternal and safe HTTP download
 *   - no shell, no subprocess, no install, no repair
 *   - only open URL or download to Downloads/Woden
 *   - renderer has zero execution authority
 */

import { ipcMain, BrowserWindow } from "electron";
import { openDownloadPage, downloadTool, getDownloadDir } from "../services/toolDownloadService";

// ── Register IPC handlers ──────────────────────────────────────────────────

export function registerToolDownloadHandlers(): void {
  /**
   * Open a download page in the user's default browser.
   * Used when no direct download URL is available.
   */
  ipcMain.handle("tool:openDownloadPage", async (_event, url: string) => {
    await openDownloadPage(url);
  });

  /**
   * Download a tool installer to Downloads/Woden.
   * If the URL is not a safe direct download (not a download page),
   * fall back to opening in browser instead.
   *
   * IPC: tool:downloadTool
   * Request: { toolName: string; downloadUrl: string }
   * Response streamed via events to renderer.
   */
  ipcMain.handle("tool:downloadTool", async (event, { toolName, downloadUrl }: { toolName: string; downloadUrl: string }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) {
      throw new Error("No window context");
    }

    try {
      const filePath = await downloadTool(toolName, downloadUrl, (downloadEvent) => {
        // Send progress/complete/error events back to renderer
        if (win && !win.isDestroyed()) {
          win.webContents.send("tool:download-event", {
            toolName,
            ...downloadEvent,
          });
        }
      });

      return { success: true, filePath };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "下载失败",
      };
    }
  });

  /**
   * Get the Woden download directory path.
   */
  ipcMain.handle("tool:getDownloadDir", async () => {
    return getDownloadDir();
  });
}