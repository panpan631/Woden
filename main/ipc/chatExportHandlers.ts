/**
 * Chat Export IPC Handlers
 *
 * Extracted from main/ipc.ts during Phase Pre-Skill-2 Stabilization.
 * Handles Markdown, Word, and PDF export with file dialog integration.
 */

import { dialog, ipcMain } from "electron";
import { writeFile } from "node:fs/promises";
import type { ChatMessage } from "../../shared/types";
import { buildChatMarkdown, exportChatToPdf, exportChatToWord } from "../exportChat";

function safeFileBaseName(name: string): string {
  return (name || "导出文件").replace(/[<>:"/\\|?*\x00-\x1F]/g, "_");
}

export function registerChatExportHandlers(): void {
  ipcMain.handle(
    "chat:exportMarkdown",
    async (_event, workspaceName: string, messages: ChatMessage[]) => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: "导出 Markdown 聊天记录",
        defaultPath: `${safeFileBaseName(workspaceName)}-聊天记录.md`,
        filters: [{ name: "Markdown 文件", extensions: ["md"] }]
      });
      if (canceled || !filePath) return { canceled: true };
      await writeFile(filePath, buildChatMarkdown(workspaceName, messages), "utf-8");
      return { canceled: false, filePath };
    }
  );

  ipcMain.handle(
    "chat:exportWord",
    async (_event, workspaceName: string, messages: ChatMessage[]) => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: "导出 Word 聊天记录",
        defaultPath: `${safeFileBaseName(workspaceName)}-聊天记录.docx`,
        filters: [{ name: "Word 文档", extensions: ["docx"] }]
      });
      if (canceled || !filePath) return { canceled: true };
      await exportChatToWord(workspaceName, messages, filePath);
      return { canceled: false, filePath };
    }
  );

  ipcMain.handle(
    "chat:exportPdf",
    async (_event, workspaceName: string, messages: ChatMessage[]) => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: "导出 PDF 聊天记录",
        defaultPath: `${safeFileBaseName(workspaceName)}-聊天记录.pdf`,
        filters: [{ name: "PDF 文件", extensions: ["pdf"] }]
      });
      if (canceled || !filePath) return { canceled: true };
      await exportChatToPdf(workspaceName, messages, filePath);
      return { canceled: false, filePath };
    }
  );
}