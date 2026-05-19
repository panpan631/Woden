/**
 * windowsRegistryApps — read installed application entries from the Windows
 * Registry.
 *
 * Reads three registry hives:
 *   - HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths
 *   - HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths
 *   - HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall
 *   - HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall
 *   - HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall
 *
 * Uses the `reg query` command (always available on Windows) since Electron's
 * main process cannot directly call Win32 registry APIs.
 *
 * Registry entries are tagged with a virtual sourcePath like
 * "registry://apppaths/chrome.exe" or "registry://uninstall/SOLIDWORKS 2023"
 * so the ranker can identify the source.
 *
 * ── Dependency Injection ──────────────────────────────────────────────────
 *
 * For testing, inject adapters via `setExecAdapter()` and `setFsAdapter()`
 * to avoid mocking Node built‑ins with vi.mock().
 */

import path from "node:path";

// ── Adapter interfaces ────────────────────────────────────────────────────────

export interface ExecAdapter {
  execFile(
    file: string,
    args: string[],
    options: { timeout: number },
  ): Promise<{ stdout: string }>;
}

export interface FsAdapter {
  existsSync(path: string): boolean;
  readdirSync(path: string): string[];
}

// ── Default adapters (real implementations) ────────────────────────────────────

let execAdapter: ExecAdapter | null = null;
let fsAdapter: FsAdapter | null = null;

export function setExecAdapter(adapter: ExecAdapter): void {
  execAdapter = adapter;
}

export function resetExecAdapter(): void {
  execAdapter = null;
}

export function setFsAdapter(adapter: FsAdapter): void {
  fsAdapter = adapter;
}

export function resetFsAdapter(): void {
  fsAdapter = null;
}

function getExec(): ExecAdapter {
  if (execAdapter) return execAdapter;
  // Lazy require to avoid vi.mock ESM issues
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { execFile: realExecFile } = require("node:child_process") as {
    execFile: (file: string, args: string[], opts: { timeout: number }, cb: (err: Error | null, result: { stdout: string; stderr: string }) => void) => void;
  };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { promisify } = require("node:util") as { promisify: (fn: any) => (...args: any[]) => Promise<any> };
  const execFileAsync = promisify(realExecFile);
  return {
    execFile: (file, args, options) => execFileAsync(file, args, options) as Promise<{ stdout: string }>,
  };
}

function getFs(): FsAdapter {
  if (fsAdapter) return fsAdapter;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const realFs = require("node:fs") as {
    existsSync(path: string): boolean;
    readdirSync(path: string): string[];
  };
  return {
    existsSync: (p) => realFs.existsSync(p),
    readdirSync: (p) => realFs.readdirSync(p),
  };
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface RegistryApp {
  /** Display name (DisplayName from Uninstall, or key name from App Paths). */
  name: string;
  /** Resolved executable path. */
  path: string;
  /** Virtual source path for ranker source detection. */
  sourcePath: string;
  /** Whether this came from a shortcut (always false for registry). */
  isShortcut: boolean;
}

// ── Known default install paths ───────────────────────────────────────────────

/**
 * Check common well‑known install locations for apps that may not have
 * shortcuts or registry entries.
 */
const KNOWN_PATHS: [string, string][] = [
  // Chrome
  ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "Google Chrome"],
  ["C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe", "Google Chrome"],
  // Edge
  ["C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "Microsoft Edge"],
  // VS Code
  ["C:\\Users\\%USERNAME%\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe", "Visual Studio Code"],
];

export function scanKnownPaths(): RegistryApp[] {
  const results: RegistryApp[] = [];
  const fs = getFs();
  const userProfile = process.env.USERPROFILE ?? "";

  for (const [exePath, appName] of KNOWN_PATHS) {
    const resolved = exePath.replace("%USERNAME%", path.basename(userProfile));
    if (fs.existsSync(resolved)) {
      results.push({
        name: appName,
        path: resolved,
        sourcePath: `known://${resolved}`,
        isShortcut: false,
      });
    }
  }

  return results;
}

// ── Registry helpers ──────────────────────────────────────────────────────────

interface RegEntry {
  name: string;
  path: string;
  sourcePath: string;
}

/**
 * Parse `reg query` output for a key that has string values.
 *
 * `reg query` output looks like:
 *
 *   HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe
 *       (Default)    REG_SZ    C:\Program Files\Google\Chrome\Application\chrome.exe
 *
 * For /v arguments, it may look like:
 *
 *   HKEY_LOCAL_MACHINE\SOFTWARE\...\Uninstall\{...}
 *       DisplayName    REG_SZ    SOLIDWORKS 2023
 *       DisplayIcon    REG_SZ    C:\Program Files\SOLIDWORKS Corp\SLDWORKS.exe
 */
function parseRegOutput(stdout: string): Map<string, Record<string, string>> {
  const entries = new Map<string, Record<string, string>>();
  let currentKey = "";
  let currentValues: Record<string, string> = {};

  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();

    // A line starting with HKEY_ or HKLM or HKCU is a key path
    if (trimmed.startsWith("HKEY_") || trimmed.startsWith("HKLM") || trimmed.startsWith("HKCU")) {
      if (currentKey && Object.keys(currentValues).length > 0) {
        entries.set(currentKey, currentValues);
      }
      currentKey = trimmed;
      currentValues = {};
      continue;
    }

    // Parse a value line: "    DisplayName    REG_SZ    SOLIDWORKS 2023"
    const match = trimmed.match(/^(\S+)\s+REG_\S+\s+(.+)$/);
    if (match) {
      currentValues[match[1]] = match[2].trim();
    }

    // Also handle values without a name (Default)
    if (trimmed.startsWith("(Default)")) {
      const defaultMatch = trimmed.match(/\(Default\)\s+REG_\S+\s+(.+)$/);
      if (defaultMatch) {
        currentValues["(Default)"] = defaultMatch[1].trim();
      }
    }
  }

  // Push last key
  if (currentKey && Object.keys(currentValues).length > 0) {
    entries.set(currentKey, currentValues);
  }

  return entries;
}

/**
 * Query registry keys under a given path using `reg query`.
 *
 * @param keyPath  Full registry key path, e.g.
 *   HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths
 * @param subkeys  If true, list subkeys. If false, list values of the key.
 * @returns  Parsed entries map.
 */
async function queryRegistry(
  keyPath: string,
  subkeys = true,
): Promise<Map<string, Record<string, string>>> {
  try {
    const exec = getExec();
    const args = ["query", keyPath];
    if (subkeys) args.push("/s");
    const { stdout } = await exec.execFile("reg", args, { timeout: 10000 });
    return parseRegOutput(stdout);
  } catch {
    return new Map();
  }
}

// ── Scan App Paths ────────────────────────────────────────────────────────────

/**
 * Scan HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths.
 * Each subkey name is an executable name (e.g. "chrome.exe") and its
 * (Default) value is the full path to the executable.
 */
async function scanAppPaths(hive: "HKLM" | "HKCU"): Promise<RegistryApp[]> {
  const basePath =
    hive === "HKLM"
      ? "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths"
      : "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths";

  const entries = await queryRegistry(basePath, true);
  const apps: RegistryApp[] = [];
  const fs = getFs();

  for (const [keyPath, values] of entries) {
    const exeName = keyPath.split("\\").pop() ?? "";
    const exePath = values["(Default)"];

    if (!exePath) continue;
    if (!exePath.toLowerCase().endsWith(".exe")) continue;
    if (!fs.existsSync(exePath)) continue;

    // Derive a nice display name from the exe name
    const displayName = exeName.replace(/\.exe$/i, "").replace(/\./g, " ");
    // Capitalize first letter of each word as a heuristic
    const friendlyName = displayName
      .split(/[\s_]+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");

    apps.push({
      name: friendlyName || displayName,
      path: exePath,
      sourcePath: `registry://apppaths/${exeName}`,
      isShortcut: false,
    });
  }

  return apps;
}

// ── Scan Uninstall entries ───────────────────────────────────────────────────

interface UninstallEntry {
  displayName: string;
  displayIcon?: string;
  installLocation?: string;
  sourcePath: string;
}

async function scanUninstall(hive: string): Promise<UninstallEntry[]> {
  const entries: UninstallEntry[] = [];
  const seenNames = new Set<string>();
  const fs = getFs();

  // Query each uninstall subkey
  const keyPaths = [
    `${hive}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall`,
  ];

  if (hive === "HKLM") {
    keyPaths.push(
      "HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
    );
  }

  for (const keyPath of keyPaths) {
    const rawEntries = await queryRegistry(keyPath, true);

    for (const [, values] of rawEntries) {
      const displayName = values["DisplayName"];
      if (!displayName) continue;

      // Deduplicate by display name
      const key = displayName.toLowerCase().trim();
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      let exePath = "";

      // Try DisplayIcon first (usually has full path)
      if (values["DisplayIcon"]) {
        const iconValue = values["DisplayIcon"].replace(/^"|"$/g, "").trim();
        // DisplayIcon may be: "C:\path\to\app.exe,0" — strip the icon index
        exePath = iconValue.includes(",") ? iconValue.split(",")[0].trim() : iconValue;
        // DisplayIcon may also be a DLL instead of EXE
        if (!exePath.toLowerCase().endsWith(".exe")) {
          exePath = "";
        }
      }

      // Fallback to InstallLocation + exe guess
      if (!exePath && values["InstallLocation"]) {
        const installLoc = values["InstallLocation"].replace(/^"|"$/g, "").trim();
        // Try to find a .exe in the install location
        if (fs.existsSync(installLoc)) {
          // Use the display name to guess the exe name
          const nameWords = displayName.split(/[\s()]+/);
          const exeCandidates = nameWords
            .filter((w) => w.length > 1)
            .map((w) => `${w}.exe`);
          for (const candidate of exeCandidates) {
            const fullPath = path.join(installLoc, candidate);
            if (fs.existsSync(fullPath)) {
              exePath = fullPath;
              break;
            }
          }
          // Try a broader scan of the install location (top-level only)
          if (!exePath) {
            try {
              const files = fs.readdirSync(installLoc);
              const exeFiles = files.filter(
                (f: string) =>
                  f.toLowerCase().endsWith(".exe") &&
                  !f.toLowerCase().includes("unins"),
              );
              if (exeFiles.length === 1) {
                exePath = path.join(installLoc, exeFiles[0]);
              } else if (exeFiles.length > 1) {
                // Pick the one whose name best matches the display name
                const displayLower = displayName.toLowerCase();
                const best = exeFiles.find((f: string) =>
                  displayLower.includes(f.replace(/\.exe$/i, "").toLowerCase()),
                );
                exePath = best ? path.join(installLoc, best) : path.join(installLoc, exeFiles[0]);
              }
            } catch {
              // ignore
            }
          }
        }
      }

      if (!exePath) continue;
      if (!fs.existsSync(exePath)) continue;

      entries.push({
        displayName,
        displayIcon: exePath,
        installLocation: values["InstallLocation"],
        sourcePath: `registry://uninstall/${displayName}`,
      });
    }
  }

  return entries;
}

function uninstallToApp(entry: UninstallEntry): RegistryApp {
  return {
    name: entry.displayName,
    path: entry.displayIcon ?? entry.installLocation ?? "",
    sourcePath: entry.sourcePath,
    isShortcut: false,
  };
}

// ── Main scan function ────────────────────────────────────────────────────────

/**
 * Scan all registry sources for installed applications.
 */
export async function scanRegistryApps(): Promise<RegistryApp[]> {
  const apps: RegistryApp[] = [];

  try {
    // 1. Known default paths first (fast, no registry needed)
    apps.push(...scanKnownPaths());

    // 2. App Paths (HKLM + HKCU)
    const hklmAppPaths = await scanAppPaths("HKLM");
    const hkcuAppPaths = await scanAppPaths("HKCU");
    apps.push(...hklmAppPaths, ...hkcuAppPaths);

    // 3. Uninstall entries
    const hklmUninstall = await scanUninstall("HKLM");
    const hkcuUninstall = await scanUninstall("HKCU");
    apps.push(
      ...hklmUninstall.map(uninstallToApp),
      ...hkcuUninstall.map(uninstallToApp),
    );
  } catch {
    // Registry scanning is best-effort
  }

  return apps;
}
