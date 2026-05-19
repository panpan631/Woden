import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  scanInstalledApps,
  setFsAdapter,
  resetFsAdapter,
  setShellAdapter,
  resetShellAdapter,
} from "../main/services/installedAppsScanner";

// ── Adapter mocks ─────────────────────────────────────────────────────────────

const mockFs = {
  readdirSync: vi.fn(),
  statSync: vi.fn(),
};

const mockShell = {
  readShortcutLink: vi.fn(),
};

// Mock windowsRegistryApps — local module, safe to vi.mock
vi.mock("../main/services/windowsRegistryApps", () => ({
  scanRegistryApps: vi.fn(),
}));

import { scanRegistryApps } from "../main/services/windowsRegistryApps";

// ── Helpers ───────────────────────────────────────────────────────────────────

function dirEntry(name: string, isDirectory: boolean, isFile?: boolean) {
  return {
    name,
    isDirectory: () => isDirectory,
    isFile: () => isFile ?? !isDirectory,
    isSymbolicLink: () => false,
    isBlockDevice: () => false,
    isCharacterDevice: () => false,
    isFIFO: () => false,
    isSocket: () => false,
  } as any;
}

// ── Setup ─────────────────────────────────────────────────────────────────────

const SCAN_DIRS = [
  "C:\\Users\\TestUser\\Desktop",
  "C:\\Users\\Public\\Desktop",
  "C:\\Users\\TestUser\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs",
  "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs",
  "C:\\Users\\TestUser\\AppData\\Roaming\\Microsoft\\Internet Explorer\\Quick Launch\\User Pinned\\TaskBar",
  "C:\\Program Files",
  "C:\\Program Files (x86)",
];

beforeEach(() => {
  vi.clearAllMocks();

  vi.stubEnv("USERPROFILE", "C:\\Users\\TestUser");
  vi.stubEnv("PUBLIC", "C:\\Users\\Public");
  vi.stubEnv("APPDATA", "C:\\Users\\TestUser\\AppData\\Roaming");
  vi.stubEnv("ProgramData", "C:\\ProgramData");
  vi.stubEnv("ProgramFiles", "C:\\Program Files");
  vi.stubEnv("ProgramFiles(x86)", "C:\\Program Files (x86)");

  // By default, all scan dirs exist; other dirs throw ENOENT
  mockFs.statSync.mockImplementation((p: string) => {
    if (SCAN_DIRS.includes(p)) return { isDirectory: () => true };
    throw new Error("ENOENT");
  });

  // By default, readdir returns empty for all directories
  mockFs.readdirSync.mockReturnValue([]);

  // By default, registry scan returns empty
  (scanRegistryApps as ReturnType<typeof vi.fn>).mockResolvedValue([]);

  // Inject DI adapters
  setFsAdapter(mockFs);
  setShellAdapter(mockShell);
});

afterEach(() => {
  resetFsAdapter();
  resetShellAdapter();
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("scanInstalledApps", () => {
  // ── .exe scanning ─────────────────────────────────────────────────────────

  it("scans .exe files from scan directories", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Program Files") {
        return [dirEntry("Google", true)];
      }
      if (dir === "C:\\Program Files\\Google") {
        return [dirEntry("Chrome", true)];
      }
      if (dir === "C:\\Program Files\\Google\\Chrome") {
        return [dirEntry("Application", true)];
      }
      if (dir === "C:\\Program Files\\Google\\Chrome\\Application") {
        return [dirEntry("chrome.exe", false, true)];
      }
      return [];
    });

    const apps = await scanInstalledApps();
    const chrome = apps.find((a) => a.name === "chrome");
    expect(chrome).toBeDefined();
    expect(chrome!.path).toContain("chrome.exe");
    expect(chrome!.isShortcut).toBe(false);
  });

  it("ignores non-exe/non-lnk files", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Program Files") {
        return [
          dirEntry("readme.txt", false, true),
          dirEntry("image.png", false, true),
          dirEntry("data.dll", false, true),
        ];
      }
      return [];
    });

    const apps = await scanInstalledApps();
    expect(apps).toHaveLength(0);
  });

  it("ignores hidden/system directories starting with $", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Program Files") {
        return [
          dirEntry("$Windows.~BT", true),
          dirEntry("$Recycle.Bin", true),
          dirEntry("node_modules", true),
          dirEntry("Google", true),
        ];
      }
      if (dir === "C:\\Program Files\\Google") {
        return [dirEntry("chrome.exe", false, true)];
      }
      return [];
    });

    const apps = await scanInstalledApps();
    expect(apps).toHaveLength(1);
    expect(apps[0].name).toBe("chrome");
  });

  it("scans nested directories up to MAX_DEPTH (5)", async () => {
    const dirsVisited: string[] = [];
    mockFs.readdirSync.mockImplementation((dir: string) => {
      dirsVisited.push(dir);
      if (dir.startsWith("C:\\Program Files\\Deep")) {
        return [dirEntry("nested", true)];
      }
      if (dir === "C:\\Program Files") {
        return [dirEntry("Deep", true)];
      }
      return [];
    });

    await scanInstalledApps();
    const deepCalls = dirsVisited.filter((d) => d.includes("Deep"));
    expect(deepCalls.length).toBeLessThanOrEqual(6);
  });

  // ── .lnk scanning ─────────────────────────────────────────────────────────

  it("scans .lnk files and resolves shortcuts", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Users\\TestUser\\Desktop") {
        return [dirEntry("Chrome.lnk", false, true)];
      }
      return [];
    });

    mockShell.readShortcutLink.mockReturnValue({
      target: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    });

    const apps = await scanInstalledApps();
    expect(apps).toHaveLength(1);
    expect(apps[0].name).toBe("Chrome");
    expect(apps[0].path).toBe("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe");
    expect(apps[0].isShortcut).toBe(true);
    expect(apps[0].sourcePath).toBe("C:\\Users\\TestUser\\Desktop\\Chrome.lnk");
  });

  it("skips shortcut resolution failure gracefully", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Users\\TestUser\\Desktop") {
        return [dirEntry("Broken.lnk", false, true)];
      }
      return [];
    });

    mockShell.readShortcutLink.mockImplementation(() => {
      throw new Error("Cannot read shortcut");
    });

    const apps = await scanInstalledApps();
    expect(apps).toHaveLength(0);
  });

  it("skips shortcut resolution when target is not exe/bat/cmd", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Users\\TestUser\\Desktop") {
        return [dirEntry("Doc.lnk", false, true)];
      }
      return [];
    });

    mockShell.readShortcutLink.mockReturnValue({
      target: "C:\\docs\\readme.pdf",
    });

    const apps = await scanInstalledApps();
    expect(apps).toHaveLength(0);
  });

  // ── Deduplication ─────────────────────────────────────────────────────────

  it("deduplicates apps by resolved path", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Users\\TestUser\\Desktop") {
        return [dirEntry("Chrome.lnk", false, true)];
      }
      if (dir === "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs") {
        return [dirEntry("Google Chrome.lnk", false, true)];
      }
      return [];
    });

    mockShell.readShortcutLink.mockReturnValue({
      target: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    });

    const apps = await scanInstalledApps();
    const chromeApps = apps.filter((a) => a.path.includes("chrome.exe"));
    expect(chromeApps).toHaveLength(1);
  });

  // ── Registry integration ──────────────────────────────────────────────────

  it("includes registry apps and deduplicates against filesystem", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Program Files") {
        return [dirEntry("chrome.exe", false, true)];
      }
      return [];
    });

    (scanRegistryApps as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        name: "Google Chrome",
        path: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        sourcePath: "registry://apppaths/chrome.exe",
        isShortcut: false,
      },
      {
        name: "Node.js",
        path: "C:\\Program Files\\nodejs\\node.exe",
        sourcePath: "registry://apppaths/node.exe",
        isShortcut: false,
      },
    ]);

    const apps = await scanInstalledApps();
    expect(apps).toHaveLength(3);
  });

  it("handles registry scan failure gracefully", async () => {
    (scanRegistryApps as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error("Registry access denied"),
    );

    const apps = await scanInstalledApps();
    expect(apps).toEqual([]);
  });

  // ── Sorting ───────────────────────────────────────────────────────────────

  it("sorts results alphabetically by name", async () => {
    mockFs.readdirSync.mockImplementation((dir: string) => {
      if (dir === "C:\\Program Files") {
        return [
          dirEntry("Zoom.exe", false, true),
          dirEntry("Chrome.exe", false, true),
          dirEntry("Brave.exe", false, true),
        ];
      }
      return [];
    });

    const apps = await scanInstalledApps();
    expect(apps).toHaveLength(3);
    expect(apps[0].name).toBe("Brave");
    expect(apps[1].name).toBe("Chrome");
    expect(apps[2].name).toBe("Zoom");
  });
});
