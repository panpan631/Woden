/**
 * Tool target validation service.
 *
 * All validation logic is injected via ValidatorDeps so this module can be
 * unit-tested without Electron or a real filesystem.
 *
 * validateToolTarget is synchronous — all underlying checks (existsSync,
 * shell.readShortcutLink, execSync "where") are synchronous on Windows.
 */

import path from "node:path";
import { existsSync, statSync } from "node:fs";
import type { ToolTargetValidationResult, WorkspaceToolType, ShortcutResolveResult } from "../../shared/types";
import {
  detectRuntime,
  getSuggestedName,
  getScriptRuntimeName,
  isSupportedScriptExtension,
  resolveWindowsShortcut,
  SCRIPT_TYPE_LABELS,
  RUNTIME_DISPLAY_NAMES,
  type RuntimeDetection
} from "./toolTargetResolver";

// ── Dependency interface ──────────────────────────────────────────────────────

export interface ValidatorDeps {
  fileExists:       (p: string) => boolean;
  isDirectory:      (p: string) => boolean;
  resolveShortcut:  (p: string) => ShortcutResolveResult;
  detectRuntime:    (name: string) => RuntimeDetection;
}

export function createDefaultValidatorDeps(): ValidatorDeps {
  return {
    fileExists: (p) => { try { return existsSync(p); } catch { return false; } },
    isDirectory: (p) => { try { return statSync(p).isDirectory(); } catch { return false; } },
    resolveShortcut: resolveWindowsShortcut,
    detectRuntime
  };
}

// ── Per-type validators ───────────────────────────────────────────────────────

function validateApp(
  target: string,
  deps: ValidatorDeps
): ToolTargetValidationResult {
  const ext = path.extname(target).toLowerCase();

  if (ext === ".lnk") {
    if (!deps.fileExists(target)) {
      return {
        canAdd: false,
        errorMessage: "快捷方式文件不存在，请重新选择。",
        suggestedName: path.basename(target, ".lnk")
      };
    }

    const resolution = deps.resolveShortcut(target);
    const suggestedName = resolution.success && resolution.appName
      ? resolution.appName
      : path.basename(target, ".lnk");

    if (!resolution.success) {
      // The .lnk exists but we can't resolve its target — allow adding with warning
      return {
        canAdd: true,
        warningMessage: "无法解析快捷方式目标路径，打开时可能失败。",
        suggestedName
      };
    }

    const exeName = path.basename(resolution.targetPath ?? "");
    return {
      canAdd: true,
      resolvedPath: resolution.targetPath,
      suggestedName,
      detectionInfo: `快捷方式有效，目标为 ${exeName}`
    };
  }

  // .url internet shortcuts — validate existence, no exe-specific checks
  if (ext === ".url") {
    if (!deps.fileExists(target)) {
      return {
        canAdd: false,
        errorMessage: "Internet 快捷方式文件不存在，请重新选择。",
        suggestedName: path.basename(target, ".url")
      };
    }
    return {
      canAdd: true,
      suggestedName: path.basename(target, ".url"),
      detectionInfo: `Internet 快捷方式已找到：${path.basename(target)}`
    };
  }

  // Non-.lnk/.url: only standard executable extensions allowed
  const allowed = new Set([".exe", ".bat", ".cmd", ".com"]);
  if (!allowed.has(ext)) {
    return {
      canAdd: false,
      errorMessage: `不支持的程序格式（${ext || "无扩展名"}），建议选择 .exe 或 .lnk 文件。`,
      suggestedName: path.basename(target, ext)
    };
  }

  if (!deps.fileExists(target)) {
    return {
      canAdd: false,
      errorMessage: "程序文件不存在，请重新选择。",
      suggestedName: path.basename(target, ext)
    };
  }

  return {
    canAdd: true,
    suggestedName: path.basename(target, ext),
    detectionInfo: `程序已找到：${path.basename(target)}`
  };
}

function validateFile(
  target: string,
  deps: ValidatorDeps
): ToolTargetValidationResult {
  if (!deps.fileExists(target)) {
    return {
      canAdd: false,
      errorMessage: "文件不存在，请重新选择。",
      suggestedName: path.basename(target)
    };
  }
  if (deps.isDirectory(target)) {
    return {
      canAdd: false,
      errorMessage: "选择的路径是文件夹，请改用「文件夹」类型。"
    };
  }
  return {
    canAdd: true,
    suggestedName: path.basename(target),
    detectionInfo: `文件已找到：${path.basename(target)}`
  };
}

function validateFolder(
  target: string,
  deps: ValidatorDeps
): ToolTargetValidationResult {
  if (!deps.fileExists(target)) {
    return {
      canAdd: false,
      errorMessage: "文件夹不存在，请重新选择。",
      suggestedName: path.basename(target)
    };
  }
  if (!deps.isDirectory(target)) {
    return {
      canAdd: false,
      errorMessage: "选择的路径是文件，请改用「文件」类型。"
    };
  }
  return {
    canAdd: true,
    suggestedName: path.basename(target),
    detectionInfo: `文件夹已找到：${path.basename(target)}`
  };
}

function validateScript(
  target: string,
  deps: ValidatorDeps
): ToolTargetValidationResult {
  const ext          = path.extname(target).toLowerCase();
  const suggestedName = path.basename(target, ext);

  if (!isSupportedScriptExtension(ext)) {
    const supported = ".bat .cmd .ps1 .py .js .ts .sh .vbs";
    return {
      canAdd: false,
      errorMessage: `不支持的脚本类型（${ext || "无扩展名"}）。支持：${supported}`,
      suggestedName
    };
  }

  if (!deps.fileExists(target)) {
    return {
      canAdd: false,
      errorMessage: "脚本文件不存在，请重新选择。",
      suggestedName
    };
  }

  const typeLabel   = SCRIPT_TYPE_LABELS[ext] ?? "脚本";
  const runtimeName = getScriptRuntimeName(ext);

  // Always-available runtimes (cmd.exe / cscript.exe)
  if (!runtimeName) {
    return {
      canAdd: true,
      suggestedName,
      detectionInfo: `${typeLabel}，运行时始终可用`
    };
  }

  const runtime      = deps.detectRuntime(runtimeName);
  const runtimeLabel = RUNTIME_DISPLAY_NAMES[runtimeName] ?? runtimeName;

  if (!runtime.available) {
    return {
      canAdd: true, // allow adding but warn
      warningMessage: `未检测到 ${runtimeLabel}，无法运行此脚本。`,
      suggestedName,
      detectionInfo: `${typeLabel}，未检测到 ${runtimeLabel}`
    };
  }

  return {
    canAdd: true,
    suggestedName,
    detectionInfo: `${typeLabel}，已检测到 ${runtimeLabel}`
  };
}

function validateUrl(target: string): ToolTargetValidationResult {
  let normalised = target.trim();
  if (!/^https?:\/\//i.test(normalised)) normalised = `https://${normalised}`;
  try {
    const parsed = new URL(normalised);
    return {
      canAdd: true,
      suggestedName: parsed.hostname,
      detectionInfo: `URL 格式正确：${parsed.hostname}`
    };
  } catch {
    return {
      canAdd: false,
      errorMessage: "URL 格式不正确，需以 http:// 或 https:// 开头。"
    };
  }
}

function validateCommand(target: string): ToolTargetValidationResult {
  return {
    canAdd: true,
    suggestedName: getSuggestedName("command", target),
    // No hard validation — commands are advanced and can't be fully pre-checked
  };
}

// ── Public entry point ────────────────────────────────────────────────────────

/**
 * Validate a tool target for the given type.
 * Returns a result with Chinese-language messages and optional auto-fill data.
 *
 * Synchronous — all underlying operations (existsSync, readShortcutLink,
 * `where` via execSync) are synchronous on Windows.
 */
export function validateToolTarget(
  type: WorkspaceToolType,
  target: string,
  deps: ValidatorDeps
): ToolTargetValidationResult {
  const trimmed = target.trim();
  if (!trimmed) {
    return { canAdd: false, errorMessage: "请输入目标路径或命令。" };
  }

  switch (type) {
    case "app":     return validateApp(trimmed, deps);
    case "file":    return validateFile(trimmed, deps);
    case "folder":  return validateFolder(trimmed, deps);
    case "script":  return validateScript(trimmed, deps);
    case "url":     return validateUrl(trimmed);
    case "command": return validateCommand(trimmed);
    default:        return { canAdd: true };
  }
}