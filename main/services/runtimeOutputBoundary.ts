/**
 * runtimeOutputBoundary.ts — Determines the approved output workspace boundary
 * for Controlled Runtime Execution v0.
 *
 * This module defines where new_output files may be created.
 * It is a main-side module with filesystem access.
 *
 * Rules for output workspace:
 * - Must be an absolute path within the approved workspace directory
 * - The approved workspace directory is derived from the request inputs
 * - Default: a workspace output directory under the user's app data
 * - Path traversal attempts are rejected
 * - Absolute paths outside the approved workspace are rejected
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */

import { app } from "electron";
import { resolve, normalize, relative } from "node:path";

/**
 * getDefaultWorkspaceOutputDir — returns the default workspace output directory.
 * This is used when no explicit workspace path is provided.
 * Creates a woden-output directory under the user's app data.
 */
export function getDefaultWorkspaceOutputDir(): string {
  return resolve(app.getPath("userData"), "woden-output");
}

/**
 * resolveOutputWorkspace — determines the approved workspace directory
 * for new_output file creation.
 *
 * Priority:
 * 1. Explicit workspaceOutputDir from inputs (if provided and safe)
 * 2. Default workspace output dir under userData
 *
 * @param inputWorkspaceDir - Optional explicit workspace directory from request inputs
 * @returns The resolved, normalized absolute workspace directory path
 */
export function resolveOutputWorkspace(
  inputWorkspaceDir?: string,
): string {
  if (inputWorkspaceDir && typeof inputWorkspaceDir === "string" && inputWorkspaceDir.trim().length > 0) {
    return resolve(inputWorkspaceDir.trim());
  }
  return getDefaultWorkspaceOutputDir();
}

/**
 * isPathWithinWorkspace — validates that a target output path is within
 * the approved workspace boundary.
 *
 * Rules:
 * - Must be an absolute path
 * - Must be inside the workspace directory (no path traversal escape)
 * - Must not be outside the approved workspace
 *
 * @param targetPath - The absolute path to validate
 * @param workspaceDir - The approved workspace directory
 * @returns An object indicating whether the path is valid, and error details if not
 */
export function isPathWithinWorkspace(
  targetPath: string,
  workspaceDir: string,
): { valid: boolean; reason?: string; normalizedPath?: string } {
  if (!targetPath || typeof targetPath !== "string" || targetPath.trim().length === 0) {
    return { valid: false, reason: "目标路径不能为空" };
  }

  if (!workspaceDir || typeof workspaceDir !== "string" || workspaceDir.trim().length === 0) {
    return { valid: false, reason: "工作空间目录不能为空" };
  }

  // Normalize both paths
  const normalizedTarget = normalize(resolve(targetPath.trim()));
  const normalizedWorkspace = normalize(resolve(workspaceDir.trim()));

  // If the target is relative or not rooted, reject
  if (!normalizedTarget.startsWith("/") && !normalizedTarget.match(/^[a-zA-Z]:\\/)) {
    // On Windows, check for drive letter root
    if (!normalizedTarget.match(/^[a-zA-Z]:\\/)) {
      return { valid: false, reason: "目标路径必须是绝对路径" };
    }
  }

  // Check that target is within workspace
  // Use relative() to detect traversal — if the relative path starts with "..", it's outside
  const relativePath = relative(normalizedWorkspace, normalizedTarget);
  if (relativePath.startsWith("..")) {
    return {
      valid: false,
      reason: `路径遍历拒绝: "${targetPath}" 不在工作空间 "${workspaceDir}" 内`,
    };
  }

  // Check for path traversal characters in the original path
  if (targetPath.includes("..") || targetPath.includes("~")) {
    return { valid: false, reason: `路径遍历字符拒绝: 目标路径包含 ".." 或 "~"` };
  }

  return { valid: true, normalizedPath: normalizedTarget };
}

/**
 * validateOutputPathForWrite — validates that a target output file path
 * is safe for new_output creation.
 *
 * Rules:
 * - Must not overwrite an existing file
 * - Must be within the approved workspace
 * - Must reject path traversal
 * - Must reject absolute paths outside approved workspace
 *
 * @param targetPath - The proposed output file path (absolute)
 * @param workspaceDir - The approved workspace directory
 * @returns An object indicating whether output is allowed, and error if not
 */
export async function validateOutputPathForWrite(
  targetPath: string,
  workspaceDir: string,
): Promise<{ allowed: boolean; reason?: string; normalizedPath?: string }> {
  // 1. Check workspace boundary
  const boundaryCheck = isPathWithinWorkspace(targetPath, workspaceDir);
  if (!boundaryCheck.valid) {
    return { allowed: false, reason: boundaryCheck.reason };
  }

  const normalizedPath = boundaryCheck.normalizedPath!;

  // 2. Check that file does not already exist (no overwrite)
  const { access } = await import("node:fs/promises");
  try {
    await access(normalizedPath);
    return { allowed: false, reason: `文件已存在，不允许覆盖: "${normalizedPath}"` };
  } catch {
    // File doesn't exist — safe to create
  }

  return { allowed: true, normalizedPath };
}