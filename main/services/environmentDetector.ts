/**
 * Phase Required-Tools Detection
 *
 * Read-only environment detector for common runtime tools.
 * Only detects: python, pandoc, node.
 * No installation, no execution of user scripts.
 *
 * Runs in main process only.
 */

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// ── Known tool commands ──────────────────────────────────────────────────────

interface ToolDetectCommand {
  /** Human-readable name. */
  name: string
  /** Command to run. */
  cmd: string
  /** CLI args to get version string. */
  args: string[]
  /** Fallback detection path (optional). */
  fallbackPaths?: string[]
}

const HOME_DIR = os.homedir();
const LOCAL_APPDATA =
  process.env.LOCALAPPDATA ??
  path.join(HOME_DIR, "AppData", "Local");

const TOOL_DEFS: ToolDetectCommand[] = [
  {
    name: "python",
    cmd: "python",
    args: ["--version"],
    fallbackPaths: [
      "C:\\Python310\\python.exe",
      "C:\\Python39\\python.exe",
      "C:\\Python311\\python.exe",
      "C:\\Python312\\python.exe",
      path.join(LOCAL_APPDATA, "Programs", "Python", "Python310", "python.exe"),
      path.join(LOCAL_APPDATA, "Programs", "Python", "Python39", "python.exe"),
      path.join(LOCAL_APPDATA, "Programs", "Python", "Python311", "python.exe"),
      path.join(LOCAL_APPDATA, "Programs", "Python", "Python312", "python.exe"),
    ],
  },
  {
    name: "pandoc",
    cmd: "pandoc",
    args: ["--version"],
    fallbackPaths: [
      "C:\\Program Files\\Pandoc\\pandoc.exe",
      path.join(LOCAL_APPDATA, "Pandoc", "pandoc.exe"),
    ],
  },
  {
    name: "node",
    cmd: "node",
    args: ["--version"],
    fallbackPaths: [
      "C:\\Program Files\\nodejs\\node.exe",
      "C:\\Program Files (x86)\\nodejs\\node.exe",
    ],
  },
];

// ── Result types ─────────────────────────────────────────────────────────────

export interface ToolDetectionResult {
  tool: string
  available: boolean
  version: string | null
  error: string | null
}

export interface EnvironmentDetectionResult {
  tools: ToolDetectionResult[]
  available: string[]
  missing: string[]
}

// ── Detection implementation ─────────────────────────────────────────────────

/**
 * Check if a single tool is available by running its version command.
 * Returns the version string if found, null otherwise.
 * Never installs anything.
 */
function detectSingleTool(def: ToolDetectCommand): Promise<ToolDetectionResult> {
  return new Promise((resolve) => {
    // Try the command first
    const child = execFile(def.cmd, def.args, { timeout: 5000 }, (error, stdout, stderr) => {
      if (!error) {
        // Command succeeded — tool is available
        const version = (stdout || stderr).trim().split("\n")[0] || null;
        resolve({
          tool: def.name,
          available: true,
          version,
          error: null,
        });
        return;
      }

      // Command failed — try fallback paths if any
      if (def.fallbackPaths && def.fallbackPaths.length > 0) {
        tryFallbackPaths(def, resolve);
      } else {
        resolve({
          tool: def.name,
          available: false,
          version: null,
          error: error.message || null,
        });
      }
    });

    child.on("error", () => {
      // Command not found — try fallback paths
      if (def.fallbackPaths && def.fallbackPaths.length > 0) {
        tryFallbackPaths(def, resolve);
      } else {
        resolve({
          tool: def.name,
          available: false,
          version: null,
          error: "command not found",
        });
      }
    });
  });
}

/**
 * Try fallback paths for a tool when the command is not in PATH.
 * Only checks if the file exists — no execution of untrusted paths.
 */
function tryFallbackPaths(
  def: ToolDetectCommand,
  resolve: (result: ToolDetectionResult) => void,
): void {
  const paths = def.fallbackPaths;
  if (!paths || paths.length === 0) {
    resolve({
      tool: def.name,
      available: false,
      version: null,
      error: "not found in PATH or fallback paths",
    });
    return;
  }

  // Check just file existence — we don't execute unknown paths
  for (const fp of paths) {
    if (fp.includes("*")) {
      // Glob-like paths (nvm) — not supported directly, skip
      continue;
    }
    try {
      if (fs.existsSync(fp)) {
        resolve({
          tool: def.name,
          available: true,
          version: "(detected via path)",
          error: null,
        });
        return;
      }
    } catch {
      // Ignore errors on path check
    }
  }

  resolve({
    tool: def.name,
    available: false,
    version: null,
    error: "not found in PATH or fallback paths",
  });
}

/**
 * Detect all known tools and return the aggregated result.
 * Pure detection — no installation, no execution of user code.
 */
export async function detectEnvironment(): Promise<EnvironmentDetectionResult> {
  const results = await Promise.all(TOOL_DEFS.map(detectSingleTool));

  const available = results
    .filter((r) => r.available)
    .map((r) => r.tool);

  const missing = results
    .filter((r) => !r.available)
    .map((r) => r.tool);

  return {
    tools: results,
    available,
    missing,
  };
}

/**
 * Check whether specific required tools are available.
 * Takes a list of tool names and returns availability per tool.
 *
 * Only known tools (python, pandoc, node) are checked.
 * Unknown tool names are reported as missing.
 */
export async function checkRequiredTools(
  requiredTools: string[],
): Promise<{
  ready: boolean
  missing: string[]
  available: string[]
}> {
  const env = await detectEnvironment();
  const envAvailable = new Set(env.available);

  const checked = requiredTools.map((tool) => {
    const normalized = tool.toLowerCase().trim();
    return {
      tool: normalized,
      available: envAvailable.has(normalized),
    };
  });

  const available = checked
    .filter((c) => c.available)
    .map((c) => c.tool);

  const missing = checked
    .filter((c) => !c.available)
    .map((c) => c.tool);

  return {
    ready: missing.length === 0,
    missing,
    available,
  };
}
