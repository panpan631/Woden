/**
 * Phase Skill-1.7: Settings IPC Handlers
 *
 * Exposes application settings functionality to the renderer process
 * via Electron IPC invoke/handle pattern.
 * Uses simple JSON file-based storage (no extra dependencies).
 */

import { ipcMain, app } from "electron";
import { readFile, writeFile } from "node:fs/promises";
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

export const SETTINGS_CHANNELS = {
  SET_LOGIN_ITEM: "settings:setLoginItem",
  SET_MINIMIZE_TO_TRAY: "settings:setMinimizeToTray",
  SET_FONT_SIZE: "settings:setFontSize",
  GET_ALL: "settings:getAll",
  SET_THEME: "settings:setTheme",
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

  // ── Set Theme ───────────────────────────────────────────────────────────────
  ipcMain.handle(SETTINGS_CHANNELS.SET_THEME, async (_event, theme: "system" | "light" | "dark") => {
    const settings = await loadSettings();
    settings.theme = theme;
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
}
