/**
 * Desktop Shortcut Scanner (main process only)
 *
 * Scans C:\Users\<user>\Desktop and C:\Users\Public\Desktop
 * for .lnk and .url files.
 *
 * Returns only safe metadata — no arbitrary filesystem exposure.
 * Paths are returned as-is; shortcut resolution happens at launch time.
 */

import { readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import os from "node:os";

export interface DesktopShortcutEntry {
  /** Display name (filename without extension). */
  name: string;
  /** Full absolute path (e.g. C:\Users\...\Desktop\SolidWorks 2024.lnk). */
  path: string;
  /** Source desktop folder. */
  source: "userDesktop" | "publicDesktop";
}

const SHORTCUT_EXTENSIONS = new Set([".lnk", ".url"]);

/**
 * List .lnk and .url files from both user and public desktops.
 * Returns an empty array if a desktop directory does not exist.
 */
export function listDesktopShortcuts(): DesktopShortcutEntry[] {
  const results: DesktopShortcutEntry[] = [];
  const userDesktop = path.join(os.homedir(), "Desktop");
  const publicDesktop = path.join(
    os.homedir().split(path.sep).slice(0, 3).join(path.sep),
    "Users",
    "Public",
    "Desktop"
  );

  // Scan user desktop
  scanDirectory(userDesktop, "userDesktop", results);

  // Scan public desktop (only if different from user desktop)
  if (publicDesktop !== userDesktop) {
    scanDirectory(publicDesktop, "publicDesktop", results);
  }

  // Sort by name for consistent ordering
  results.sort((a, b) => a.name.localeCompare(b.name));

  return results;
}

function scanDirectory(
  dirPath: string,
  source: "userDesktop" | "publicDesktop",
  results: DesktopShortcutEntry[]
): void {
  if (!existsSync(dirPath)) return;

  let entries: string[];
  try {
    entries = readdirSync(dirPath);
  } catch {
    return; // permission denied, skip
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry);
    const ext = path.extname(entry).toLowerCase();

    if (!SHORTCUT_EXTENSIONS.has(ext)) continue;

    try {
      const stat = statSync(fullPath);
      if (!stat.isFile()) continue;
    } catch {
      continue; // can't stat, skip
    }

    const name = path.basename(entry, ext);
    results.push({
      name,
      path: fullPath,
      source
    });
  }
}