/**
 * appSearchRanker — scores and ranks installed application results.
 *
 * Scoring dimensions:
 *   1. Source priority (Start Menu > Desktop > Taskbar > Registry > Raw EXE)
 *   2. Query match quality (exact name match > partial name match > path match)
 *   3. Alias boost (known app gets a score bump)
 *   4. Internal helper penalty (disqualifying substrings reduce score)
 *   5. Friendly name bonus (has a good display name vs raw exe stem)
 */

import type { InstalledApp } from "../../shared/types";

// ── Source priority ───────────────────────────────────────────────────────────

/**
 * User‑facing source tags.  Lower number = higher priority.
 */
export const SOURCE_PRIORITY: Record<string, number> = {
  "start_menu":   1,   // Start Menu shortcut
  "desktop":      2,   // Desktop shortcut
  "taskbar":      3,   // Taskbar pinned shortcut
  "registry_app": 4,   // Registry App Paths
  "registry_uninstall": 5, // Registry Uninstall (DisplayIcon / InstallLocation)
  "known_path":   6,   // Known default install paths (e.g. C:\Program Files\Google\Chrome)
  "program_files": 7,  // Raw .exe in Program Files
};

// ── Internal helper keyword penalties ─────────────────────────────────────────

const HELPER_KEYWORDS = [
  "downloader",
  "updater",
  "update",
  "helper",
  "service",
  "server",
  "daemon",
  "crash",
  "telemetry",
  "installer",
  "uninstaller",
  "uninst",
  "shell",
  "ext",
  "tray",
  "agent",
  "runtime",
  "setup",
  "launcher",
  "background",
  "sync",
  "cache",
  "cleanup",
  "repair",
  "error",
  "report",
  "sdk",
  "api",
  "plugin",
  "addin",
  "add-in",
  "loader",
  "bootstrapper",
  "bootstrap",
  "patch",
  "hotfix",
  "redist",
  "vc_redist",
  "vcredist",
  "dxsetup",
  "directx",
  "msi",
  "msp",
  "cab",
  "sld",       // SOLIDWORKS internal prefix
  "swactw",    // SOLIDWORKS activation
  "swbrowser", // SOLIDWORKS browser
  "swdocument",// SOLIDWORKS document manager
  "swdownload",// SOLIDWORKS download
  "swfw",      // SOLIDWORKS firewall
  "swlicens",  // SOLIDWORKS licensing
  "swlink",    // SOLIDWORKS link
  "sws",       // SOLIDWORKS SOLIDWORKS Simulation
  "swshell",   // SOLIDWORKS shell extension
  "swsetup",   // SOLIDWORKS setup
  "swslnk",    // SOLIDWORKS shortcut helper
  "swupd",     // SOLIDWORKS update
  "sldshell",  // SOLIDWORKS shell ext
  "sldreg",    // SOLIDWORKS registry
  "sldres",    // SOLIDWORKS resources
  "sldbrowser",// SOLIDWORKS browser
];

/**
 * Check if a name or path contains helper‑like keywords.
 * Returns a penalty score (higher = more internal).
 */
function computeHelperPenalty(name: string, path: string): number {
  const lower = `${name} ${path}`.toLowerCase();
  let penalty = 0;
  for (const kw of HELPER_KEYWORDS) {
    if (lower.includes(kw)) {
      penalty += 1;
    }
  }
  return penalty;
}

// ── Source detection ──────────────────────────────────────────────────────────

/**
 * Determine the source category from a source path string.
 * The source path is the original .lnk or .exe location.
 */
export function detectSource(sourcePath: string): string {
  const lower = sourcePath.toLowerCase();

  if (lower.includes("start menu")) return "start_menu";
  if (lower.includes("desktop")) return "desktop";
  if (lower.includes("user pinned") || lower.includes("taskbar")) return "taskbar";
  if (lower.includes("program files")) return "program_files";

  // Registry entries won't have a filesystem path we can check here,
  // but the scanner will tag them with a virtual path like "registry://…"
  if (sourcePath.startsWith("registry://")) {
    if (sourcePath.includes("/apppaths/")) return "registry_app";
    if (sourcePath.includes("/uninstall/")) return "registry_uninstall";
    return "registry_app";
  }

  // Known paths
  if (lower.includes("google\\chrome")) return "known_path";
  if (lower.includes("microsoft\\edge")) return "known_path";

  return "program_files";
}

/**
 * Human‑readable Chinese source tag.
 */
export function sourceLabel(source: string): string {
  const labels: Record<string, string> = {
    "start_menu":  "开始菜单",
    "desktop":     "桌面",
    "taskbar":     "任务栏",
    "registry_app": "注册表",
    "registry_uninstall": "注册表",
    "known_path":  "程序目录",
    "program_files": "程序目录",
  };
  return labels[source] ?? "程序目录";
}

// ── Scoring ───────────────────────────────────────────────────────────────────

export interface ScoredApp extends InstalledApp {
  /** Calculated score (higher = better). */
  score: number;
  /** Source category for display. */
  source: string;
  /** Human‑readable Chinese source label. */
  sourceLabel: string;
  /** Whether this is suspected to be an internal component. */
  isInternal: boolean;
}

/**
 * Score a single app given the current search query.
 */
function scoreApp(
  app: InstalledApp,
  query: string,
  aliasBoostNames: string[],
): ScoredApp {
  const source = detectSource(app.sourcePath);
  const srcPriority = SOURCE_PRIORITY[source] ?? 10;
  const helperPenalty = computeHelperPenalty(app.name, app.path);

  let score = 1000; // base score

  // 1. Source priority (lower srcPriority = higher score contribution)
  score -= srcPriority * 20;

  // 2. Name match quality
  const nameLower = app.name.toLowerCase();
  const pathLower = app.path.toLowerCase();
  const queryLower = query.toLowerCase().trim().replace(/\s+/g, " ");

  if (queryLower) {
    const nameExact = nameLower === queryLower;
    const nameStartsWith = nameLower.startsWith(queryLower);
    const nameIncludes = nameLower.includes(queryLower);
    const pathIncludes = pathLower.includes(queryLower);

    if (nameExact) score += 500;
    else if (nameStartsWith) score += 300;
    else if (nameIncludes) score += 150;
    else if (pathIncludes) score += 50;
    else score -= 200; // weak match
  }

  // 3. Alias boost
  for (const aliasCanonical of aliasBoostNames) {
    if (
      nameLower.includes(aliasCanonical) ||
      pathLower.includes(aliasCanonical)
    ) {
      score += 200;
      break;
    }
  }

  // 4. Helper penalty
  if (helperPenalty > 0) {
    score -= helperPenalty * 80;
  }

  // 5. Shortcut bonus (user explicitly created a shortcut → likely user‑facing)
  if (app.isShortcut) score += 30;

  // 6. Binary name looks like a real app (has a proper display name)
  //    Penalise names that look like raw filenames (no spaces, all lowercase)
  if (!app.name.includes(" ") && /^[a-z0-9_-]+$/.test(app.name)) {
    // Short single‑word names might still be real apps (chrome, firefox)
    if (app.name.length > 12) {
      score -= 20; // long single‑word is more likely internal
    }
  }

  return {
    ...app,
    score: Math.max(0, score),
    source,
    sourceLabel: sourceLabel(source),
    isInternal: helperPenalty >= 2,
  };
}

// ── Ranking ───────────────────────────────────────────────────────────────────

/**
 * Rank apps by relevance to the query.
 *
 * @param apps  The full list of cached installed apps.
 * @param query  User‑entered search keyword.
 * @param aliasBoostNames  Canonical names from alias resolution that should
 *                         receive a score boost.
 * @returns  Sorted, scored app list (best first).
 */
export function rankApps(
  apps: InstalledApp[],
  query: string,
  aliasBoostNames: string[],
): ScoredApp[] {
  const scored = apps.map((app) => scoreApp(app, query, aliasBoostNames));

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  return scored;
}

/**
 * Return only the top‑N results.
 */
export function topResults(apps: ScoredApp[], n = 100): ScoredApp[] {
  return apps.slice(0, n);
}
