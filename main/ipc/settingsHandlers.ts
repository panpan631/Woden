/**
 * Phase Skill-1.7: Settings IPC Handlers
 *
 * Exposes application settings functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 * Uses simple JSON file-based storage (no extra dependencies).
 */

import { ipcMain, app } from "electron";
import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AppSettings {
  autoLaunch: boolean;
  minimizeToTray: boolean;
  language: string;
  theme: "system" | "light" | "dark";
  fontSize: "small" | "medium" | "large";
}

const DEFAULT_SETTINGS: AppSettings = {
  autoLaunch: false,
  minimizeToTray: false,
  language: "zh-CN",
  theme: "system",
  fontSize: "medium",
};

// ── Helpers ─────────────────────────────────────────────────────────────────────

function getSettingsPath(): string {
  return path.join(app.getPath("userData"), "app-settings.json");
}

async function loadSettings(): Promise<AppSettings> {
  const filePath = getSettingsPath();
  if (!existsSync(filePath)) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const data = await readFile(filePath, "utf-8");
    return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function getAppSettings(): Promise<AppSettings> {
  return loadSettings();
}

async function saveSettings(settings: AppSettings): Promise<void> {
  const filePath = getSettingsPath();
  await writeFile(filePath, JSON.stringify(settings, null, 2), "utf-8");
}

// ── IPC Channel Names ─────────────────────────────────────────────────────────

const SETTINGS_CHANNELS = {
  SET_LOGIN_ITEM: "settings:setLoginItem",
  SET_MINIMIZE_TO_TRAY: "settings:setMinimizeToTray",
  SET_FONT_SIZE: "settings:setFontSize",
  GET_ALL: "settings:getAll",
  SET_LANGUAGE: "settings:setLanguage",
} as const;

// ── Handler Registration ──────────────────────────────────────────────────────

export function registerSettingsHandlers(): void {
  // ── Set Login Item (auto-start on boot) ─────────────────────────────────────
  ipcMain.handle(SETTINGS_CHANNELS.SET_LOGIN_ITEM, async (_event, enabled: boolean) => {
    try {
      app.setLoginItemSettings({
        openAtLogin: enabled,
        path: process.execPath,
      });
      const settings = await loadSettings();
      settings.autoLaunch = enabled;
      await saveSettings(settings);
      return { success: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "未知错误";
      return { success: false, error: `设置开机自启失败: ${message}` };
    }
  });

  // ── Set Minimize to Tray ────────────────────────────────────────────────────
  ipcMain.handle(SETTINGS_CHANNELS.SET_MINIMIZE_TO_TRAY, async (_event, enabled: boolean) => {
    const settings = await loadSettings();
    settings.minimizeToTray = enabled;
    await saveSettings(settings);
    return { success: true };
  });

  // ── Set Font Size ───────────────────────────────────────────────────────────
  ipcMain.handle(SETTINGS_CHANNELS.SET_FONT_SIZE, async (_event, size: "small" | "medium" | "large") => {
    const settings = await loadSettings();
    settings.fontSize = size;
    await saveSettings(settings);
    return { success: true };
  });

  // ── Set Language ────────────────────────────────────────────────────────────
  ipcMain.handle(SETTINGS_CHANNELS.SET_LANGUAGE, async (_event, language: string) => {
    const settings = await loadSettings();
    settings.language = language;
    await saveSettings(settings);
    return { success: true };
  });

  // ── Get All Settings ────────────────────────────────────────────────────────
  ipcMain.handle(SETTINGS_CHANNELS.GET_ALL, async () => {
    return loadSettings();
  });

  // ── App Info (data directory, version, db size) ─────────────────────────────
  ipcMain.handle("app:getInfo", async () => {
    const userDataPath = app.getPath("userData");
    const version = app.getVersion();

    // Sum sizes of all .db files in userData
    let dbSizeBytes = 0;
    try {
      const entries = await readdir(userDataPath);
      for (const entry of entries) {
        if (entry.endsWith(".db") || entry.endsWith(".sqlite")) {
          const s = await stat(path.join(userDataPath, entry)).catch(() => null);
          if (s) dbSizeBytes += s.size;
        }
      }
    } catch { /* ignore */ }

    // Short git commit (best-effort — not available in production build)
    let gitCommit = "unknown";
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { execSync } = require("child_process");
      gitCommit = (execSync("git rev-parse --short HEAD", { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }) as string).trim();
    } catch { /* not a git repo or git not available */ }

    return { userDataPath, version, dbSizeBytes, gitCommit };
  });
}