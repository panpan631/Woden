/**
 * Update Checker — Phase 3-B
 *
 * Silently checks GitHub for the latest release version.
 * Pure service: no IPC, no Electron imports, never throws.
 */

export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  releaseUrl: string
  releaseNotes: string
}

/**
 * Check GitHub for a newer release.
 * Returns `UpdateInfo` if a newer version is available, or `null` if:
 *   - Already on the latest version
 *   - Network error (GitHub unreachable)
 *   - Malformed API response
 *   - Request timeout (>5s)
 *
 * Never throws — always returns `null` on failure.
 */
export async function checkForUpdates(
  currentVersion: string,
  timeoutMs = 5_000,
): Promise<UpdateInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(
      "https://api.github.com/repos/panpan631/woden/releases/latest",
      {
        signal: controller.signal,
        headers: { Accept: "application/vnd.github.v3+json" },
      },
    );

    if (!response.ok) {
      // Non-2xx response — treat as "no update" (graceful failure)
      return null;
    }

    interface GitHubRelease {
      tag_name?: string
      html_url?: string
      body?: string
    }

    const data: GitHubRelease = await response.json() as GitHubRelease;

    if (!data.tag_name || !data.html_url) {
      // Malformed response — missing required fields
      return null;
    }

    const latestTag = data.tag_name.replace(/^v/i, ""); // strip leading "v"
    const currentTag = currentVersion.replace(/^v/i, "");

    if (!isNewerVersion(currentTag, latestTag)) {
      // Already on latest (or current is newer, e.g. dev build)
      return null;
    }

    return {
      currentVersion,
      latestVersion: latestTag,
      releaseUrl: data.html_url,
      releaseNotes: data.body ?? "",
    };
  } catch {
    // Network error, parse error, or timeout — always silent
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Compare two semver-like version strings.
 * Returns `true` if `latest` > `current`.
 *
 * Supports: "1.0.0", "1.1.0", "2.0.0", "1.0.0-beta", etc.
 * Pre-release segments are treated as lower priority.
 */
export function isNewerVersion(current: string, latest: string): boolean {
  return compareVersions(current, latest) < 0;
}

/**
 * Compare two semver-like version strings with `v` prefix support.
 * Returns negative if a < b, positive if a > b, 0 if equal.
 *
 * Supports: "1.0.0", "v1.0.0", "1.1.0", "2.0.0"
 */
export function compareVersions(a: string, b: string): number {
  const aStripped = a.replace(/^v/i, "");
  const bStripped = b.replace(/^v/i, "");

  const aParts = aStripped.split(".").map((p) => {
    const num = parseInt(p, 10);
    return Number.isNaN(num) ? 0 : num;
  });
  const bParts = bStripped.split(".").map((p) => {
    const num = parseInt(p, 10);
    return Number.isNaN(num) ? 0 : num;
  });

  const maxLen = Math.max(aParts.length, bParts.length);
  for (let i = 0; i < maxLen; i++) {
    const pa = aParts[i] ?? 0;
    const pb = bParts[i] ?? 0;
    if (pa < pb) return -1;
    if (pa > pb) return 1;
  }

  return 0; // equal
}
