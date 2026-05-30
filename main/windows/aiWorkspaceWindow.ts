/**
 * AI Workspace Window — independent BrowserWindow for workspace AI chat
 *
 * Creates a standalone Electron window that hosts the AI workspace chat UI.
 * Window management only — IPC handlers are owned by main/ipc/aiWorkspaceHandlers.ts.
 */

import { app, BrowserWindow, Menu } from "electron";
import path from "node:path";

// ── Window registry ───────────────────────────────────────────────────────────

const windowMap = new Map<number, BrowserWindow>();

// ── Constants ─────────────────────────────────────────────────────────────────

const WINDOW_WIDTH = 1000;
const WINDOW_HEIGHT = 700;
const WINDOW_MIN_WIDTH = 1000;
const WINDOW_MIN_HEIGHT = 700;

// ── Helpers ───────────────────────────────────────────────────────────────────

function getWindowUrl(workspaceId: number, label: string): string {
  const encodedLabel = encodeURIComponent(label);
  const isDev = !app.isPackaged;
  if (isDev) {
    return `http://127.0.0.1:5173/#/ai-workspace?workspaceId=${workspaceId}&label=${encodedLabel}`;
  }
  return `file://${path.join(__dirname, "../../../dist/index.html")}#/ai-workspace?workspaceId=${workspaceId}&label=${encodedLabel}`;
}

function getIconPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, "build/icon.ico")
    : path.join(__dirname, "../../build/icon.ico");
}

function setupEditableContextMenu(win: BrowserWindow): void {
  win.webContents.on("context-menu", (_event, params) => {
    if (!params.isEditable) return;

    const { editFlags } = params;

    const template: Electron.MenuItemConstructorOptions[] = [
      { role: "cut", enabled: editFlags.canCut },
      { role: "copy", enabled: editFlags.canCopy },
      { role: "paste", enabled: editFlags.canPaste },
      { type: "separator" },
      { role: "selectAll", enabled: editFlags.canSelectAll },
    ];

    const menu = Menu.buildFromTemplate(template);
    menu.popup({ window: win });
  });
}

function createWindow(workspaceId: number, label: string): BrowserWindow {
  const win = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    minWidth: WINDOW_MIN_WIDTH,
    minHeight: WINDOW_MIN_HEIGHT,
    title: `AI 助手 — ${label}`,
    icon: getIconPath(),
    backgroundColor: "#ffffff",
    webPreferences: {
      preload: path.join(__dirname, "../../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  setupEditableContextMenu(win);

  void win.loadURL(getWindowUrl(workspaceId, label));

  win.on("closed", () => {
    windowMap.delete(workspaceId);
  });

  windowMap.set(workspaceId, win);
  return win;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Open (or focus) an AI workspace window for the given workspace.
 */
function getWindowKey(workspaceId: number): number {
  // Use -1 as the single key for "no workspace" / sidebar-invoked windows
  return workspaceId <= 0 ? -1 : workspaceId;
}

/**
 * Open (or focus) an AI workspace window for the given workspace.
 * Pass workspaceId = -1 for workspace-agnostic (sidebar) mode.
 */
export function openAiWorkspaceWindow(workspaceId: number, label: string): void {
  const key = getWindowKey(workspaceId);
  const existing = windowMap.get(key);
  if (existing && !existing.isDestroyed()) {
    existing.focus();
    return;
  }
  const win = createWindow(workspaceId, label);

  // When using key -1, update the closed listener to also use key -1
  if (key !== workspaceId) {
    win.on("closed", () => {
      windowMap.delete(key);
    });
    windowMap.set(key, win);
  }
}

/**
 * Close the AI workspace window for the given workspace.
 */
export function closeAiWorkspaceWindow(workspaceId: number): void {
  const key = getWindowKey(workspaceId);
  const win = windowMap.get(key);
  if (win && !win.isDestroyed()) {
    win.close();
  }
}

/**
 * Check if an AI workspace window is currently open.
 */
export function isAiWorkspaceWindowOpen(workspaceId: number): boolean {
  const key = getWindowKey(workspaceId);
  const win = windowMap.get(key);
  return !!win && !win.isDestroyed();
}

/**
 * Send a message to the window's renderer (used by streaming handlers).
 */
export function sendToAiWorkspaceWindow(
  workspaceId: number,
  channel: string,
  data: unknown
): void {
  const key = getWindowKey(workspaceId);
  const win = windowMap.get(key);
  if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
    try {
      win.webContents.send(channel, data);
    } catch {
      // Window might be closing
    }
  }
}

/**
 * Close all AI workspace windows (called on app shutdown).
 */
export function closeAllAiWindows(): void {
  for (const [, win] of windowMap) {
    if (!win.isDestroyed()) {
      win.close();
    }
  }
  windowMap.clear();
}