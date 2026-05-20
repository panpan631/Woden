/**
 * File Parsing IPC Handlers
 *
 * Extracted from main/ipc.ts during Phase Pre-Skill-2 Stabilization.
 * Handles reading various file formats for AI context.
 */

import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ipcMain } from "electron";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import type { FileReadResult } from "../../shared/types";

// ── Constants ─────────────────────────────────────────────────────────────────

const TEXT_FILE_EXTENSIONS = new Set([
  ".txt", ".md", ".markdown", ".json", ".csv",
  ".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".rs", ".java",
  ".c", ".cpp", ".cs", ".html", ".css", ".xml", ".yaml", ".yml", ".log"
]);

const DATA_FILE_EXTENSIONS = new Set([".xlsx", ".xls", ".xlsm", ".et", ".ett"]);
const IMAGE_FILE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg"]);

// ── Helpers ───────────────────────────────────────────────────────────────────

function truncateForAi(content: string, maxLength = 30000): string {
  return content.length > maxLength
    ? `${content.slice(0, maxLength)}\n\n[内容已截断，仅保留前 ${maxLength.toLocaleString("zh-CN")} 个字符]`
    : content;
}

function decodeXmlText(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, '"')
    .replace(/'/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function readOfficeZipText(filePath: string, kind: "word" | "ppt"): Promise<string> {
  const buffer = await readFile(filePath);
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files).filter((entry) => {
    if (entry.dir) return false;
    return kind === "word"
      ? entry.name === "word/document.xml"
      : /^ppt\/slides\/slide\d+\.xml$/.test(entry.name);
  });
  const chunks = await Promise.all(
    entries.map(async (entry) => decodeXmlText(await entry.async("string")))
  );
  return truncateForAi(chunks.filter(Boolean).join("\n\n"));
}

async function readPdfText(filePath: string): Promise<string> {
  const buffer = await readFile(filePath);
  const raw = buffer.toString("latin1");
  const matches = [...raw.matchAll(/\(([^()]{2,500})\)\s*Tj/g)].map((m) =>
    m[1].replace(/\\([()\\])/g, "$1")
  );
  if (matches.length === 0) {
    return "已附加 PDF 文件，但未能从该 PDF 中提取可读文本。若它是扫描件，请先转换为可复制文字。";
  }
  return truncateForAi(matches.join("\n"));
}

function buildCsvSummary(filePath: string): string {
  const raw = readFileSync(filePath, "utf-8");
  const lines = raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim() !== "");
  const header = lines[0] ?? "";
  const dataLines = lines.slice(1);
  return `文件：${path.basename(filePath)}\n行数：${dataLines.length}，列：${header}\n前5行样例：\n${dataLines.slice(0, 5).join("\n")}`;
}

function buildExcelSummary(filePath: string): string {
  try {
    const wb = XLSX.readFile(filePath, { cellText: true, cellDates: false });
    const sheetName = wb.SheetNames[0] ?? "";
    const sheet = wb.Sheets[sheetName];
    if (!sheet) return `文件：${path.basename(filePath)}（工作簿为空）`;
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      raw: false,
      defval: ""
    }) as string[][];
    const header = (rows[0] ?? []).join(", ");
    const dataRows = rows.slice(1);
    return `文件：${path.basename(filePath)}${sheetName ? `（工作表：${sheetName}）` : ""}\n行数：${dataRows.length}，列：${header}\n前5行样例：\n${dataRows.slice(0, 5).map((r) => r.join(", ")).join("\n")}`;
  } catch (err) {
    return `文件：${path.basename(filePath)}（读取失败：${err instanceof Error ? err.message : String(err)}）`;
  }
}

async function readFileForAiContext(filePath: string): Promise<FileReadResult> {
  const ext = path.extname(filePath).toLowerCase();
  const name = path.basename(filePath);

  if (ext === ".csv") {
    return { name, path: filePath, type: "data", content: buildCsvSummary(filePath) };
  }

  if (DATA_FILE_EXTENSIONS.has(ext)) {
    return { name, path: filePath, type: "data", content: buildExcelSummary(filePath) };
  }

  if (TEXT_FILE_EXTENSIONS.has(ext)) {
    const content = await readFile(filePath, "utf-8");
    return { name, path: filePath, type: "text", content: truncateForAi(content) };
  }

  if (ext === ".docx") {
    return {
      name, path: filePath, type: "text",
      content: await readOfficeZipText(filePath, "word")
    };
  }

  if (ext === ".pptx") {
    return {
      name, path: filePath, type: "text",
      content: await readOfficeZipText(filePath, "ppt")
    };
  }

  if (ext === ".pdf") {
    return { name, path: filePath, type: "text", content: await readPdfText(filePath) };
  }

  if (IMAGE_FILE_EXTENSIONS.has(ext)) {
    return {
      name, path: filePath, type: "unsupported",
      content: "图片已作为附件加入对话。当前 AI 文本接口无法直接读取图片像素，请在消息中描述图片内容。"
    };
  }

  return {
    name, path: filePath, type: "unsupported",
    content: `暂不支持读取 ${ext || "该"} 格式的正文内容。`
  };
}

// ── Registration ──────────────────────────────────────────────────────────────

export function registerFileParseHandlers(): void {
  ipcMain.handle("workspace:readFileForAi", (_event, filePath: string) =>
    readFileForAiContext(filePath)
  );
}