/**
 * macOS-specific app scanner stub.
 * TODO: Implement /Applications scanning via NSWorkspace or system_profiler.
 */

import type { AppScanner, ScannedApp } from "../index";

export class MacOSAppScanner implements AppScanner {
  async scan(): Promise<ScannedApp[]> {
    // macOS stub — will be implemented when running on macOS
    console.warn("[MacOSAppScanner] macOS app scanning not yet implemented");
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
      errorMessage: "macOS 快捷方式解析尚未实现",
    };
  }
}
