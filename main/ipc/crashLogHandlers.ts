/**
 * Crash Log IPC Handlers — Phase 3-C
 *
 * Registers IPC handlers for crash log operations.
 * Channels: crashLog:getLogs, crashLog:clearLogs, crashLog:getLogCount, crashLog:getFilePath
 */

import { ipcMain } from "electron";
import { CrashLogger } from "../services/crashLogger";
import type { CrashLogEntry } from "../../shared/types";

/**
 * Register all crash-log-related IPC handlers.
 * Must be called after CrashLogger.init() during app initialization.
 */
export function registerCrashLogHandlers(): void {
  ipcMain.handle("crashLog:getLogs", async (): Promise<CrashLogEntry[]> => {
    const logger = CrashLogger.getInstance();
    return logger.getLogs();
  });

  ipcMain.handle("crashLog:clearLogs", async (): Promise<void> => {
    const logger = CrashLogger.getInstance();
    logger.clearLogs();
  });

  ipcMain.handle("crashLog:getLogCount", async (): Promise<number> => {
    const logger = CrashLogger.getInstance();
    return logger.getLogCount();
  });

  ipcMain.handle("crashLog:getFilePath", async (): Promise<string> => {
    const logger = CrashLogger.getInstance();
    return logger.getFilePath();
  });
}
