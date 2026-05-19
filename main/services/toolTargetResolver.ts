/**
 * Windows-specific tool target resolution helpers.
 *
 * Pure functions (buildScriptCommand, getSuggestedName, etc.) have no
 * external deps and are safe to import in tests.
 *
 * Electron-dependent functions (resolveWindowsShortcut) use deferred
 * require("electron") so the module is importable without Electron running.
 *
 * detectRuntime uses execSync — only call it from IPC handlers so it runs on
 * the main-process thread, not during module evaluation.
 */

import path from "node:path";
import { execSync } from "node:child_process";
import type { ShortcutResolveResult, WorkspaceToolType } from "../../shared/types";

// ── Script support ────────────────────────────────────────────────────────────

/** Script extensions supported by the script picker. */
export const SUPPORTED_SCRIPT_EXTENSIONS = new Set([
  ".bat", ".cmd", ".ps1", ".py", ".js", ".ts", ".sh", ".vbs"
]);

/** Human-readable labels for each supported script type. */
export const SCRIPT_TYPE_LABELS: Record<string, string> = {
  ".bat": "批处理脚本（.bat）",
  ".cmd": "批处理脚本（.cmd）",
  ".ps1": "PowerShell 脚本",
  ".py":  "Python 脚本",
  ".js":  "Node.js 脚本",
  ".ts":  "TypeScript 脚本",
  ".sh":  "Shell 脚本",
  ".vbs": "VBScript 脚本"
};

/** Display names for runtime executables. */
export const RUNTIME_DISPLAY_NAMES: Record<string, string> = {
  python:     "Python",
  node:       "Node.js",
  powershell: "PowerShell",
  bash:       "Bash"
};

export function isSupportedScriptExtension(ext: string): boolean {
  return SUPPORTED_SCRIPT_EXTENSIONS.has(ext.toLowerCase());
}

/**
 * Returns the runtime executable name required to run a script, or null
 * if the runtime is always available (cmd.exe, cscript.exe).
 */
export function getScriptRuntimeName(ext: string): string | null {
  switch (ext.toLowerCase()) {
    case ".bat":
    case ".cmd":  return null;          // cmd.exe is always present on Windows
    case ".ps1":  return "powershell";
    case ".py":   return "python";
    case ".js":   return "node";
    case ".ts":   return "node";        // via npx ts-node
    case ".sh":   return "bash";
    case ".vbs":  return null;          // cscript.exe is usually present
    default:      return null;
  }
}

/**
 * Build the full shell command string to execute a script file.
 *
 * Paths are double-quoted so spaces are handled correctly even when cmd.exe
 * is the underlying shell (the default for child_process.exec on Windows).
 */
export function buildScriptCommand(scriptPath: string): string {
  const ext = path.extname(scriptPath).toLowerCase();
  const q   = `"${scriptPath}"`;
  switch (ext) {
    case ".bat":
    case ".cmd": return `cmd.exe /C ${q}`;
    case ".ps1": return `powershell.exe -ExecutionPolicy Bypass -File ${q}`;
    case ".py":  return `python ${q}`;
    case ".js":  return `node ${q}`;
    case ".ts":  return `npx ts-node ${q}`;
    case ".sh":  return `bash ${q}`;
    case ".vbs": return `cscript.exe //NoLogo ${q}`;
    default:     return q;
  }
}

// ── Runtime detection ─────────────────────────────────────────────────────────

export interface RuntimeDetection {
  available: boolean;
  checkedCommand: string;
}

/**
 * Check whether a runtime executable is on the PATH using `where`.
 *
 * Uses execSync with a 2 s timeout to guard against hung network drives.
 * Only call this from IPC handlers — not at module evaluation time.
 */
export function detectRuntime(runtimeName: string): RuntimeDetection {
  try {
    execSync(`where ${runtimeName}`, { stdio: "pipe", timeout: 2000 });
    return { available: true, checkedCommand: runtimeName };
  } catch {
    return { available: false, checkedCommand: runtimeName };
  }
}

// ── Windows shortcut (.lnk) resolution ───────────────────────────────────────

/**
 * Resolve a Windows .lnk shortcut to its target path using Electron shell.
 *
 * shell.readShortcutLink() throws on invalid files and returns an empty
 * string target for UWP/Store apps — both are handled gracefully.
 */
export function resolveWindowsShortcut(lnkPath: string): ShortcutResolveResult {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { shell } = require("electron") as typeof import("electron");
    const details = shell.readShortcutLink(lnkPath);
    const targetPath = details.target; // may be "" for UWP apps

    if (!targetPath) {
      return {
        success: false,
        errorMessage: "无法解析此快捷方式，请选择原始 .exe 文件。"
      };
    }

    return {
      success: true,
      targetPath,
      appName: path.basename(lnkPath, ".lnk")
    };
  } catch {
    return {
      success: false,
      errorMessage: "无法解析此快捷方式，请选择原始 .exe 文件。"
    };
  }
}

// ── Suggested name ────────────────────────────────────────────────────────────

/**
 * Derive a human-friendly suggested tool name from the target path.
 * Returns an empty string if no good suggestion is possible.
 */
export function getSuggestedName(
  type: WorkspaceToolType,
  target: string,
  resolvedInfo?: ShortcutResolveResult | null
): string {
  if (!target.trim()) return "";

  if (type === "url") {
    try { return new URL(target).hostname; } catch { return ""; }
  }

  if (type === "command") {
    return target.trim().split(/\s+/)[0] ?? "";
  }

  // .lnk: use the shortcut's own display name (file name without .lnk)
  if (resolvedInfo?.success && resolvedInfo.appName) {
    return resolvedInfo.appName;
  }

  const ext = path.extname(target);
  return path.basename(target, ext);
}
