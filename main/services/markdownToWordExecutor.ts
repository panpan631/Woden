/**
 * markdownToWordExecutor.ts — Main-side Markdown → Word conversion executor.
 *
 * Converts a Markdown file to a Word (.docx) document using the `docx` Node.js
 * package (already installed). No Python, no subprocess, no shell access.
 *
 * Runtime execution scope:
 * - read_only:   reads the input .md file & local images under the input file's directory
 * - new_output:  creates a new .docx file next to the input (never overwrites)
 *
 * Forbidden:
 * - overwrite: existing files are never overwritten
 * - delete: no files are deleted
 * - shell: no subprocess, no shell access
 * - unrestricted_subprocess: no child process spawning
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */

import { readFile, access, writeFile, mkdir, stat } from "node:fs/promises";
import { resolve, dirname, extname, basename, join } from "node:path";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table as DocxTable,
  TableRow,
  TableCell,
  HeadingLevel,
  ImageRun,
} from "docx";
import type { MarkdownToWordRequest, MarkdownToWordResult, MarkdownToWordImageStat } from "../../shared/markdownToWordTypes";

// Re-export types so consumers can import from this module without knowing shared/
export type { MarkdownToWordRequest, MarkdownToWordResult, MarkdownToWordImageStat };

// ── Path validation ─────────────────────────────────────────────────────────

/**
 * Validates the input path for read_only access.
 *
 * Rules:
 * - Must be an absolute path
 * - Must not contain path traversal characters (.., ~)
 * - Must end with .md extension
 * - File must exist
 */
export async function validateInputPath(
  rawPath: string,
): Promise<{ valid: boolean; reason?: string; normalizedPath?: string }> {
  if (!rawPath || typeof rawPath !== "string" || rawPath.trim() === "") {
    return { valid: false, reason: "输入路径不能为空" };
  }

  const trimmed = rawPath.trim();

  // Reject path traversal
  if (trimmed.includes("..") || trimmed.includes("~")) {
    return { valid: false, reason: `路径遍历拒绝: 输入路径包含 ".." 或 "~"` };
  }

  const normalizedPath = resolve(trimmed);

  // Must be .md extension
  const ext = extname(normalizedPath).toLowerCase();
  if (ext !== ".md") {
    return { valid: false, reason: `请选择 .md 文件。当前文件类型为 "${ext}"` };
  }

  // File must exist
  try {
    await access(normalizedPath);
  } catch {
    return { valid: false, reason: `输入文件不存在: "${normalizedPath}"` };
  }

  return { valid: true, normalizedPath };
}

/**
 * Validates the output path for new_output creation.
 *
 * Rules:
 * - Must be within the same directory as the input file (workspace boundary)
 * - Must not contain path traversal characters (.., ~)
 * - Must end with .docx extension
 * - Must not already exist (no overwrite)
 */
export async function validateOutputPath(
  outputPath: string,
  inputDir: string,
): Promise<{ valid: boolean; reason?: string; normalizedPath?: string }> {
  if (!outputPath || typeof outputPath !== "string" || outputPath.trim() === "") {
    return { valid: false, reason: "输出路径不能为空" };
  }

  const trimmed = outputPath.trim();

  // Reject path traversal
  if (trimmed.includes("..") || trimmed.includes("~")) {
    return { valid: false, reason: `路径遍历拒绝: 输出路径包含 ".." 或 "~"` };
  }

  const normalizedPath = resolve(trimmed);
  const normalizedInputDir = resolve(inputDir);

  // Output must be within the input file's directory (workspace boundary)
  const outputDir = dirname(normalizedPath);
  if (outputDir !== normalizedInputDir) {
    return {
      valid: false,
      reason: `输出路径必须在输入文件所在目录内: "${normalizedPath}" 不在 "${normalizedInputDir}"`,
    };
  }

  // Must have .docx extension
  const ext = extname(normalizedPath).toLowerCase();
  if (ext !== ".docx") {
    return { valid: false, reason: `输出文件扩展名必须为 .docx, 当前为 "${ext}"` };
  }

  // Must not already exist (no overwrite)
  try {
    await access(normalizedPath);
    return { valid: false, reason: `目标位置已经存在同名文件。请修改文件名，或选择其他输出目录。` };
  } catch {
    // File doesn't exist — safe to create
  }

  return { valid: true, normalizedPath };
}

// ── Supported image formats ────────────────────────────────────────────────

const SUPPORTED_IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg"]);

/**
 * Checks if a line is a malformed table separator like |---|---|
 */
function isMalformedTableSeparator(trimmed: string): boolean {
  if (!/^\|[\s\-:|]+\|$/.test(trimmed)) return false;
  if (!trimmed.includes("---")) return false;
  const content = trimmed.slice(1, -1);
  const parts = content.split("|").map((p) => p.trim());
  return parts.length >= 2 && parts.every((p) => /^[\s\-:]*$/.test(p));
}

/**
 * Checks if a line is a horizontal rule (---, ***, ===, ___)
 */
function isHorizontalRule(trimmed: string): boolean {
  return /^[-*=_]{3,}\s*$/.test(trimmed);
}

// ── Markdown parsing (synchronous, no image handling) ──────────────────────

/**
 * parseMarkdownToChildren — converts markdown text to docx Paragraph elements.
 *
 * This is a synchronous function used by the old tests. Image handling is done
 * separately via the two-pass approach in executeMarkdownToWord.
 *
 * Supported syntax (v0):
 * - # / ## / ### / #### headings → Word heading styles 1-4
 * - "- item" → bullet list
 * - "1. item" → numbered list
 * - fenced code blocks (```) → monospace paragraphs
 * - Markdown tables → Word Table or clean plain text rows
 * - --- horizontal rule → clean horizontal rule
 * - blank line → empty paragraph
 * - other lines → normal paragraph
 */
export function parseMarkdownToChildren(
  markdown: string,
): (Paragraph | DocxTable)[] {
  const lines = markdown.split("\n");
  const children: (Paragraph | DocxTable)[] = [];

  let inCodeFence = false;
  const codeLines: string[] = [];
  let inTable = false;
  const tableRows: string[][] = [];

  function flushCodeFence() {
    if (codeLines.length > 0) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          indent: { left: 360 },
          children: codeLines.map((cl, ci) =>
            new TextRun({
              text: cl + (ci < codeLines.length - 1 ? "\n" : ""),
              font: "Courier New",
              size: 20,
            }),
          ),
        }),
      );
      codeLines.length = 0;
    }
    inCodeFence = false;
  }

  function flushTable() {
    if (tableRows.length === 0) return;
    if (tableRows.length <= 2) {
      // Header + separator or just header → render as plain text
      for (const row of tableRows) {
        const rowText = row.map((c) => c.trim()).filter(Boolean).join("  |  ");
        children.push(new Paragraph({ text: rowText, spacing: { before: 60, after: 60 } }));
      }
    } else {
      try {
        const wordRows: TableRow[] = tableRows.map((row) => {
          const cells = row.map((cellText) => {
            return new TableCell({
              children: [
                new Paragraph({
                  text: cellText.trim(),
                  spacing: { before: 40, after: 40 },
                }),
              ],
            });
          });
          return new TableRow({ children: cells });
        });
        children.push(new DocxTable({ rows: wordRows }));
      } catch {
        for (const row of tableRows) {
          const rowText = row.map((c) => c.trim()).filter(Boolean).join("  |  ");
          children.push(new Paragraph({ text: rowText, spacing: { before: 40, after: 40 } }));
        }
      }
    }
    tableRows.length = 0;
    inTable = false;
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmedLine = rawLine.trim();
    const line = rawLine.trimEnd();

    // ── Code fence ──────────────────────────────────────────────────
    if (trimmedLine.startsWith("```")) {
      if (inCodeFence) {
        flushCodeFence();
      } else {
        flushTable();
        inCodeFence = true;
        codeLines.length = 0;
      }
      continue;
    }

    if (inCodeFence) {
      codeLines.push(rawLine === "" ? "" : rawLine);
      continue;
    }

    // ── Table context ───────────────────────────────────────────────
    if (inTable) {
      if (!trimmedLine.startsWith("|")) {
        flushTable();
      } else if (isMalformedTableSeparator(trimmedLine)) {
        continue; // skip malformed separator
      } else {
        const cells = trimmedLine.slice(1, -1).split("|").map((c) => c.trim());
        tableRows.push(cells);
        continue;
      }
    }

    // Start new table
    if (trimmedLine.startsWith("|") && trimmedLine.endsWith("|")) {
      if (isMalformedTableSeparator(trimmedLine)) {
        continue; // skip orphan separator
      }
      const cells = trimmedLine.slice(1, -1).split("|").map((c) => c.trim());
      if (cells.length >= 2) {
        inTable = true;
        tableRows.length = 0;
        tableRows.push(cells);
        continue;
      }
    }

    // ── Horizontal rule ─────────────────────────────────────────────
    if (isHorizontalRule(trimmedLine)) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: "─────────────────────────",
              font: "Courier New",
              size: 16,
              color: "999999",
            }),
          ],
          spacing: { before: 120, after: 120 },
        }),
      );
      continue;
    }

    // ── Headings ─────────────────────────────────────────────────────
    if (line.startsWith("# ")) {
      children.push(
        new Paragraph({ text: line.slice(2).trimEnd(), heading: HeadingLevel.HEADING_1 }),
      );
      continue;
    }
    if (line.startsWith("## ")) {
      children.push(
        new Paragraph({ text: line.slice(3).trimEnd(), heading: HeadingLevel.HEADING_2 }),
      );
      continue;
    }
    if (line.startsWith("### ")) {
      children.push(
        new Paragraph({ text: line.slice(4).trimEnd(), heading: HeadingLevel.HEADING_3 }),
      );
      continue;
    }
    if (line.startsWith("#### ")) {
      children.push(
        new Paragraph({ text: line.slice(5).trimEnd(), heading: HeadingLevel.HEADING_4 }),
      );
      continue;
    }

    // ── Unordered list ───────────────────────────────────────────────
    if (line.startsWith("- ")) {
      children.push(
        new Paragraph({ text: line.slice(2).trimEnd(), bullet: { level: 0 } }),
      );
      continue;
    }

    // ── Ordered list ─────────────────────────────────────────────────
    const olMatch = line.match(/^(\d+)\.\s+(.*)/);
    if (olMatch) {
      children.push(
        new Paragraph({
          text: olMatch[2].trimEnd(),
          numbering: { reference: "ordered-list", level: 0 },
        }),
      );
      continue;
    }

    // ── Blank line → empty paragraph ─────────────────────────────────
    if (line.trim() === "") {
      children.push(new Paragraph({ text: "" }));
      continue;
    }

    // ── Default: normal paragraph ────────────────────────────────────
    children.push(new Paragraph({ text: line.trimEnd() }));
  }

  // Flush remaining
  if (inCodeFence) flushCodeFence();
  if (inTable) flushTable();

  return children;
}

// ── Image processing (two-pass async) ──────────────────────────────────────

/**
 * Safely extracts a display filename from an image reference.
 * For local paths: returns basename.
 * For URLs: returns the final pathname segment, falling back to host or "网络图片".
 */
function extractImageDisplayName(rawPath: string): string {
  // Check if it's an http/https URL
  if (/^https?:\/\//i.test(rawPath)) {
    try {
      const url = new URL(rawPath);
      const pathname = url.pathname.replace(/\/$/, "");
      const segment = pathname.split("/").filter(Boolean).pop();
      return segment || url.hostname || "网络图片";
    } catch {
      return "网络图片";
    }
  }
  // Local path — use basename
  const parts = rawPath.replace(/\\/g, "/").split("/");
  return parts[parts.length - 1] || rawPath;
}

/**
 * First pass: scan markdown text for image references, validate boundary/format,
 * replace with markers, and collect preliminary stats.
 *
 * Detects http/https URLs early (before local path resolution) so network
 * images are never resolved as local filesystem paths.
 */
async function processImagesInMarkdown(
  markdown: string,
  inputDir: string,
): Promise<{
  processedMarkdown: string;
  imageStats: MarkdownToWordImageStat[];
}> {
  const imageStats: MarkdownToWordImageStat[] = [];
  const normalizedInputDir = resolve(inputDir);

  const processedMarkdown = markdown.replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (_match: string, _altText: string, rawPath: string) => {
      const trimmedPath = rawPath.trim();

      // ── Network image URL detection (before local path resolution) ──
      if (/^https?:\/\//i.test(trimmedPath)) {
        const displayName = extractImageDisplayName(trimmedPath);
        imageStats.push({
          path: trimmedPath,
          embedded: false,
          skipReason: "暂不支持网络图片",
          displayName,
          userFacingMessage: `当前版本暂不支持网络图片：${displayName}`,
        });
        return `[图片未导入：${displayName}]`;
      }

      // Resolve relative to input file directory
      const resolvedPath = resolve(normalizedInputDir, trimmedPath);

      // Boundary check
      if (!resolvedPath.startsWith(normalizedInputDir + "\\") &&
          !resolvedPath.startsWith(normalizedInputDir + "/") &&
          !resolvedPath.startsWith(normalizedInputDir)) {
        const displayName = extractImageDisplayName(trimmedPath);
        imageStats.push({
          path: trimmedPath,
          embedded: false,
          skipReason: "图片路径超出工作区边界",
          displayName,
          userFacingMessage: `图片超出允许目录范围：${displayName}`,
        });
        return `[图片未导入：${displayName}]`;
      }

      // Check file existence first
      const imgExt = extname(resolvedPath).toLowerCase();

      // Extension check
      if (!SUPPORTED_IMAGE_EXTS.has(imgExt)) {
        const displayName = extractImageDisplayName(trimmedPath);
        // Show the original extension in the message when unsupported
        const extLabel = imgExt || "(无扩展名)";
        imageStats.push({
          path: trimmedPath,
          embedded: false,
          skipReason: `不支持的图片格式：${extLabel}（仅支持 png/jpg/jpeg）`,
          displayName,
          userFacingMessage: `暂不支持该图片格式：${displayName}`,
        });
        return `[图片未导入：${displayName}]`;
      }

      // Check file existence (missing local image)
      // Use a synchronous stat check via try/catch — the access check is async but
      // we're inside a synchronous replace callback. We'll rely on the second-pass
      // catch to handle missing files. The second pass sets the userFacingMessage.
      // Note: we cannot await inside this sync callback, so file existence is
      // deferred to the second pass. The first pass extension check already covers
      // most validation.

      // Will be embedded later — replace with marker
      imageStats.push({
        path: resolvedPath, // store resolved path for embedding
        embedded: false,
      });
      return `__WODEN_IMG__${resolvedPath}__END_IMG__`;
    },
  );

  return { processedMarkdown, imageStats };
}

/**
 * Second pass: build docx children from markdown, embedding images where markers exist.
 */
async function buildChildrenWithImages(
  markdown: string,
  _inputDir: string,
  imageStats: MarkdownToWordImageStat[],
): Promise<{
  children: (Paragraph | DocxTable)[];
  finalImageStats: MarkdownToWordImageStat[];
}> {
  const lines = markdown.split("\n");
  const children: (Paragraph | DocxTable)[] = [];
  const finalImageStats: MarkdownToWordImageStat[] = [...imageStats];

  let inCodeFence = false;
  const codeLines: string[] = [];
  let inTable = false;
  const tableRows: string[][] = [];

  function flushCodeFence() {
    if (codeLines.length > 0) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          indent: { left: 360 },
          children: codeLines.map((cl, ci) =>
            new TextRun({
              text: cl + (ci < codeLines.length - 1 ? "\n" : ""),
              font: "Courier New",
              size: 20,
            }),
          ),
        }),
      );
      codeLines.length = 0;
    }
    inCodeFence = false;
  }

  function flushTable() {
    if (tableRows.length === 0) return;
    try {
      const wordRows: TableRow[] = tableRows.map((row) => {
        const cells = row.map((cellText) => {
          return new TableCell({
            children: [
              new Paragraph({
                text: cellText.trim(),
                spacing: { before: 40, after: 40 },
              }),
            ],
          });
        });
        return new TableRow({ children: cells });
      });
      children.push(new DocxTable({ rows: wordRows }));
    } catch {
      for (const row of tableRows) {
        const rowText = row.map((c) => c.trim()).filter(Boolean).join("  |  ");
        children.push(new Paragraph({ text: rowText, spacing: { before: 40, after: 40 } }));
      }
    }
    tableRows.length = 0;
    inTable = false;
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmedLine = rawLine.trim();
    const line = rawLine.trimEnd();

    // ── Code fence ──────────────────────────────────────────────────
    if (trimmedLine.startsWith("```")) {
      if (inCodeFence) {
        flushCodeFence();
      } else {
        flushTable();
        inCodeFence = true;
      }
      continue;
    }
    if (inCodeFence) {
      codeLines.push(rawLine === "" ? "" : rawLine);
      continue;
    }

    // ── Table ───────────────────────────────────────────────────────
    if (inTable) {
      if (!trimmedLine.startsWith("|")) {
        flushTable();
      } else if (isMalformedTableSeparator(trimmedLine)) {
        continue;
      } else {
        tableRows.push(trimmedLine.slice(1, -1).split("|").map((c) => c.trim()));
        continue;
      }
    }
    if (trimmedLine.startsWith("|") && trimmedLine.endsWith("|")) {
      if (isMalformedTableSeparator(trimmedLine)) continue;
      const cells = trimmedLine.slice(1, -1).split("|").map((c) => c.trim());
      if (cells.length >= 2) {
        inTable = true;
        tableRows.length = 0;
        tableRows.push(cells);
        continue;
      }
    }

    // ── Image marker ────────────────────────────────────────────────
    if (trimmedLine.startsWith("__WODEN_IMG__")) {
      const imgPath = trimmedLine
        .replace("__WODEN_IMG__", "")
        .replace("__END_IMG__", "")
        .trim();

      const existingIdx = finalImageStats.findIndex((s) => s.path === imgPath);
      const wasPending = existingIdx >= 0 && !finalImageStats[existingIdx].embedded;

      try {
        const imgBuf = await readFile(imgPath);
        const ext = extname(imgPath).toLowerCase();
        const mimeType = ext === ".png" ? "image/png" : "image/jpeg";

        // Use fixed default dimensions; docx ImageRun handles scaling
        children.push(
          new Paragraph({
            spacing: { before: 60, after: 60 },
            children: [
              new ImageRun({
                data: imgBuf,
                transformation: { width: 400, height: 300 },
                type: mimeType as any,
              }),
            ],
          }),
        );

        if (wasPending) {
          finalImageStats[existingIdx] = { path: imgPath, embedded: true };
        }
      } catch (e) {
        const fname = imgPath.split("/").pop() || imgPath.split("\\").pop() || imgPath;
        children.push(
          new Paragraph({
            text: `[图片未导入：${fname}]`,
            spacing: { before: 60, after: 60 },
            indent: { left: 360 },
          }),
        );
        if (wasPending) {
          // Differentiate between "file not found" (ENOENT) and generic read failure
          const isMissing = e && typeof e === "object" && "code" in e && (e as NodeJS.ErrnoException).code === "ENOENT";
          finalImageStats[existingIdx] = {
            path: finalImageStats[existingIdx].path,
            embedded: false,
            skipReason: isMissing ? "文件不存在" : "文件无法读取",
            userFacingMessage: isMissing ? `未找到图片：${fname}` : `图片无法读取：${fname}`,
          };
        }
      }
      continue;
    }

    // ── Horizontal rule ─────────────────────────────────────────────
    if (isHorizontalRule(trimmedLine)) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: "─────────────────────────",
              font: "Courier New",
              size: 16,
              color: "999999",
            }),
          ],
          spacing: { before: 120, after: 120 },
        }),
      );
      continue;
    }

    // ── Headings ────────────────────────────────────────────────────
    if (line.startsWith("# ")) {
      children.push(new Paragraph({ text: line.slice(2).trimEnd(), heading: HeadingLevel.HEADING_1 }));
      continue;
    }
    if (line.startsWith("## ")) {
      children.push(new Paragraph({ text: line.slice(3).trimEnd(), heading: HeadingLevel.HEADING_2 }));
      continue;
    }
    if (line.startsWith("### ")) {
      children.push(new Paragraph({ text: line.slice(4).trimEnd(), heading: HeadingLevel.HEADING_3 }));
      continue;
    }
    if (line.startsWith("#### ")) {
      children.push(new Paragraph({ text: line.slice(5).trimEnd(), heading: HeadingLevel.HEADING_4 }));
      continue;
    }

    // ── Unordered list ──────────────────────────────────────────────
    if (line.startsWith("- ")) {
      children.push(new Paragraph({ text: line.slice(2).trimEnd(), bullet: { level: 0 } }));
      continue;
    }

    // ── Ordered list ────────────────────────────────────────────────
    const olMatch = line.match(/^(\d+)\.\s+(.*)/);
    if (olMatch) {
      children.push(
        new Paragraph({
          text: olMatch[2].trimEnd(),
          numbering: { reference: "ordered-list", level: 0 },
        }),
      );
      continue;
    }

    // ── Blank line ──────────────────────────────────────────────────
    if (line.trim() === "") {
      children.push(new Paragraph({ text: "" }));
      continue;
    }

    // ── Default: normal paragraph ───────────────────────────────────
    children.push(new Paragraph({ text: line.trimEnd() }));
  }

  if (inCodeFence) flushCodeFence();
  if (inTable) flushTable();

  return { children, finalImageStats };
}

// ── Core Conversion ──────────────────────────────────────────────────────────

/**
 * executeMarkdownToWord — reads a Markdown file and produces a .docx output.
 *
 * Steps:
 * 1. Validate input path (read_only)
 * 2. Read markdown content (read_only)
 * 3. Determine output path
 * 4. Validate output path (new_output, no overwrite)
 * 5. Process images + convert markdown to docx
 * 6. Write output file (new_output)
 * 7. Return structured result with image stats
 */
export async function executeMarkdownToWord(
  request: MarkdownToWordRequest,
): Promise<MarkdownToWordResult> {
  const warnings: string[] = [];
  let imageStats: MarkdownToWordImageStat[] = [];

  // ── Step 1: Validate input path ──────────────────────────────────────────
  const inputValidation = await validateInputPath(request.inputFilePath);
  if (!inputValidation.valid) {
    return {
      success: false,
      inputFile: request.inputFilePath,
      outputFile: null,
      isRealDocx: false,
      isFallback: false,
      blockedReason: inputValidation.reason,
      summary: `执行被阻止: ${inputValidation.reason}`,
      warnings,
      imageStats: [],
    };
  }

  const normalizedInputPath = inputValidation.normalizedPath!;
  const inputDir = dirname(normalizedInputPath);
  const inputBase = basename(normalizedInputPath, ".md");

  // ── Step 2: Read markdown content (read_only) ─────────────────────────────
  let markdownContent: string;
  try {
    markdownContent = await readFile(normalizedInputPath, "utf-8");
  } catch (err) {
    return {
      success: false,
      inputFile: normalizedInputPath,
      outputFile: null,
      isRealDocx: false,
      isFallback: false,
      blockedReason: `读取文件失败: ${err instanceof Error ? err.message : String(err)}`,
      summary: "读取文件失败",
      warnings,
      imageStats: [],
    };
  }

  // ── Step 3: Determine output path ─────────────────────────────────────────
  let outputFileName = (request.outputFileName ?? "").trim();
  if (!outputFileName) {
    outputFileName = `${inputBase}.docx`;
  }
  if (!outputFileName.toLowerCase().endsWith(".docx")) {
    outputFileName = outputFileName.replace(/\.[^.]+$/, "") + ".docx";
  }

  // Reject path traversal in filename
  if (outputFileName.includes("..") || outputFileName.includes("~") ||
      outputFileName.includes("/") || outputFileName.includes("\\")) {
    return {
      success: false,
      inputFile: normalizedInputPath,
      outputFile: null,
      isRealDocx: false,
      isFallback: false,
      blockedReason: `文件名不能包含 .. ~ / \\。当前: "${outputFileName}"`,
      summary: "输出文件名不合法",
      warnings,
      imageStats: [],
    };
  }

  const rawOutputFolder = (request.outputFolder ?? "").trim();
  let outputDir: string;
  if (rawOutputFolder) {
    if (rawOutputFolder.includes("..") || rawOutputFolder.includes("~")) {
      return {
        success: false,
        inputFile: normalizedInputPath,
        outputFile: null,
        isRealDocx: false,
        isFallback: false,
        blockedReason: `输出文件夹路径包含不允许的字符: "${rawOutputFolder}"`,
        summary: "输出文件夹路径不合法",
        warnings,
        imageStats: [],
      };
    }
    outputDir = resolve(rawOutputFolder);
  } else {
    outputDir = inputDir;
  }

  const proposedOutputPath = join(outputDir, outputFileName);

  // ── Step 4: Validate output path (no overwrite) ──────────────────────────
  const outputValidation = await validateOutputPath(proposedOutputPath, outputDir);
  if (!outputValidation.valid) {
    return {
      success: false,
      inputFile: normalizedInputPath,
      outputFile: null,
      isRealDocx: false,
      isFallback: false,
      blockedReason: outputValidation.reason,
      summary: `输出路径验证失败: ${outputValidation.reason}`,
      warnings,
      imageStats: [],
    };
  }

  const normalizedOutputPath = outputValidation.normalizedPath!;

  // ── Step 5: Process images + convert to .docx ────────────────────────────
  let docxBuffer: Buffer;
  let isRealDocx = true;
  let isFallback = false;

  try {
    // First pass: scan images
    const { processedMarkdown, imageStats: preImageStats } =
      await processImagesInMarkdown(markdownContent, inputDir);

    // Second pass: build children with embedded images
    const { children, finalImageStats } =
      await buildChildrenWithImages(processedMarkdown, inputDir, preImageStats);
    imageStats = finalImageStats;

    // Report image stats — use userFacingMessage when available (short, no long paths)
    const embeddedCount = imageStats.filter((s) => s.embedded).length;
    const skippedCount = imageStats.filter((s) => !s.embedded).length;
    if (skippedCount > 0) {
      const details = imageStats
        .filter((s) => !s.embedded && (s.userFacingMessage || s.skipReason))
        .map((s) => `  ${s.userFacingMessage || `${s.path}: ${s.skipReason}`}`);
      warnings.push(`图片：${embeddedCount} 已嵌入，${skippedCount} 跳过`, ...details);
    } else if (embeddedCount > 0) {
      warnings.push(`${embeddedCount} 张图片已嵌入 Word 文档`);
    }

    const doc = new Document({ sections: [{ children }] });
    docxBuffer = await Packer.toBuffer(doc);
  } catch (err) {
    warnings.push(`docx 转换失败，将保存为纯文本: ${err instanceof Error ? err.message : String(err)}`);
    isRealDocx = false;
    isFallback = true;

    const txtOutputPath = normalizedOutputPath.replace(/\.docx$/i, ".txt");
    try {
      await access(txtOutputPath);
      return {
        success: false,
        inputFile: normalizedInputPath,
        outputFile: null,
        isRealDocx: false,
        isFallback: true,
        fallbackReason: `备用文本文件已存在: "${txtOutputPath}"`,
        summary: "备用文本文件已存在，不允许覆盖",
        warnings,
        imageStats,
      };
    } catch {
      // safe to create
    }
    docxBuffer = Buffer.from(markdownContent, "utf-8");
  }

  // ── Step 6: Write output file ───────────────────────────────────────────
  const actualOutputPath = isFallback
    ? normalizedOutputPath.replace(/\.docx$/i, ".txt")
    : normalizedOutputPath;

  try {
    await mkdir(dirname(actualOutputPath), { recursive: true });
    await writeFile(actualOutputPath, docxBuffer);
  } catch (err) {
    return {
      success: false,
      inputFile: normalizedInputPath,
      outputFile: null,
      isRealDocx,
      isFallback,
      blockedReason: `写入失败: ${err instanceof Error ? err.message : String(err)}`,
      summary: "写入输出文件失败",
      warnings,
      imageStats,
    };
  }

  // ── Step 7: Build result ─────────────────────────────────────────────────
  const sizeKB = (docxBuffer.length / 1024).toFixed(1);
  const outputTypeLabel = isRealDocx ? ".docx (Word)" : ".txt (纯文本备用)";

  const imgLine = (() => {
    if (imageStats.length === 0) return "";
    const e = imageStats.filter((s) => s.embedded).length;
    const s = imageStats.filter((s) => !s.embedded).length;
    return `\n图片: ${e} 张已嵌入, ${s} 张已跳过`;
  })();

  const summary = [
    "转换完成",
    `输入: ${normalizedInputPath}`,
    `输出: ${actualOutputPath} (${sizeKB} KB, ${outputTypeLabel})`,
    "操作: read_only 读取 + new_output 创建",
    "覆盖: 禁止",
    "Shell 访问: 禁止",
    imgLine,
  ].filter(Boolean).join("\n");

  if (isFallback && !warnings.some((w) => w.includes("实际 .docx 需要安装"))) {
    warnings.push("注意: 当前为纯文本备用。实际 .docx 依赖 docx 包。");
  }

  return {
    success: true,
    inputFile: normalizedInputPath,
    outputFile: actualOutputPath,
    isRealDocx,
    isFallback,
    fallbackReason: isFallback ? "docx 包转换失败，已输出为纯文本" : undefined,
    summary,
    warnings,
    imageStats,
  };
}