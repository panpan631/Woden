/**
 * File parser service — extracts text content from local files.
 * Supports: txt, md, markdown, json, csv, xlsx, xls, xlsm, et, ett,
 *           pdf, docx, pptx, png, jpg, jpeg, gif, webp, bmp, svg
 * Enforces size limits and graceful error handling.
 *
 * Uses a FileSystemAdapter interface for dependency injection,
 * making it testable without mocking Node built-in ESM modules.
 *
 * Phase AI-Chat-Enhanced Sprint 1: Extended with image support,
 * PPTX parsing via JSZip, activated pdf-parse and mammoth.
 */

import path from "node:path";

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB for text/data files
const MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB for image files
/**
 * Maximum characters sent to AI context per request.
 * Storage has no character limit — full content is always preserved.
 * This constant is retained for AI context-budgeting callers only.
 */
export const MAX_TEXT_CHARS = 50_000;

/** MIME type map for supported image extensions */
const IMAGE_MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
};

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
  /** Extracted text content (complete — never truncated for storage) */
  content?: string;
  /** Error message if failed */
  error?: string;
  /** MIME type of the file */
  mimeType?: string;
  /** File size in bytes */
  sizeBytes?: number;
  /** Preview text for binary/image files */
  previewText?: string;
  /** Base64-encoded data for image/binary files */
  base64Data?: string;
  /** Additional metadata (e.g., PDF pages, image dimensions) */
  metadata?: Record<string, unknown>;
}

/** Supported file extensions */
const SUPPORTED_EXTENSIONS = new Set([
  // Text
  ".txt", ".md", ".markdown",
  // Data
  ".json", ".csv", ".xlsx", ".xls", ".xlsm", ".et", ".ett",
  // Documents
  ".pdf", ".docx", ".pptx",
  // Images
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg",
]);

/** Image extensions — require different size limit and return base64 */
const IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg",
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
 * Images have a 20MB limit; all other files have a 10MB limit.
 */
function isFileWithinSizeLimit(filePath: string, ext: string): boolean {
  try {
    const size = _adapter.statSync(filePath).size;
    const max = IMAGE_EXTENSIONS.has(ext) ? MAX_IMAGE_SIZE_BYTES : MAX_FILE_SIZE_BYTES;
    return size <= max;
  } catch {
    return false;
  }
}

/**
 * Get the file size in bytes. Returns undefined on failure.
 */
function getFileSize(filePath: string): number | undefined {
  try {
    return _adapter.statSync(filePath).size;
  } catch {
    return undefined;
  }
}

/**
 * Get the MIME type for a given file extension.
 */
export function getMimeType(ext: string): string | undefined {
  if (IMAGE_EXTENSIONS.has(ext)) {
    return IMAGE_MIME_MAP[ext];
  }
  switch (ext) {
    case ".pdf": return "application/pdf";
    case ".docx": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case ".pptx": return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    case ".xlsx": case ".xls": case ".xlsm": case ".et": case ".ett":
      return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    case ".csv": return "text/csv";
    case ".json": return "application/json";
    case ".txt": return "text/plain";
    case ".md": case ".markdown": return "text/markdown";
    default: return undefined;
  }
}

/**
 * Parse a file and extract its text content.
 * Returns a ParsedFileInfo with the extracted content or an error.
 */
export async function parseFile(filePath: string): Promise<ParsedFileInfo> {
  const name = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();

  // Cache file size to avoid multiple statSync calls (important for mocking in tests)
  const fileSize = getFileSize(filePath);

  const result: ParsedFileInfo = {
    filePath,
    name,
    success: false,
    type: "unsupported",
    sizeBytes: fileSize,
  };

  try {
    // Check if supported
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      result.error = `不支持的文件格式: ${ext}。支持的格式: ${[...SUPPORTED_EXTENSIONS].join(", ")}`;
      return result;
    }

    // Set MIME type
    result.mimeType = getMimeType(ext);

    // Check size (use cached fileSize)
    if (fileSize !== undefined) {
      const max = IMAGE_EXTENSIONS.has(ext) ? MAX_IMAGE_SIZE_BYTES : MAX_FILE_SIZE_BYTES;
      if (fileSize > max) {
        const maxMB = IMAGE_EXTENSIONS.has(ext)
          ? MAX_IMAGE_SIZE_BYTES / 1024 / 1024
          : MAX_FILE_SIZE_BYTES / 1024 / 1024;
        result.error = `文件过大（超过 ${maxMB}MB）`;
        return result;
      }
    }

    // ── Image files ──
    if (IMAGE_EXTENSIONS.has(ext)) {
      const buffer = await _adapter.readFile(filePath);
      const base64 = buffer.toString("base64");
      result.type = "binary";
      result.base64Data = base64;
      result.sizeBytes = buffer.length;

      if (buffer.length > 2 * 1024 * 1024) {
        result.previewText = `[图片: ${name}, ${(buffer.length / 1024 / 1024).toFixed(1)}MB — 图片大于 2MB，可能影响传输速度]`;
      } else {
        result.previewText = `[图片: ${name}, ${(buffer.length / 1024).toFixed(1)}KB]`;
      }
      result.success = true;
      return result;
    }

    // ── Text / Data / Document files ──
    switch (ext) {
      case ".txt":
      case ".md":
      case ".markdown":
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
      case ".xls":
      case ".xlsm":
      case ".et":
      case ".ett":
        result.content = await parseXlsxFile(filePath);
        result.type = "data";
        break;
      case ".pdf":
        result.content = await parsePdfFile(filePath, result);
        result.type = "text";
        break;
      case ".docx":
        result.content = await parseDocxFile(filePath);
        result.type = "text";
        break;
      case ".pptx":
        result.content = await parsePptxFile(filePath);
        result.type = "text";
        break;
      default:
        result.error = `不支持的文件格式: ${ext}`;
        return result;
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
  return lines.map((line: string, i: number) => {
    const cells = line.split(",");
    if (i === 0) {
      return `表头: ${cells.join(" | ")}`;
    }
    return `行 ${i}: ${cells.join(" | ")}`;
  }).join("\n");
}

async function parseXlsxFile(filePath: string): Promise<string> {
  try {
    const buffer = await _adapter.readFile(filePath);
    const xlsxMod = await import("xlsx");
    const xlsx = (xlsxMod.default ?? xlsxMod) as {
      read: (data: Buffer, opts: { type: "buffer" }) => {
        SheetNames: string[];
        Sheets: Record<string, unknown>;
      };
      utils: {
        sheet_to_json: (sheet: unknown, opts: { header: 1 }) => unknown[][];
      };
    };
    const workbook = xlsx.read(buffer, { type: "buffer" });
    const parts: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const json = xlsx.utils.sheet_to_json(sheet, { header: 1 }) as string[][];
      parts.push(`=== 工作表: ${sheetName} ===`);

      const rows = json.map((row: string[], i: number) => {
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

// ── PDF parsing (pdf-parse v2 — class-based API) ─────────────────────────────
//
// pdf-parse v2 replaced the default-function export with a PDFParse class:
//   new PDFParse({ data: Uint8Array }).getText() → TextResult { text, total }
// The old v1 pattern `pdfParse(buffer)` no longer works.

async function parsePdfFile(filePath: string, result: ParsedFileInfo): Promise<string> {
  try {
    const buffer = await _adapter.readFile(filePath);

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParseMod = require("pdf-parse") as {
      PDFParse?: new (opts: { data: Uint8Array }) => {
        getText(params?: unknown): Promise<{ text: string; total: number }>;
        destroy(): Promise<void>;
      };
      default?: {
        PDFParse?: new (opts: { data: Uint8Array }) => {
          getText(params?: unknown): Promise<{ text: string; total: number }>;
          destroy(): Promise<void>;
        };
      };
    };

    const PDFParseClass = pdfParseMod.PDFParse ?? pdfParseMod.default?.PDFParse;
    if (!PDFParseClass) {
      throw new Error("pdf-parse 模块加载失败：找不到 PDFParse 类，请检查包版本");
    }

    const parser = new PDFParseClass({ data: new Uint8Array(buffer) });
    let text = "";
    let numpages = 0;
    try {
      const textResult = await parser.getText();
      text = textResult.text ?? "";
      numpages = textResult.total ?? 0;
    } finally {
      await parser.destroy().catch(() => {});
    }

    if (!result.metadata) result.metadata = {};
    result.metadata.numpages = numpages;

    return text;
  } catch (err) {
    throw new Error(`无法解析 PDF 文件: ${err instanceof Error ? err.message : "未知错误"}`);
  }
}

// ── DOCX parsing (activated with mammoth) ─────────────────────────────────────

async function parseDocxFile(filePath: string): Promise<string> {
  try {
    const mammoth = await import("mammoth");
    const buffer = await _adapter.readFile(filePath);
    const extractor = (mammoth.default ?? mammoth) as {
      extractRawText: (opts: { buffer: Buffer }) => Promise<{ value: string }>;
    };
    const result = await extractor.extractRawText({ buffer });
    return result.value;
  } catch (err) {
    throw new Error(`无法解析 DOCX 文件: ${err instanceof Error ? err.message : "未知错误"}`);
  }
}

// ── PPTX parsing (using JSZip + XML slide text extraction) ────────────────────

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

async function parsePptxFile(filePath: string): Promise<string> {
  try {
    const JSZip = (await import("jszip")).default;
    const buffer = await _adapter.readFile(filePath);
    const zip = await JSZip.loadAsync(buffer);

    // Sort slide entries to preserve order
    const slideRegex = /^ppt\/slides\/slide(\d+)\.xml$/;
    const slideEntries = Object.keys(zip.files)
      .filter((name) => slideRegex.test(name))
      .sort((a, b) => {
        const numA = parseInt(a.match(slideRegex)?.[1] ?? "0", 10);
        const numB = parseInt(b.match(slideRegex)?.[1] ?? "0", 10);
        return numA - numB;
      });

    const slideTexts: string[] = [];
    for (let i = 0; i < slideEntries.length; i++) {
      const entryName = slideEntries[i];
      const xml = await zip.files[entryName].async("string");
      const text = decodeXmlText(xml);
      if (text) {
        slideTexts.push(`--- 第 ${i + 1} 页 ---\n${text}`);
      }
    }

    if (slideTexts.length === 0) {
      return `[PPTX 文件: ${path.basename(filePath)}，未能提取到幻灯片文字内容]`;
    }

    return slideTexts.join("\n\n");
  } catch (err) {
    throw new Error(`无法解析 PPTX 文件: ${err instanceof Error ? err.message : "未知错误"}`);
  }
}