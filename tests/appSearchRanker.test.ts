import { describe, expect, it, vi } from "vitest";
import {
  detectSource,
  sourceLabel,
  SOURCE_PRIORITY,
  rankApps,
  topResults,
  type ScoredApp,
} from "../main/services/appSearchRanker";
import type { InstalledApp } from "../shared/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeApp(overrides: Partial<InstalledApp> = {}): InstalledApp {
  return {
    name: "Test App",
    path: "C:\\Program Files\\Test\\app.exe",
    sourcePath: "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Test App.lnk",
    isShortcut: true,
    ...overrides,
  };
}

// ── detectSource ──────────────────────────────────────────────────────────────

describe("detectSource", () => {
  it("detects start_menu", () => {
    expect(detectSource("C:\\...\\Start Menu\\Programs\\Chrome.lnk")).toBe("start_menu");
  });

  it("detects desktop", () => {
    expect(detectSource("C:\\Users\\Me\\Desktop\\Chrome.lnk")).toBe("desktop");
  });

  it("detects taskbar", () => {
    expect(detectSource("C:\\...\\User Pinned\\TaskBar\\Chrome.lnk")).toBe("taskbar");
  });

  it("detects program_files", () => {
    expect(detectSource("C:\\Program Files\\Google\\Chrome\\chrome.exe")).toBe("program_files");
  });

  it("detects registry app paths", () => {
    expect(detectSource("registry://apppaths/chrome.exe")).toBe("registry_app");
  });

  it("detects registry uninstall", () => {
    expect(detectSource("registry://uninstall/SOLIDWORKS 2023")).toBe("registry_uninstall");
  });

  it("defaults to program_files for unknown paths", () => {
    expect(detectSource("D:\\Tools\\tool.exe")).toBe("program_files");
  });
});

// ── sourceLabel ───────────────────────────────────────────────────────────────

describe("sourceLabel", () => {
  it("returns Chinese labels", () => {
    expect(sourceLabel("start_menu")).toBe("开始菜单");
    expect(sourceLabel("desktop")).toBe("桌面");
    expect(sourceLabel("taskbar")).toBe("任务栏");
    expect(sourceLabel("registry_app")).toBe("注册表");
    expect(sourceLabel("program_files")).toBe("程序目录");
  });

  it("falls back for unknown", () => {
    expect(sourceLabel("unknown_source")).toBe("程序目录");
  });
});

// ── SOURCE_PRIORITY ───────────────────────────────────────────────────────────

describe("SOURCE_PRIORITY", () => {
  it("has correct ordering (lower = higher priority)", () => {
    expect(SOURCE_PRIORITY.start_menu).toBeLessThan(SOURCE_PRIORITY.desktop);
    expect(SOURCE_PRIORITY.desktop).toBeLessThan(SOURCE_PRIORITY.taskbar);
    expect(SOURCE_PRIORITY.taskbar).toBeLessThan(SOURCE_PRIORITY.registry_app);
    expect(SOURCE_PRIORITY.registry_app).toBeLessThan(SOURCE_PRIORITY.registry_uninstall);
    expect(SOURCE_PRIORITY.registry_uninstall).toBeLessThan(SOURCE_PRIORITY.known_path);
    expect(SOURCE_PRIORITY.known_path).toBeLessThan(SOURCE_PRIORITY.program_files);
  });
});

// ── rankApps ──────────────────────────────────────────────────────────────────

describe("rankApps", () => {
  it("ranks apps by score descending", () => {
    const apps: InstalledApp[] = [
      makeApp({ name: "App B", path: "C:\\B.exe", sourcePath: "C:\\Desktop\\B.lnk" }),
      makeApp({ name: "App A", path: "C:\\A.exe", sourcePath: "C:\\Start Menu\\A.lnk" }),
    ];
    const ranked = rankApps(apps, "", []);
    expect(ranked[0].score).toBeGreaterThanOrEqual(ranked[1].score);
  });

  it("boosts apps with exact name match", () => {
    const apps: InstalledApp[] = [
      makeApp({ name: "Google Chrome", path: "C:\\Chrome\\chrome.exe", sourcePath: "C:\\Start Menu\\Chrome.lnk" }),
      makeApp({ name: "Other App", path: "C:\\Other\\app.exe", sourcePath: "C:\\Program Files\\Other\\app.exe" }),
    ];
    const ranked = rankApps(apps, "Google Chrome", []);
    expect(ranked[0].name).toBe("Google Chrome");
  });

  it("boosts apps with partial name match", () => {
    const apps: InstalledApp[] = [
      makeApp({ name: "Google Chrome", path: "C:\\Chrome\\chrome.exe", sourcePath: "C:\\Start Menu\\Chrome.lnk" }),
      makeApp({ name: "Google Drive", path: "C:\\Drive\\drive.exe", sourcePath: "C:\\Desktop\\Drive.lnk" }),
      makeApp({ name: "Zoom", path: "C:\\Zoom\\zoom.exe", sourcePath: "C:\\Program Files\\Zoom\\zoom.exe" }),
    ];
    const ranked = rankApps(apps, "Chrome", []);
    expect(ranked[0].name).toBe("Google Chrome");
  });

  it("applies alias boost for matching canonical names", () => {
    const apps: InstalledApp[] = [
      makeApp({ name: "Google Chrome", path: "C:\\Chrome\\chrome.exe", sourcePath: "C:\\Program Files\\Chrome\\chrome.exe" }),
      makeApp({ name: "Calculator", path: "C:\\Windows\\calc.exe", sourcePath: "C:\\Start Menu\\calc.lnk" }),
    ];
    const ranked = rankApps(apps, "test", ["google chrome"]);
    expect(ranked[0].name).toBe("Google Chrome");
  });

  it("penalizes helper keywords in name or path", () => {
    const apps: InstalledApp[] = [
      makeApp({ name: "SOLIDWORKS 2023", path: "C:\\SW\\SLDWORKS.exe", sourcePath: "C:\\Start Menu\\SOLIDWORKS 2023.lnk" }),
      makeApp({ name: "swdownloader", path: "C:\\SW\\swdownloader.exe", sourcePath: "C:\\Program Files\\SW\\swdownloader.exe" }),
    ];
    const ranked = rankApps(apps, "", []);
    // SOLIDWORKS 2023 should rank above internal helper swdownloader
    expect(ranked[0].name).toBe("SOLIDWORKS 2023");
  });

  it("penalizes updater/service/server/downloader keywords", () => {
    const apps: InstalledApp[] = [
      makeApp({ name: "Real App", path: "C:\\App\\app.exe", sourcePath: "C:\\Start Menu\\Real App.lnk" }),
      makeApp({ name: "App Updater", path: "C:\\App\\updater.exe", sourcePath: "C:\\Program Files\\App\\updater.exe" }),
      makeApp({ name: "App Service", path: "C:\\App\\service.exe", sourcePath: "C:\\Program Files\\App\\service.exe" }),
      makeApp({ name: "Downloader", path: "C:\\App\\downloader.exe", sourcePath: "C:\\Program Files\\App\\downloader.exe" }),
      makeApp({ name: "Server", path: "C:\\App\\server.exe", sourcePath: "C:\\Program Files\\App\\server.exe" }),
    ];
    const ranked = rankApps(apps, "", []);
    // Real App (start menu) should be first
    expect(ranked[0].name).toBe("Real App");
  });

  it("gives shortcut bonus", () => {
    const shortcutApp = makeApp({
      name: "Shortcut App",
      path: "C:\\App\\app.exe",
      sourcePath: "C:\\Desktop\\Shortcut App.lnk",
      isShortcut: true,
    });
    const directApp = makeApp({
      name: "Direct App",
      path: "C:\\App\\app.exe",
      sourcePath: "C:\\Program Files\\Direct App\\app.exe",
      isShortcut: false,
    });
    // Without a query, both get similar scores but shortcut gets +30
    const ranked = rankApps([directApp, shortcutApp], "", []);
    // Shortcut should rank higher due to +30 bonus (same name match level, same source)
    const shortcutScore = ranked.find((a) => a.name === "Shortcut App")!.score;
    const directScore = ranked.find((a) => a.name === "Direct App")!.score;
    expect(shortcutScore).toBeGreaterThan(directScore);
  });

  it("returns scored apps with correct shape", () => {
    const apps: InstalledApp[] = [makeApp()];
    const ranked = rankApps(apps, "test", []);
    expect(ranked[0]).toHaveProperty("score");
    expect(ranked[0]).toHaveProperty("source");
    expect(ranked[0]).toHaveProperty("sourceLabel");
    expect(ranked[0]).toHaveProperty("isInternal");
    expect(ranked[0]).toHaveProperty("name");
    expect(ranked[0]).toHaveProperty("path");
    expect(ranked[0]).toHaveProperty("sourcePath");
    expect(ranked[0]).toHaveProperty("isShortcut");
  });

  it("marks apps with 2+ helper keyword matches as internal", () => {
    const app = makeApp({
      name: "swdownloader helper",
      path: "C:\\App\\swdownloader-helper.exe",
    });
    const ranked = rankApps([app], "", []);
    expect(ranked[0].isInternal).toBe(true);
  });

  it("does not mark clean apps as internal", () => {
    const app = makeApp({
      name: "Google Chrome",
      path: "C:\\Chrome\\chrome.exe",
    });
    const ranked = rankApps([app], "", []);
    expect(ranked[0].isInternal).toBe(false);
  });
});

// ── topResults ────────────────────────────────────────────────────────────────

describe("topResults", () => {
  it("returns top N results", () => {
    const scored: ScoredApp[] = Array.from({ length: 50 }, (_, i) => ({
      name: `App ${i}`,
      path: `C:\\App${i}.exe`,
      sourcePath: `C:\\App${i}.exe`,
      isShortcut: false,
      score: 1000 - i,
      source: "program_files",
      sourceLabel: "程序目录",
      isInternal: false,
    }));
    const top = topResults(scored, 10);
    expect(top).toHaveLength(10);
    expect(top[0].score).toBe(1000);
  });

  it("defaults to 100", () => {
    const scored: ScoredApp[] = Array.from({ length: 150 }, (_, i) => ({
      name: `App ${i}`,
      path: `C:\\App${i}.exe`,
      sourcePath: `C:\\App${i}.exe`,
      isShortcut: false,
      score: 1000 - i,
      source: "program_files",
      sourceLabel: "程序目录",
      isInternal: false,
    }));
    const top = topResults(scored);
    expect(top).toHaveLength(100);
  });
});
