/**
 * Installed applications cache.
 *
 * Scans well‑known Windows locations for .lnk and .exe files once on first
 * use.  The cache can be explicitly rebuilt via refresh().
 *
 * Thread‑safe as long as all callers are on the main process (true for IPC).
 *
 * Search now uses:
 *   - Fuzzy alias matching (vscode → Visual Studio Code, etc.)
 *   - Scoring / ranking (Start Menu > Desktop > Registry > Raw EXE)
 *   - Internal helper deprioritisation
 *   - Deduplication by resolved target path
 */

import { scanInstalledApps, type InstalledApp } from "./installedAppsScanner";
import { resolveAlias } from "./appSearchAliases";
import {
  rankApps,
  topResults,
  type ScoredApp,
} from "./appSearchRanker";

// ── State ─────────────────────────────────────────────────────────────────────

let cache: InstalledApp[] | null = null;
let lastRefresh = 0;
let isScanning = false;
let scanProgress = "";

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Search cached installed applications by keyword.
 *
 * Features:
 *   - Case‑insensitive, space‑insensitive partial matching
 *   - Alias expansion (e.g. "vscode" → "Visual Studio Code")
 *   - Scored ranking (Start Menu shortcuts rank higher than raw EXEs)
 *   - Internal helper penalisation
 *   - Deduplication by resolved path
 *
 * If the cache hasn't been built yet it will be populated on demand.
 */
export async function searchInstalledApps(
  keyword: string,
): Promise<ScoredApp[]> {
  const apps = await getOrRefreshCache();
  const query = keyword.trim().replace(/\s+/g, " ");

  if (!query) {
    // No query → return all, ranked but un‑filtered
    const allRanked = rankApps(apps, "", []);
    return topResults(allRanked, 200);
  }

  // Resolve aliases for boost
  const aliasBoostNames = resolveAlias(query);

  // Filter: pass all apps to ranker; the ranker's scoring will handle
  // relevance. Low‑scoring apps (weak match) will naturally sink.
  const ranked = rankApps(apps, query, aliasBoostNames);

  // Return top results (capped to avoid overwhelming the UI)
  return topResults(ranked, 100);
}

/**
 * Force‑rebuild the cache by re‑scanning all configured locations.
 */
export async function refreshInstalledAppsCache(): Promise<ScoredApp[]> {
  isScanning = true;
  scanProgress = "扫描已安装的程序…";
  try {
    cache = await scanInstalledApps();
    lastRefresh = Date.now();
    scanProgress = `扫描完成，共 ${cache.length} 个程序`;
    // Return ranked result (empty query = all)
    return rankApps(cache, "", []);
  } finally {
    isScanning = false;
  }
}

/**
 * Check if a scan is currently in progress.
 */
export function isScanningInProgress(): boolean {
  return isScanning;
}

/**
 * Get the current scan progress message.
 */
export function getScanProgress(): string {
  return scanProgress;
}

/**
 * Return the number of cached entries (useful for tests).
 */
export function cacheSize(): number {
  return cache?.length ?? 0;
}

/**
 * Reset the cache (useful for tests).
 */
export function resetCache(): void {
  cache = null;
  lastRefresh = 0;
  isScanning = false;
  scanProgress = "";
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function getOrRefreshCache(): Promise<InstalledApp[]> {
  if (cache !== null) return cache;
  isScanning = true;
  scanProgress = "首次扫描，正在建立缓存…";
  try {
    cache = await scanInstalledApps();
    lastRefresh = Date.now();
    scanProgress = `缓存就绪，共 ${cache.length} 个程序`;
    return cache;
  } finally {
    isScanning = false;
  }
}
