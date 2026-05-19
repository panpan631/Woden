/**
 * Scan well‑known Windows locations for installed applications.
 *
 * Looks for .lnk and .exe files in:
 *   - Desktop (current user + public)
 *   - Start Menu (current user + all users)
 *   - Taskbar pinned shortcuts
 *   - Registry App Paths + Uninstall entries
 *   - Known default install paths
 *   - Program Files (x86 + x64)
 *
 * .lnk shortcuts are resolved via Electron's shell.readShortcutLink() to
 * obtain the real executable path.
 *
 * Registry entries are scanned via `reg query` (always available on Windows).
 *
 * ── Dependency Injection ──────────────────────────────────────────────────
 *
 * For testing, inject adapters via `setFsAdapter()` and `setShellAdapter()`
 * to avoid mocking Node built‑ins with vi.mock().
 */

import path from "node:path";
import type { Dirent } from "node:fs";
import { scanRegistryApps, type RegistryApp } from "./windowsRegistryApps";

// ── Adapter interfaces ────────────────────────────────────────────────────────

export interface FsAdapter {
  readdirSync(path: string, options?: { withFileTypes?: boolean }): Dirent[];
  statSync(path: string): { isDirectory(): boolean };
}

export interface ShellAdapter {
  readShortcutLink(lnkPath: string): { target: string } | null;
}

// ── Default adapters (real implementations) ────────────────────────────────────

let fsAdapter: FsAdapter | null = null;
let shellAdapter: ShellAdapter | null = null;

export function setFsAdapter(adapter: FsAdapter): void {
  fsAdapter = adapter;
}

export function resetFsAdapter(): void {
  fsAdapter = null;
}

export function setShellAdapter(adapter: ShellAdapter): void {
  shellAdapter = adapter;
}

export function resetShellAdapter(): void {
  shellAdapter = null;
}

function getFs(): FsAdapter {
  if (fsAdapter) return fsAdapter;
  // Lazy require to avoid vi.mock ESM issues
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const realFs = require("node:fs") as {
    readdirSync(path: string, options?: { withFileTypes?: boolean }): Dirent[];
    statSync(path: string): { isDirectory(): boolean };
  };
  return {
    readdirSync: (p, opts) => realFs.readdirSync(p, opts),
    statSync: (p) => realFs.statSync(p),
  };
}

function getShell(): ShellAdapter {
  if (shellAdapter) return shellAdapter;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const electron = require("electron") as { shell: { readShortcutLink(p: string): { target: string } | null } };
  return {
    readShortcutLink: (p) => electron.shell.readShortcutLink(p),
  };
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface InstalledApp {
  /** Display name – extracted from shortcut name or file stem. */
  name: string;
  /** Full absolute path to the executable (resolved for .lnk). */
  path: string;
  /** Original source path (the .lnk or .exe location). */
  sourcePath: string;
  /** Whether this entry came from a .lnk shortcut. */
  isShortcut: boolean;
}

// ── Scan targets ──────────────────────────────────────────────────────────────

function getScanDirs(): string[] {
  const userProfile = process.env.USERPROFILE ?? "";
  const public_     = process.env.PUBLIC ?? "C:\\Users\\Public";
  const appData     = process.env.APPDATA ?? "";
  const programData = process.env.ProgramData ?? "C:\\ProgramData";
  const progFiles   = process.env["ProgramFiles"] ?? "C:\\Program Files";
  const progFilesX86 = process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";

  const fs = getFs();

  return [
    // User Desktop
    path.join(userProfile, "Desktop"),
    // Public Desktop
    path.join(public_, "Desktop"),
    // User Start Menu
    path.join(appData, "Microsoft", "Windows", "Start Menu", "Programs"),
    // All Users Start Menu
    path.join(programData, "Microsoft", "Windows", "Start Menu", "Programs"),
    // Taskbar pinned shortcuts
    path.join(
      appData,
      "Microsoft",
      "Internet Explorer",
      "Quick Launch",
      "User Pinned",
      "TaskBar",
    ),
    // Program Files
    progFiles,
    progFilesX86,
  ].filter((dir) => {
    try {
      return fs.statSync(dir).isDirectory();
    } catch {
      return false;
    }
  });
}

// ── Scanning logic ────────────────────────────────────────────────────────────

const MAX_DEPTH = 5;

function collectEntries(dir: string, depth = 0): string[] {
  if (depth > MAX_DEPTH) return [];
  const fs = getFs();
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const results: string[] = [];

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        // Skip hidden / system directories
        if (entry.name.startsWith("$") || entry.name === "node_modules") continue;
        results.push(...collectEntries(fullPath, depth + 1));
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ext === ".lnk" || ext === ".exe") {
          results.push(fullPath);
        }
      }
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Resolve a .lnk shortcut to its target executable path.
 * Returns `null` if resolution fails or the target doesn't exist.
 */
function resolveLnk(lnkPath: string): string | null {
  try {
    const shell = getShell();
    const shortcut = shell.readShortcutLink(lnkPath);
    if (shortcut && shortcut.target) {
      const targetPath = shortcut.target;
      // Only include if it points to an executable
      const ext = path.extname(targetPath).toLowerCase();
      if (ext === ".exe" || ext === ".bat" || ext === ".cmd") {
        return targetPath;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Derive a display name from the file path.
 * For .lnk files we strip the trailing " - Shortcut.lnk" or just ".lnk".
 * For .exe we strip ".exe".
 */
function deriveName(filePath: string): string {
  const stem = path.basename(filePath, path.extname(filePath));
  // Remove common shortcut suffixes
  return stem
    .replace(/\s*-\s*快捷方式$/i, "")
    .replace(/\s*-\s*Shortcut$/i, "")
    .trim();
}

/**
 * Scan all configured locations and return a deduplicated list of installed apps.
 */
export async function scanInstalledApps(): Promise<InstalledApp[]> {
  const dirs = getScanDirs();
  const allEntries = dirs.flatMap((dir) => collectEntries(dir));

  const seen = new Set<string>();
  const apps: InstalledApp[] = [];

  // Process filesystem entries (.lnk and .exe)
  for (const entryPath of allEntries) {
    const ext = path.extname(entryPath).toLowerCase();

    if (ext === ".lnk") {
      const resolved = resolveLnk(entryPath);
      if (resolved && !seen.has(resolved)) {
        seen.add(resolved);
        apps.push({
          name: deriveName(entryPath),
          path: resolved,
          sourcePath: entryPath,
          isShortcut: true,
        });
      }
    } else if (ext === ".exe") {
      if (!seen.has(entryPath)) {
        seen.add(entryPath);
        apps.push({
          name: deriveName(entryPath),
          path: entryPath,
          sourcePath: entryPath,
          isShortcut: false,
        });
      }
    }
  }

  // Add registry entries (deduplicated against filesystem results)
  try {
    const registryApps = await scanRegistryApps();
    for (const regApp of registryApps) {
      if (regApp.path && !seen.has(regApp.path)) {
        seen.add(regApp.path);
        apps.push({
          name: regApp.name,
          path: regApp.path,
          sourcePath: regApp.sourcePath,
          isShortcut: false,
        });
      }
    }
  } catch {
    // Registry scanning is best-effort
  }

  // Sort alphabetically by name
  apps.sort((a, b) => a.name.localeCompare(b.name, "zh-CN", { sensitivity: "base" }));

  return apps;
}
