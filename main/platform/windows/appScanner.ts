/**
 * Windows-specific app scanner.
 * Scans Start Menu, common locations, and PATH for installed applications.
 * Uses the existing installedAppsScanner and windowsRegistryApps services.
 */

import { scanInstalledApps } from "../../services/installedAppsScanner";
import type { ScannedApp, AppScanner } from "../index";

export class WindowsAppScanner implements AppScanner {
  async scan(): Promise<ScannedApp[]> {
    const apps = await scanInstalledApps();
    return apps.map((app) => ({
      name: app.name,
      path: app.path,
      sourcePath: app.sourcePath,
      isShortcut: app.isShortcut,
    }));
  }

  async resolveShortcut(shortcutPath: string): Promise<{
    success: boolean;
    targetPath?: string;
    appName?: string;
    errorMessage?: string;
  }> {
    try {
      const { resolveWindowsShortcut } = await import("../../services/toolTargetResolver.js");
      return await resolveWindowsShortcut(shortcutPath);
    } catch (err) {
      return {
        success: false,
        errorMessage: err instanceof Error ? err.message : "解析快捷方式失败",
      };
    }
  }
}
