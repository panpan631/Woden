/**
 * appSearchAliases — fuzzy alias expansion for common applications.
 *
 * Maps user‑typed keywords to canonical app names so that e.g.
 * "vscode" → "Visual Studio Code", "微信" → "WeChat".
 *
 * All expansions produce lower‑cased, space‑normalised strings for
 * comparison against the cache.
 */

// ── Fuzzy match helpers ──────────────────────────────────────────────────────

/**
 * Normalise a string for matching: lowercase, collapse whitespace, trim.
 */
export function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Check whether `text` matches `query` using basic substring match,
 * after both have been normalised.
 */
export function fuzzyMatch(text: string, query: string): boolean {
  const t = normalise(text);
  const q = normalise(query);
  if (!q) return true; // empty query matches everything
  return t.includes(q);
}

// ── Alias map ────────────────────────────────────────────────────────────────

/**
 * Map of canonical app name (lower‑case, normalised) → array of alias
 * keywords that should cause this app to appear high in results.
 *
 * Canonical names here are *substrings* that will be searched for in the
 * full cached app name/path.  They are used as an additional boost, not as
 * a replacement for the regular search.
 */
const ALIAS_MAP: Record<string, string[]> = {
  "google chrome": [
    "chrome",
    "google chrome",
    "谷歌",
    "浏览器",
    "chrom",
  ],
  "visual studio code": [
    "vscode",
    "vs code",
    "code",
    "visual studio code",
    "vscodium",
  ],
  "solidworks": [
    "solid",
    "solidworks",
    "sw",
  ],
  "wps office": [
    "wps",
    "office",
    "表格",
    "文档",
    "wps office",
  ],
  "wechat": [
    "wechat",
    "微信",
    "weixin",
  ],
  "baidunetdisk": [
    "baidu",
    "百度",
    "百度网盘",
    "baidunetdisk",
    "pan",
  ],
  "typora": [
    "typora",
    "markdown",
  ],
  "postman": [
    "postman",
    "api",
  ],
  "docker desktop": [
    "docker",
    "container",
  ],
  "git": [
    "git",
    "版本控制",
  ],
  "node.js": [
    "node",
    "nodejs",
    "node.js",
  ],
  "python": [
    "python",
    "python3",
  ],
  "7-zip": [
    "7z",
    "7-zip",
    "zip",
    "压缩",
  ],
  "notepad++": [
    "notepad++",
    "npp",
    "notepad",
  ],
  "obs studio": [
    "obs",
    "直播",
  ],
  "steam": [
    "steam",
    "游戏",
  ],
  "discord": [
    "discord",
    "聊天",
  ],
  "slack": [
    "slack",
    "团队",
  ],
  "microsoft edge": [
    "edge",
    "microsoft edge",
    "msedge",
  ],
  "firefox": [
    "firefox",
    "mozilla",
    "火狐",
  ],
  "adobe": [
    "adobe",
    "ps",
    "photoshop",
    "ai",
    "illustrator",
    "pr",
    "premiere",
    "ae",
    "after effects",
    "acrobat",
    "pdf",
  ],
  "autocad": [
    "autocad",
    "cad",
    "auto cad",
  ],
  "solidworks 202": [
    "solidworks 20",
    "sw 20",
  ],
};

/**
 * Get all alias keywords for a given canonical app name (normalised).
 */
export function getAliases(canonicalName: string): string[] {
  return ALIAS_MAP[canonicalName.toLowerCase()] ?? [];
}

/**
 * Check if a query matches any known alias, returning the canonical
 * app name(s) it should boost.
 */
export function resolveAlias(query: string): string[] {
  const q = normalise(query);
  const matches: string[] = [];

  for (const [canonical, aliases] of Object.entries(ALIAS_MAP)) {
    // Check if query directly matches canonical name
    if (canonical.includes(q)) {
      matches.push(canonical);
      continue;
    }
    // Check if query matches any alias
    for (const alias of aliases) {
      if (alias.includes(q) || q.includes(alias)) {
        matches.push(canonical);
        break;
      }
    }
  }

  return matches;
}

/**
 * Whether a query is likely asking for a known app (alias matched).
 */
export function hasAliasMatch(query: string): boolean {
  return resolveAlias(query).length > 0;
}
