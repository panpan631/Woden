/**
 * File parser service — extracts text content from local files.
 * Supports: txt, md, json, csv, xlsx, pdf, docx
 * Enforces size limits and graceful error handling.
 *
 * Uses a FileSystemAdapter interface for dependency injection,
 * making it testable without mocking Node built-in ESM modules.
 */

import path from "node:path";

// ── Constants ─────────────────────────────────────────────────────────────────

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_TEXT_CHARS = 50_000;

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FileSystemAdapter {
  readFile(filePath: string): Promise<Buffer>;
  statSync(filePath: string): { size: number };
}

export interface ParsedFileInfo {
  /** Original file path */
  filePath: string;
  /** File name (basename) */
  name: string;
  /** Successfully parsed? */
  success: boolean;
  /** MIME type / format */
  type: "text" | "data" | "binary" | "unsupported";
  /** Extracted text content (truncated to MAX_TEXT_CHARS) */
  content?: string;
  /** Error message if failed */
  error?: string;
}

/** Supported file extensions */
const SUPPORTED_EXTENSIONS = new Set([
  ".txt", ".md", ".json", ".csv", ".xlsx", ".pdf", ".docx",
]);

// ── Default adapter (Node.js) ─────────────────────────────────────────────────

function createNodeAdapter(): FileSystemAdapter {
  // Dynamic require to avoid Vite bundling issues
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require("node:fs");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fsPromises = require("node:fs/promises");
  return {
    readFile: (fp: string) => fsPromises.readFile(fp),
    statSync: (fp: string) => fs.statSync(fp),
  };
}

let _adapter: FileSystemAdapter = createNodeAdapter();

/**
 * Override the file system adapter (for testing or custom environments).
 */
export function setFileSystemAdapter(adapter: FileSystemAdapter): void {
  _adapter = adapter;
}

/**
 * Reset to the default Node.js adapter.
 */
export function resetFileSystemAdapter(): void {
  _adapter = createNodeAdapter();
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Check if a file extension is supported by the parser.
 */
export function isFileSupported(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return SUPPORTED_EXTENSIONS.has(ext);
}

/**
 * Check if a file is within the allowed size limit.
 */
export function isFileWithinSizeLimit(filePath: string): boolean {
  try {
    return _adapter.statSync(filePath).size <= MAX_FILE_SIZE_BYTES;
  } catch {
    return false;
  }
}

/**
 * Parse a file and extract its text content.
 * Returns a ParsedFileInfo with the extracted content or an error.
 */
export async function parseFile(filePath: string): Promise<ParsedFileInfo> {
  const name = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();

  const result: ParsedFileInfo = { filePath, name, success: false, type: "unsupported" };

  try {
    // Check if supported
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      result.error = `不支持的文件格式: ${ext}。支持的格式: ${[...SUPPORTED_EXTENSIONS].join(", ")}`;
      return result;
    }

    // Check size
    if (!isFileWithinSizeLimit(filePath)) {
      result.error = `文件过大（超过 ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB）`;
      return result;
    }

    // Parse based on extension
    switch (ext) {
      case ".txt":
      case ".md":
        result.content = await parseTextFile(filePath);
        result.type = "text";
        break;
      case ".json":
        result.content = await parseJsonFile(filePath);
        result.type = "data";
        break;
      case ".csv":
        result.content = await parseCsvFile(filePath);
        result.type = "data";
        break;
      case ".xlsx":
        result.content = await parseXlsxFile(filePath);
        result.type = "data";
        break;
      case ".pdf":
        result.content = await parsePdfFile(filePath);
        result.type = "text";
        break;
      case ".docx":
        result.content = await parseDocxFile(filePath);
        result.type = "text";
        break;
      default:
        result.error = `不支持的文件格式: ${ext}`;
        return result;
    }

    // Truncate if needed
    if (result.content && result.content.length > MAX_TEXT_CHARS) {
      result.content = result.content.slice(0, MAX_TEXT_CHARS) +
        `\n\n[... 因内容过长已截断，原长度 ${result.content.length} 字符]`;
    }

    result.success = true;
    return result;
  } catch (err) {
    result.error = err instanceof Error ? err.message : "文件解析失败";
    return result;
  }
}

/**
 * Parse multiple files in parallel.
 */
export async function parseFiles(filePaths: string[]): Promise<ParsedFileInfo[]> {
  return Promise.all(filePaths.map((fp) => parseFile(fp)));
}

// ── Format-specific parsers ───────────────────────────────────────────────────

async function parseTextFile(filePath: string): Promise<string> {
  const buffer = await _adapter.readFile(filePath);
  return buffer.toString("utf-8");
}

async function parseJsonFile(filePath: string): Promise<string> {
  const buffer = await _adapter.readFile(filePath);
  const raw = buffer.toString("utf-8");
  try {
    const parsed = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

async function parseCsvFile(filePath: string): Promise<string> {
  const buffer = await _adapter.readFile(filePath);
  const text = buffer.toString("utf-8");
  const lines = text.split(/\r?\n/).filter((l: string) => l.trim());
  // Format as a readable table
  return lines.slice(0, 200).map((line: string, i: number) => {
    const cells = line.split(",");
    if (i === 0) {
      return `表头: ${cells.join(" | ")}`;
    }
    return `行 ${i}: ${cells.join(" | ")}`;
  }).join("\n");
}

async function parseXlsxFile(filePath: string): Promise<string> {
  try {
    const xlsx = await import("xlsx");
    const workbook = xlsx.readFile(filePath);
    const parts: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const json = xlsx.utils.sheet_to_json(sheet, { header: 1 }) as string[][];
      parts.push(`=== 工作表: ${sheetName} ===`);

      // Convert to readable format
      const rows = json.slice(0, 100).map((row: string[], i: number) => {
        const cells = row.map((c: unknown) => String(c ?? ""));
        if (i === 0) return `表头: ${cells.join(" | ")}`;
        return `行 ${i}: ${cells.join(" | ")}`;
      });

      parts.push(rows.join("\n"));
    }

    return parts.join("\n\n");
  } catch (err) {
    throw new Error(`无法解析 Excel 文件: ${err instanceof Error ? err.message : "未知错误"}`);
  }
}

// Dynamic import helper to prevent Vite from eagerly resolving optional deps at transform time
async function importOptionalModule(name: string): Promise<unknown> {
  // Hide the import from Vite's static analysis
  const fn = new Function("spec", "return import(spec)");
  return fn(name);
}

async function parsePdfFile(filePath: string): Promise<string> {
  try {
    // pdf-parse is an optional dependency — may not be installed
    try {
      const pdfParseMod = await importOptionalModule("pdf-parse") as { default?: (dataBuffer: Buffer) => Promise<{ text: string; numpages: number }> };
      const buffer = await _adapter.readFile(filePath);
      // Try both API styles that pdf-parse packages support
      const pdfParse = (pdfParseMod.default ?? pdfParseMod) as (
        dataBuffer: Buffer
      ) => Promise<{ text: string; numpages: number }>;
      const data = await pdfParse(buffer);
      return data.text.slice(0, MAX_TEXT_CHARS);
    } catch {
      // Fallback: return the raw bytes as a note
      const buffer = await _adapter.readFile(filePath);
      return `[PDF 文件: ${path.basename(filePath)}, ${buffer.length} 字节。请安装 pdf-parse 以获得文本提取功能。]`;
    }
  } catch (err) {
    throw new Error(`无法解析 PDF 文件: ${err instanceof Error ? err.message : "未知错误"}`);
  }
}

async function parseDocxFile(filePath: string): Promise<string> {
  try {
    // mammoth is an optional dependency — may not be installed
    try {
      const mammothMod = await importOptionalModule("mammoth");
      const buffer = await _adapter.readFile(filePath);
      const mod = mammothMod as Record<string, unknown>;
      const extractor = (mod.default ?? mod) as { extractRawText: (opts: { buffer: Buffer }) => Promise<{ value: string }> };
      const result = await extractor.extractRawText({ buffer });
      return result.value.slice(0, MAX_TEXT_CHARS);
    } catch {
      const buffer = await _adapter.readFile(filePath);
      return `[DOCX 文件: ${path.basename(filePath)}, ${buffer.length} 字节。请安装 mammoth 以获得文本提取功能。]`;
    }
  } catch (err) {
    throw new Error(`无法解析 DOCX 文件: ${err instanceof Error ? err.message : "未知错误"}`);
  }
}
