/**
 * markdownToWordExecutor.ts — Main-side Markdown → Word conversion executor.
 *
 * Converts a Markdown file to a Word (.docx) document using the `docx` Node.js
 * package (already installed). No Python, no subprocess, no shell access.
 *
 * Runtime execution scope:
 * - read_only:   reads the input .md file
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

import { readFile, access, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname, extname, basename, join } from "node:path";
import { Document, Packer, Paragraph, HeadingLevel } from "docx";
import type { MarkdownToWordRequest, MarkdownToWordResult } from "../../shared/markdownToWordTypes";

// Re-export types so consumers can import from this module without knowing shared/
export type { MarkdownToWordRequest, MarkdownToWordResult };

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
    return { valid: false, reason: `输入文件类型不支持: "${ext}" — 仅允许 .md 文件` };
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
  if (!normalizedPath.startsWith(normalizedInputDir + "\\") &&
      !normalizedPath.startsWith(normalizedInputDir + "/") &&
      normalizedPath !== normalizedInputDir) {
    // Allow if they share the same parent (output is sibling to input)
    const outputDir = dirname(normalizedPath);
    if (outputDir !== normalizedInputDir) {
      return {
        valid: false,
        reason: `输出路径必须在输入文件所在目录内: "${normalizedPath}" 不在 "${normalizedInputDir}"`,
      };
    }
  }

  // Must have .docx extension
  const ext = extname(normalizedPath).toLowerCase();
  if (ext !== ".docx") {
    return { valid: false, reason: `输出文件扩展名必须为 .docx, 当前为 "${ext}"` };
  }

  // Must not already exist (no overwrite)
  try {
    await access(normalizedPath);
    return { valid: false, reason: `文件已存在，不允许覆盖: "${normalizedPath}"` };
  } catch {
    // File doesn't exist — safe to create
  }

  return { valid: true, normalizedPath };
}

// ── Markdown parsing ─────────────────────────────────────────────────────────

/**
 * parseMarkdownToParagraphs — converts markdown text to docx Paragraph elements.
 *
 * Supported syntax (v0 simplified):
 * - # Title      → Heading 1
 * - ## Title     → Heading 2
 * - ### Title    → Heading 3
 * - - item       → Bullet point
 * - (blank line) → Empty paragraph
 * - other lines  → Normal paragraph
 */
export function parseMarkdownToParagraphs(markdown: string): Paragraph[] {
  const lines = markdown.split("\n");
  const paragraphs: Paragraph[] = [];

  for (const line of lines) {
    if (line.startsWith("# ")) {
      paragraphs.push(
        new Paragraph({ text: line.slice(2).trimEnd(), heading: HeadingLevel.HEADING_1 }),
      );
    } else if (line.startsWith("## ")) {
      paragraphs.push(
        new Paragraph({ text: line.slice(3).trimEnd(), heading: HeadingLevel.HEADING_2 }),
      );
    } else if (line.startsWith("### ")) {
      paragraphs.push(
        new Paragraph({ text: line.slice(4).trimEnd(), heading: HeadingLevel.HEADING_3 }),
      );
    } else if (line.startsWith("- ")) {
      paragraphs.push(
        new Paragraph({ text: line.slice(2).trimEnd(), bullet: { level: 0 } }),
      );
    } else if (line.trim() === "") {
      paragraphs.push(new Paragraph({ text: "" }));
    } else {
      paragraphs.push(new Paragraph({ text: line.trimEnd() }));
    }
  }

  return paragraphs;
}

// ── Core Conversion ──────────────────────────────────────────────────────────

/**
 * executeMarkdownToWord — reads a Markdown file and produces a .docx output.
 *
 * Steps:
 * 1. Validate input path (read_only)
 * 2. Read markdown content (read_only)
 * 3. Determine output path (new_output, same directory as input)
 * 4. Validate output path (new_output, no overwrite)
 * 5. Convert markdown to docx using `docx` package
 * 6. Write output file (new_output)
 * 7. Return structured result
 *
 * @param request.inputFilePath  Absolute path to the .md input file
 * @param request.outputFileName Optional output filename (defaults to input name with .docx)
 */
export async function executeMarkdownToWord(
  request: MarkdownToWordRequest,
): Promise<MarkdownToWordResult> {
  const warnings: string[] = [];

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
    const reason = `读取文件失败: ${err instanceof Error ? err.message : String(err)}`;
    return {
      success: false,
      inputFile: normalizedInputPath,
      outputFile: null,
      isRealDocx: false,
      isFallback: false,
      blockedReason: reason,
      summary: `读取失败: ${reason}`,
      warnings,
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

  // Reject path traversal in user-supplied filename
  if (outputFileName.includes("..") || outputFileName.includes("~") ||
      outputFileName.includes("/") || outputFileName.includes("\\")) {
    const reason = `输出文件名包含不允许的字符: "${outputFileName}"`;
    return {
      success: false,
      inputFile: normalizedInputPath,
      outputFile: null,
      isRealDocx: false,
      isFallback: false,
      blockedReason: reason,
      summary: `执行被阻止: ${reason}`,
      warnings,
    };
  }

  // Determine output directory: use request.outputFolder if provided, otherwise input file's directory
  const rawOutputFolder = (request.outputFolder ?? "").trim();
  let outputDir: string;

  if (rawOutputFolder) {
    // Check path traversal BEFORE resolving (resolve would normalize away ".." bypassing the check)
    if (rawOutputFolder.includes("..") || rawOutputFolder.includes("~")) {
      const reason = `输出文件夹路径包含不允许的字符: "${rawOutputFolder}"`;
      return {
        success: false,
        inputFile: normalizedInputPath,
        outputFile: null,
        isRealDocx: false,
        isFallback: false,
        blockedReason: reason,
        summary: `执行被阻止: ${reason}`,
        warnings,
      };
    }
    outputDir = resolve(rawOutputFolder);
  } else {
    outputDir = inputDir;
  }

  const proposedOutputPath = join(outputDir, outputFileName);

  // ── Step 4: Validate output path (new_output, no overwrite) ──────────────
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
    };
  }

  const normalizedOutputPath = outputValidation.normalizedPath!;

  // ── Step 5: Convert markdown to .docx ─────────────────────────────────────
  let docxBuffer: Buffer;
  let isRealDocx = true;
  let isFallback = false;

  try {
    const paragraphs = parseMarkdownToParagraphs(markdownContent);
    const doc = new Document({
      sections: [{ children: paragraphs }],
    });
    docxBuffer = await Packer.toBuffer(doc);
  } catch (err) {
    // If docx conversion fails, fall back to saving as .txt
    warnings.push(
      `docx 转换失败，将保存为纯文本: ${err instanceof Error ? err.message : String(err)}`,
    );
    isRealDocx = false;
    isFallback = true;
    // Re-validate with .txt extension
    const txtOutputPath = normalizedOutputPath.replace(/\.docx$/i, ".txt");
    try {
      await access(txtOutputPath);
      const reason = `备用文本文件已存在，不允许覆盖: "${txtOutputPath}"`;
      return {
        success: false,
        inputFile: normalizedInputPath,
        outputFile: null,
        isRealDocx: false,
        isFallback: true,
        fallbackReason: reason,
        summary: `执行被阻止: ${reason}`,
        warnings,
      };
    } catch {
      // fallback file doesn't exist — safe to create
    }
    docxBuffer = Buffer.from(markdownContent, "utf-8");
  }

  // ── Step 6: Write output file (new_output) ────────────────────────────────
  const actualOutputPath = isFallback
    ? normalizedOutputPath.replace(/\.docx$/i, ".txt")
    : normalizedOutputPath;

  try {
    await mkdir(dirname(actualOutputPath), { recursive: true });
    await writeFile(actualOutputPath, docxBuffer);
  } catch (err) {
    const reason = `写入输出文件失败: ${err instanceof Error ? err.message : String(err)}`;
    return {
      success: false,
      inputFile: normalizedInputPath,
      outputFile: null,
      isRealDocx,
      isFallback,
      blockedReason: reason,
      summary: `写入失败: ${reason}`,
      warnings,
    };
  }

  // ── Step 7: Build result ─────────────────────────────────────────────────
  const sizeKB = (docxBuffer.length / 1024).toFixed(1);
  const outputTypeLabel = isRealDocx ? ".docx (Word)" : ".txt (纯文本备用)";

  const summary = [
    `转换完成`,
    `输入: ${normalizedInputPath}`,
    `输出: ${actualOutputPath} (${sizeKB} KB, ${outputTypeLabel})`,
    `操作: read_only 读取 + new_output 创建`,
    `覆盖: 禁止`,
    `Shell 访问: 禁止`,
  ].join("\n");

  if (isFallback && !warnings.some(w => w.includes("实际 .docx 需要安装"))) {
    warnings.push(
      "注意: 当前输出为纯文本格式。实际 .docx 文件生成依赖 docx 包，如转换失败请检查包依赖。",
    );
  }

  return {
    success: true,
    inputFile: normalizedInputPath,
    outputFile: actualOutputPath,
    isRealDocx,
    isFallback,
    fallbackReason: isFallback
      ? "docx 包转换失败，已输出为纯文本"
      : undefined,
    summary,
    warnings,
  };
}