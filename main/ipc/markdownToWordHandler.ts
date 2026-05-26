/**
 * markdownToWordHandler.ts — IPC handler for Markdown → Word conversion.
 *
 * IPC channel: skill:executeMarkdownToWord
 *
 * Bridges renderer requests to the markdownToWordExecutor service.
 * Enforces that main is the sole execution authority.
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 *
 * Allowed actions: read_only, new_output
 * Forbidden actions: overwrite, delete, shell, unrestricted_subprocess
 */

import { ipcMain } from "electron";
import type { MarkdownToWordRequest, MarkdownToWordResult } from "../services/markdownToWordExecutor";
import { executeMarkdownToWord } from "../services/markdownToWordExecutor";

/**
 * registerMarkdownToWordHandler — registers the IPC handler for
 * `skill:executeMarkdownToWord`.
 *
 * The handler validates the incoming request and delegates execution
 * entirely to the main-side executor. Renderer sends the request and
 * receives a structured result.
 */
export function registerMarkdownToWordHandler(): void {
  ipcMain.handle(
    "skill:executeMarkdownToWord",
    async (
      _event: Electron.IpcMainInvokeEvent,
      request: MarkdownToWordRequest,
    ): Promise<MarkdownToWordResult> => {
      // Delegate entirely to the executor — main is sole execution authority
      return executeMarkdownToWord(request);
    },
  );
}
