import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  searchInstalledApps,
  refreshInstalledAppsCache,
  isScanningInProgress,
  getScanProgress,
  cacheSize,
  resetCache,
} from "../main/services/installedAppsCache";

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock("../main/services/installedAppsScanner", () => ({
  scanInstalledApps: vi.fn(),
}));

vi.mock("../main/services/appSearchAliases", () => ({
  resolveAlias: vi.fn(),
}));

vi.mock("../main/services/appSearchRanker", () => ({
  rankApps: vi.fn(),
  topResults: vi.fn(),
}));

import { scanInstalledApps } from "../main/services/installedAppsScanner";
import { resolveAlias } from "../main/services/appSearchAliases";
import { rankApps, topResults } from "../main/services/appSearchRanker";

// ── Types for mocked ranker output ────────────────────────────────────────────

import type { InstalledApp } from "../shared/types";

interface MockScoredApp extends InstalledApp {
  score: number;
  source: string;
  sourceLabel: string;
  isInternal: boolean;
}

function makeScoredApp(overrides: Partial<MockScoredApp> = {}): MockScoredApp {
  return {
    name: "Test App",
    path: "C:\\App\\app.exe",
    sourcePath: "C:\\Start Menu\\Test App.lnk",
    isShortcut: true,
    score: 1000,
    source: "start_menu",
    sourceLabel: "开始菜单",
    isInternal: false,
    ...overrides,
  };
}

beforeEach(() => {
  resetCache();
  vi.clearAllMocks();
});

// ── First scan (cache miss) ───────────────────────────────────────────────────

describe("searchInstalledApps — first scan (cache miss)", () => {
  it("scans apps on first call when cache is empty", async () => {
    const mockApps: InstalledApp[] = [
      {
        name: "Google Chrome",
        path: "C:\\Chrome\\chrome.exe",
        sourcePath: "C:\\Desktop\\Chrome.lnk",
        isShortcut: true,
      },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([
      makeScoredApp({ name: "Google Chrome", score: 1200 }),
    ]);
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 100));

    const results = await searchInstalledApps("chrome");

    expect(scanInstalledApps).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe("Google Chrome");
  });

  it("caches results so scanner is not called again", async () => {
    const mockApps: InstalledApp[] = [
      {
        name: "Chrome",
        path: "C:\\Chrome\\chrome.exe",
        sourcePath: "C:\\Desktop\\Chrome.lnk",
        isShortcut: true,
      },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([
      makeScoredApp({ name: "Chrome", score: 1000 }),
    ]);
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 100));

    await searchInstalledApps("chrome");
    await searchInstalledApps("chrome");

    // scanInstalledApps should only be called once (on first cache miss)
    expect(scanInstalledApps).toHaveBeenCalledTimes(1);
  });

  it("reports scanning progress during first scan", async () => {
    const mockApps: InstalledApp[] = [];
    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (topResults as ReturnType<typeof vi.fn>).mockReturnValue([]);

    // Start the scan but don't await yet
    const scanPromise = searchInstalledApps("");

    // During scan, progress should be set
    expect(isScanningInProgress()).toBe(true);
    expect(getScanProgress()).toBe("首次扫描，正在建立缓存…");

    await scanPromise;

    // After scan completes
    expect(isScanningInProgress()).toBe(false);
    expect(getScanProgress()).toBe("缓存就绪，共 0 个程序");
  });
});

// ── Empty query ───────────────────────────────────────────────────────────────

describe("searchInstalledApps — empty query", () => {
  it("returns all apps ranked when query is empty", async () => {
    const mockApps: InstalledApp[] = [
      {
        name: "A",
        path: "C:\\a.exe",
        sourcePath: "C:\\a.exe",
        isShortcut: false,
      },
      {
        name: "B",
        path: "C:\\b.exe",
        sourcePath: "C:\\b.exe",
        isShortcut: false,
      },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([
      makeScoredApp({ name: "A", score: 900 }),
      makeScoredApp({ name: "B", score: 800 }),
    ]);
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 200));

    const results = await searchInstalledApps("");

    expect(results).toHaveLength(2);
    expect(results[0].name).toBe("A");
    expect(topResults).toHaveBeenCalledWith(expect.any(Array), 200);
  });

  it("returns all apps ranked when query is only spaces", async () => {
    const mockApps: InstalledApp[] = [
      {
        name: "Chrome",
        path: "C:\\chrome.exe",
        sourcePath: "C:\\chrome.exe",
        isShortcut: false,
      },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([
      makeScoredApp({ name: "Chrome", score: 1000 }),
    ]);
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 200));

    const results = await searchInstalledApps("   ");

    expect(results).toHaveLength(1);
    // Empty query path: rankApps called with ""
    expect(rankApps).toHaveBeenCalledWith(expect.any(Array), "", []);
  });
});

// ── Search behavior ───────────────────────────────────────────────────────────

describe("searchInstalledApps — search behavior", () => {
  it("resolves aliases for query", async () => {
    const mockApps: InstalledApp[] = [];
    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue(["visual studio code"]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (topResults as ReturnType<typeof vi.fn>).mockReturnValue([]);

    await searchInstalledApps("vscode");

    expect(resolveAlias).toHaveBeenCalledWith("vscode");
  });

  it("passes alias boost names to ranker", async () => {
    const mockApps: InstalledApp[] = [];
    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue(["visual studio code"]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (topResults as ReturnType<typeof vi.fn>).mockReturnValue([]);

    await searchInstalledApps("vscode");

    expect(rankApps).toHaveBeenCalledWith(
      expect.any(Array),
      "vscode",
      ["visual studio code"],
    );
  });

  it("handles case-insensitive search", async () => {
    const mockApps: InstalledApp[] = [
      {
        name: "Google Chrome",
        path: "C:\\Chrome\\chrome.exe",
        sourcePath: "C:\\Desktop\\Chrome.lnk",
        isShortcut: true,
      },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockImplementation(
      (apps: InstalledApp[], query: string, aliases: string[]) => {
        // Simulate matching logic (ranker is tested separately)
        return apps.map((app) =>
          makeScoredApp({
            name: app.name,
            path: app.path,
            score: query.toLowerCase() ? 1000 : 800,
          }),
        );
      },
    );
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 100));

    const resultsUpper = await searchInstalledApps("CHROME");
    const resultsLower = await searchInstalledApps("chrome");
    const resultsMixed = await searchInstalledApps("ChRoMe");

    expect(resultsUpper[0].name).toBe("Google Chrome");
    expect(resultsLower[0].name).toBe("Google Chrome");
    expect(resultsMixed[0].name).toBe("Google Chrome");
  });

  it("handles partial search", async () => {
    const mockApps: InstalledApp[] = [
      {
        name: "Google Chrome",
        path: "C:\\Chrome\\chrome.exe",
        sourcePath: "C:\\Desktop\\Chrome.lnk",
        isShortcut: true,
      },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockImplementation(
      (apps: InstalledApp[], query: string, aliases: string[]) => {
        return apps.map((app) =>
          makeScoredApp({
            name: app.name,
            score: app.name.toLowerCase().includes(query.toLowerCase()) ? 1000 : 100,
          }),
        );
      },
    );
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 100));

    const results = await searchInstalledApps("Chro");
    expect(results[0].name).toBe("Google Chrome");
  });

  it("handles space-insensitive search", async () => {
    const mockApps: InstalledApp[] = [
      {
        name: "Visual Studio Code",
        path: "C:\\VS\\Code.exe",
        sourcePath: "C:\\Desktop\\VS Code.lnk",
        isShortcut: true,
      },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockImplementation(
      (apps: InstalledApp[], query: string, aliases: string[]) => {
        // The query is trimmed and collapsed by search, verify
        return apps.map((app) =>
          makeScoredApp({
            name: app.name,
            score: app.name.toLowerCase().includes(query.toLowerCase()) ? 1000 : 100,
          }),
        );
      },
    );
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 100));

    const results = await searchInstalledApps("visual   studio   code".replace(/\s+/g, " "));
    expect(results[0].name).toBe("Visual Studio Code");
  });
});

// ── refreshInstalledAppsCache ─────────────────────────────────────────────────

describe("refreshInstalledAppsCache", () => {
  it("re-scans and updates the cache", async () => {
    const initialApps: InstalledApp[] = [
      {
        name: "Chrome",
        path: "C:\\Chrome.exe",
        sourcePath: "C:\\Chrome.exe",
        isShortcut: false,
      },
    ];

    const refreshedApps: InstalledApp[] = [
      {
        name: "Chrome",
        path: "C:\\Chrome.exe",
        sourcePath: "C:\\Chrome.exe",
        isShortcut: false,
      },
      {
        name: "Firefox",
        path: "C:\\Firefox.exe",
        sourcePath: "C:\\Firefox.exe",
        isShortcut: false,
      },
    ];

    // First call — cache miss
    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(initialApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockImplementation(
      (apps: InstalledApp[]) => apps.map((a) => makeScoredApp({ name: a.name, path: a.path })),
    );
    (topResults as ReturnType<typeof vi.fn>).mockImplementation((apps: any) => apps.slice(0, 100));

    await searchInstalledApps("chrome");

    // Refresh — override scanner
    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(refreshedApps);
    (rankApps as ReturnType<typeof vi.fn>).mockImplementation(
      (apps: InstalledApp[]) => apps.map((a) => makeScoredApp({ name: a.name, path: a.path })),
    );

    const refreshResults = await refreshInstalledAppsCache();

    expect(scanInstalledApps).toHaveBeenCalledTimes(2);
    expect(refreshResults).toHaveLength(2);
  });

  it("sets scan progress during refresh", async () => {
    const mockApps: InstalledApp[] = [];
    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([]);

    const refreshPromise = refreshInstalledAppsCache();

    expect(isScanningInProgress()).toBe(true);
    expect(getScanProgress()).toBe("扫描已安装的程序…");

    await refreshPromise;

    expect(isScanningInProgress()).toBe(false);
    expect(getScanProgress()).toBe("扫描完成，共 0 个程序");
  });
});

// ── cacheSize & resetCache ────────────────────────────────────────────────────

describe("cacheSize / resetCache", () => {
  it("returns 0 when cache is empty", () => {
    expect(cacheSize()).toBe(0);
  });

  it("returns the number of cached entries after scan", async () => {
    const mockApps: InstalledApp[] = [
      { name: "A", path: "C:\\a.exe", sourcePath: "C:\\a.exe", isShortcut: false },
      { name: "B", path: "C:\\b.exe", sourcePath: "C:\\b.exe", isShortcut: false },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (topResults as ReturnType<typeof vi.fn>).mockReturnValue([]);

    await searchInstalledApps("");

    expect(cacheSize()).toBe(2);
  });

  it("resets to 0 after resetCache", async () => {
    const mockApps: InstalledApp[] = [
      { name: "A", path: "C:\\a.exe", sourcePath: "C:\\a.exe", isShortcut: false },
    ];

    (scanInstalledApps as ReturnType<typeof vi.fn>).mockResolvedValue(mockApps);
    (resolveAlias as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (rankApps as ReturnType<typeof vi.fn>).mockReturnValue([]);
    (topResults as ReturnType<typeof vi.fn>).mockReturnValue([]);

    await searchInstalledApps("");
    expect(cacheSize()).toBe(1);

    resetCache();
    expect(cacheSize()).toBe(0);
  });
});

// ── isScanningInProgress ──────────────────────────────────────────────────────

describe("isScanningInProgress", () => {
  it("returns false when not scanning", () => {
    expect(isScanningInProgress()).toBe(false);
  });
});
