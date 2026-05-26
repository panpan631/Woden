/**
 * runtimeNewOutputExecutor.ts — Main-side new_output creation engine for Controlled Runtime v0.
 *
 * This module executes new_output operations: creating new output files
 * inside an approved workspace boundary.
 *
 * Rules for new_output:
 * - May create a new output file only inside an approved output/workspace boundary
 * - Must not overwrite existing files
 * - Must reject path traversal
 * - Must reject absolute paths outside approved workspace
 * - Must return structured result + summary
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */

import { writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { validateOutputPathForWrite, resolveOutputWorkspace } from "./runtimeOutputBoundary";

// ── Types ──────────────────────────────────────────────────────────────────

export interface NewOutputFileResult {
  /** The normalized absolute path of the created file */
  outputPath: string;
  /** Size of the written content in bytes */
  bytesWritten: number;
}

export interface NewOutputExecutionResult {
  createdFiles: NewOutputFileResult[];
  totalFiles: number;
  totalBytes: number;
  errors: string[];
  summary: string;
}

// ── Core Execution ─────────────────────────────────────────────────────────

/**
 * executeNewOutput — creates new output files within the approved workspace boundary.
 *
 * @param outputFiles - Array of objects specifying target path and content for each output file
 * @param inputWorkspaceDir - Optional explicit workspace directory from request inputs
 * @returns Structured NewOutputExecutionResult
 */
export async function executeNewOutput(
  outputFiles: Array<{ targetPath: string; content: string }>,
  inputWorkspaceDir?: string,
): Promise<NewOutputExecutionResult> {
  const createdFiles: NewOutputFileResult[] = [];
  const errors: string[] = [];
  const workspaceDir = resolveOutputWorkspace(inputWorkspaceDir);

  for (const output of outputFiles) {
    try {
      // 1. Validate the output path is within workspace and doesn't overwrite
      const pathCheck = await validateOutputPathForWrite(output.targetPath, workspaceDir);
      if (!pathCheck.allowed) {
        errors.push(`输出路径拒绝: ${pathCheck.reason}`);
        continue;
      }

      const normalizedPath = pathCheck.normalizedPath!;

      // 2. Ensure output directory exists
      const outputDir = dirname(normalizedPath);
      await mkdir(outputDir, { recursive: true });

      // 3. Write the file content
      const contentBuffer = Buffer.from(output.content, "utf-8");
      await writeFile(normalizedPath, contentBuffer);

      createdFiles.push({
        outputPath: normalizedPath,
        bytesWritten: contentBuffer.length,
      });
    } catch (err) {
      errors.push(`创建输出文件失败: "${output.targetPath}": ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const totalFiles = createdFiles.length;
  const totalBytes = createdFiles.reduce((sum, f) => sum + f.bytesWritten, 0);

  const summary = buildNewOutputSummary(createdFiles, errors, workspaceDir);

  return { createdFiles, totalFiles, totalBytes, errors, summary };
}

/**
 * createNewOutputFile — creates a single new output file with validation.
 *
 * This is a convenience function that wraps executeNewOutput for single-file creation.
 *
 * @param targetPath - The absolute target path for the new output file
 * @param content - The content to write
 * @param inputWorkspaceDir - Optional explicit workspace directory
 * @returns The result with a single created file or error
 */
export async function createNewOutputFile(
  targetPath: string,
  content: string,
  inputWorkspaceDir?: string,
): Promise<NewOutputExecutionResult> {
  return executeNewOutput([{ targetPath, content }], inputWorkspaceDir);
}

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * buildNewOutputSummary — creates a human-readable summary string
 * from new_output execution results.
 */
function buildNewOutputSummary(
  createdFiles: NewOutputFileResult[],
  errors: string[],
  workspaceDir: string,
): string {
  const parts: string[] = [
    `新建输出完成: 创建了 ${createdFiles.length} 个文件`,
  ];

  const totalBytes = createdFiles.reduce((s, f) => s + f.bytesWritten, 0);
  parts.push(`总大小: ${(totalBytes / 1024).toFixed(1)} KB`);

  if (errors.length > 0) {
    parts.push(`错误: ${errors.length} 个`);
  }

  parts.push(`输出工作空间: ${workspaceDir}`);

  if (createdFiles.length > 0) {
    const fileNames = createdFiles.map(f => resolve(f.outputPath));
    fileNames.slice(0, 5).forEach(name => {
      parts.push(`  - ${name}`);
    });
    if (fileNames.length > 5) {
      parts.push(`  ... 及其他 ${fileNames.length - 5} 个文件`);
    }
  }

  return parts.join("\n");
}