/**
 * runtimeReadOnlyExecutor.ts — Main-side read-only execution engine for Controlled Runtime v0.
 *
 * This module executes read_only operations: inspecting allowed input files
 * and returning structured results.
 *
 * Rules for read_only:
 * - May inspect allowed input files only
 * - Must not modify files
 * - Must not create output files unless explicitly represented as new_output
 * - Must return structured result + summary
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */

import { readFile, stat, readdir } from "node:fs/promises";
import { resolve, extname } from "node:path";

// ── Types ──────────────────────────────────────────────────────────────────

export interface ReadOnlyFileInspection {
  filePath: string;
  size: number;
  extension: string;
  contentSnippet: string;
  lines: number;
}

export interface ReadOnlyExecutionResult {
  inspectedFiles: ReadOnlyFileInspection[];
  totalFiles: number;
  totalBytes: number;
  errors: string[];
  summary: string;
}

// ── Allowed file extensions for read_only inspection ───────────────────────

const ALLOWED_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".json",
  ".ts",
  ".js",
  ".tsx",
  ".jsx",
  ".css",
  ".html",
  ".yml",
  ".yaml",
  ".toml",
  ".ini",
  ".cfg",
  ".conf",
  ".env",
  ".py",
  ".rs",
  ".go",
  ".java",
  ".c",
  ".cpp",
  ".h",
  ".hpp",
  ".xml",
  ".svg",
  ".sh",
  ".bat",
  ".ps1",
  ".sql",
  ".vue",
  ".svelte",
  ".astro",
  ".rb",
  ".php",
  ".swift",
  ".kt",
  ".gradle",
]);

const MAX_FILE_SIZE_BYTES = 1024 * 1024; // 1 MB
const MAX_SNIPPET_CHARS = 2000;

// ── Core Execution ─────────────────────────────────────────────────────────

/**
 * executeReadOnly — performs read-only inspection of allowed input files.
 *
 * @param inputFiles - Array of absolute file paths to inspect
 * @param inputFolders - Array of absolute folder paths to enumerate
 * @returns Structured ReadOnlyExecutionResult with file contents and summary
 */
export async function executeReadOnly(
  inputFiles: string[],
  inputFolders: string[],
): Promise<ReadOnlyExecutionResult> {
  const inspectedFiles: ReadOnlyFileInspection[] = [];
  const errors: string[] = [];

  // Process explicit input files
  for (const filePath of inputFiles) {
    try {
      const resolvedPath = resolve(filePath);
      const ext = extname(resolvedPath).toLowerCase();

      // Check extension is allowed
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        errors.push(`跳过不支持的文件类型: "${resolvedPath}" (${ext})`);
        continue;
      }

      // Check file exists and get size
      const fileStat = await stat(resolvedPath);
      if (!fileStat.isFile()) {
        errors.push(`跳过非文件路径: "${resolvedPath}"`);
        continue;
      }

      if (fileStat.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`跳过过大文件: "${resolvedPath}" (${fileStat.size} bytes > ${MAX_FILE_SIZE_BYTES} bytes)`);
        continue;
      }

      // Read file content
      const content = await readFile(resolvedPath, "utf-8");
      const lines = content.split("\n").length;
      const contentSnippet = content.length > MAX_SNIPPET_CHARS
        ? content.slice(0, MAX_SNIPPET_CHARS) + `\n... [截断: 共 ${content.length} 字符]`
        : content;

      inspectedFiles.push({
        filePath: resolvedPath,
        size: fileStat.size,
        extension: ext,
        contentSnippet,
        lines,
      });
    } catch (err) {
      errors.push(`读取文件失败: "${filePath}": ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Process input folders — enumerate files recursively
  for (const folderPath of inputFolders) {
    try {
      const resolvedFolder = resolve(folderPath);
      await stat(resolvedFolder); // verify exists

      // Recursively collect files
      const files = await collectFiles(resolvedFolder);
      for (const filePath of files) {
        if (inspectedFiles.some(f => f.filePath === filePath)) {
          continue; // skip duplicates
        }

        try {
          const ext = extname(filePath).toLowerCase();
          if (!ALLOWED_EXTENSIONS.has(ext)) continue;

          const fileStat = await stat(filePath);
          if (fileStat.size > MAX_FILE_SIZE_BYTES) continue;

          const content = await readFile(filePath, "utf-8");
          const lines = content.split("\n").length;
          const contentSnippet = content.length > MAX_SNIPPET_CHARS
            ? content.slice(0, MAX_SNIPPET_CHARS) + `\n... [截断: 共 ${content.length} 字符]`
            : content;

          inspectedFiles.push({
            filePath,
            size: fileStat.size,
            extension: ext,
            contentSnippet,
            lines,
          });
        } catch {
          // Silently skip files in folder that can't be read
        }
      }
    } catch (err) {
      errors.push(`读取文件夹失败: "${folderPath}": ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Compute totals
  const totalFiles = inspectedFiles.length;
  const totalBytes = inspectedFiles.reduce((sum, f) => sum + f.size, 0);

  const summary = buildReadOnlySummary(inspectedFiles, errors);

  return { inspectedFiles, totalFiles, totalBytes, errors, summary };
}

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * collectFiles — recursively collects all files in a directory (non-recursive depth-first).
 */
async function collectFiles(dirPath: string): Promise<string[]> {
  const result: string[] = [];
  const entries = await readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = resolve(dirPath, entry.name);
    if (entry.isDirectory()) {
      // Skip node_modules, .git, dist, etc.
      if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "dist") {
        continue;
      }
      const subFiles = await collectFiles(fullPath);
      result.push(...subFiles);
    } else if (entry.isFile()) {
      result.push(fullPath);
    }
  }

  return result;
}

/**
 * buildReadOnlySummary — creates a human-readable summary string
 * from read-only execution results.
 */
function buildReadOnlySummary(
  inspectedFiles: ReadOnlyFileInspection[],
  errors: string[],
): string {
  const parts: string[] = [
    `只读操作完成: 检查了 ${inspectedFiles.length} 个文件`,
    `总大小: ${(inspectedFiles.reduce((s, f) => s + f.size, 0) / 1024).toFixed(1)} KB`,
  ];

  if (errors.length > 0) {
    parts.push(`错误: ${errors.length} 个`);
  }

  if (inspectedFiles.length > 0) {
    const byExt = new Map<string, number>();
    for (const f of inspectedFiles) {
      byExt.set(f.extension, (byExt.get(f.extension) || 0) + 1);
    }
    const extParts = Array.from(byExt.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([ext, count]) => `${ext}: ${count}`);
    parts.push(`文件类型: ${extParts.join(", ")}`);
  }

  return parts.join(" | ");
}