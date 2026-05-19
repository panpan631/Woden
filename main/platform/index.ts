/**
 * Platform abstraction layer.
 *
 * Provides a unified interface for platform-specific operations.
 * All Windows-specific logic must be gated behind these abstractions.
 * macOS stubs throw descriptive errors so they can be implemented later.
 */

import os from "node:os";

// ── Detection ─────────────────────────────────────────────────────────────────

export type Platform = "windows" | "macos" | "linux";

let _detected: Platform | null = null;

export function detectPlatform(): Platform {
  if (_detected) return _detected;
  const p = os.platform();
  if (p === "win32") {
    _detected = "windows";
  } else if (p === "darwin") {
    _detected = "macos";
  } else {
    _detected = "linux";
  }
  return _detected;
}

export function isWindows(): boolean {
  return detectPlatform() === "windows";
}

export function isMacOS(): boolean {
  return detectPlatform() === "macos";
}

// ── Installed applications ─────────────────────────────────────────────────────

export interface ScannedApp {
  name: string;
  path: string;
  sourcePath: string;
  isShortcut: boolean;
}

export interface AppScanner {
  /** Scan all installed applications known to this platform. */
  scan(): Promise<ScannedApp[]>;
  /** Resolve a shortcut/alias to its real target. */
  resolveShortcut(shortcutPath: string): Promise<{
    success: boolean;
    targetPath?: string;
    appName?: string;
    errorMessage?: string;
  }>;
}

/**
 * Get the platform-appropriate app scanner.
 */
export async function getAppScanner(): Promise<AppScanner> {
  const platform = detectPlatform();

  if (platform === "windows") {
    const { WindowsAppScanner } = await import("./windows/appScanner.js");
    return new WindowsAppScanner();
  }

  if (platform === "macos") {
    const { MacOSAppScanner } = await import("./macos/appScanner.js");
    return new MacOSAppScanner();
  }

  const { LinuxAppScanner } = await import("./linux/appScanner.js");
  return new LinuxAppScanner();
}

// ── Shell execution ───────────────────────────────────────────────────────────

export interface ShellExecutor {
  /** Execute a command and return stdout/stderr. */
  execute(command: string, cwd?: string): Promise<{ stdout: string; stderr: string; exitCode: number }>;
  /** Open a file/URL/program with the system default handler. */
  open(target: string): Promise<void>;
}

/**
 * Get the platform-appropriate shell executor.
 */
export async function getShellExecutor(): Promise<ShellExecutor> {
  const platform = detectPlatform();

  if (platform === "windows") {
    const { WindowsShellExecutor } = await import("./windows/shellExecutor.js");
    return new WindowsShellExecutor();
  }

  if (platform === "macos") {
    const { MacOSShellExecutor } = await import("./macos/shellExecutor.js");
    return new MacOSShellExecutor();
  }

  const { LinuxShellExecutor } = await import("./linux/shellExecutor.js");
  return new LinuxShellExecutor();
}

// ── Path utilities ────────────────────────────────────────────────────────────

export interface PathResolver {
  /** Resolve a path for use on this platform (e.g., handle Windows backslashes). */
  normalize(filePath: string): string;
  /** Get the user's home directory. */
  homeDir(): string;
  /** Get platform-specific application data directory. */
  appDataDir(appName: string): string;
}

export function getPathResolver(): PathResolver {
  const platform = detectPlatform();

  if (platform === "windows") {
    return {
      normalize: (p: string) => p.replace(/\//g, "\\"),
      homeDir: () => os.homedir(),
      appDataDir: (appName: string) => {
        const base = process.env.APPDATA || os.homedir();
        return `${base}\\${appName}`;
      },
    };
  }

  // macOS / Linux
  return {
    normalize: (p: string) => p.replace(/\\/g, "/"),
    homeDir: () => os.homedir(),
    appDataDir: (appName: string) => {
      const base = process.env.XDG_DATA_HOME || `${os.homedir()}/.local/share`;
      return `${base}/${appName}`;
    },
  };
}
