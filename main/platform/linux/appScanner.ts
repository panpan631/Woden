/**
 * Linux-specific app scanner stub.
 * TODO: Implement scanning via .desktop files and which/whereis.
 */

import type { AppScanner, ScannedApp } from "../index";

export class LinuxAppScanner implements AppScanner {
  async scan(): Promise<ScannedApp[]> {
    console.warn("[LinuxAppScanner] Linux app scanning not yet implemented");
    return [];
  }

  async resolveShortcut(shortcutPath: string): Promise<{
    success: boolean;
    targetPath?: string;
    appName?: string;
    errorMessage?: string;
  }> {
    return {
      success: false,
      errorMessage: "Linux 快捷方式解析尚未实现",
    };
  }
}
