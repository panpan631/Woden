/**
 * File Parsing IPC Handlers
 *
 * Extracted from main/ipc.ts during Phase Pre-Skill-2 Stabilization.
 * Handles reading various file formats for AI context.
 *
 * Phase AI-Chat-Enhanced Sprint 1: Delegates to main/services/fileParser.ts
 * for unified parsing (PDF, DOCX, PPTX, images, etc. now use real parsers).
 */

import { ipcMain } from "electron";
import { parseFile } from "../services/fileParser";
import type { FileReadResult } from "../../shared/types";

// ── Mapping ───────────────────────────────────────────────────────────────────

/**
 * Convert ParsedFileInfo to the legacy FileReadResult shape.
 */
function toFileReadResult(result: Awaited<ReturnType<typeof parseFile>>): FileReadResult {
  if (result.type === "unsupported") {
    return {
      name: result.name,
      path: result.filePath,
      type: "unsupported",
      content: result.error ?? result.previewText ?? `暂不支持读取该格式的正文内容。`,
    };
  }

  if (result.type === "binary") {
    // Images: return preview text
    return {
      name: result.name,
      path: result.filePath,
      type: "unsupported",
      content: result.previewText ?? `已附加图片文件: ${result.name}`,
    };
  }

  // text | data
  return {
    name: result.name,
    path: result.filePath,
    type: result.type as "text" | "data",
    content: result.content ?? `文件已读取，但未提取到文本内容: ${result.name}`,
  };
}

// ── Handler ───────────────────────────────────────────────────────────────────

async function readFileForAiContext(filePath: string): Promise<FileReadResult> {
  const parsed = await parseFile(filePath);
  return toFileReadResult(parsed);
}

// ── Registration ──────────────────────────────────────────────────────────────

export function registerFileParseHandlers(): void {
  ipcMain.handle("workspace:readFileForAi", (_event, filePath: string) =>
    readFileForAiContext(filePath)
  );
}