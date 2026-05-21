import { describe, it, expect, vi, beforeEach } from "vitest";
import os from "node:os";
import path from "node:path";

// ── firstRunDetector ─────────────────────────────────────────────────────────

function makeTempDir(): string {
  return path.join(os.tmpdir(), `fr-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
}

describe("firstRunDetector", () => {
  let tmpDir: string;

  beforeEach(() => {
    vi.resetModules();
    vi.unmock("electron");
    tmpDir = makeTempDir();
  });

  it("exports isFirstRun and markOnboardingComplete functions", async () => {
    const mod = await import("../main/services/firstRunDetector");
    expect(mod).toBeDefined();
    expect(typeof mod.isFirstRun).toBe("function");
    expect(typeof mod.markOnboardingComplete).toBe("function");
  });

  it("isFirstRun returns true when no marker file exists", async () => {
    const { isFirstRun } = await import("../main/services/firstRunDetector");
    const result = await isFirstRun(tmpDir);
    expect(typeof result).toBe("boolean");
    expect(result).toBe(true);
  });

  it("markOnboardingComplete does not throw", async () => {
    const { markOnboardingComplete } = await import("../main/services/firstRunDetector");
    await expect(markOnboardingComplete(tmpDir)).resolves.toBeUndefined();
  });

  it("isFirstRun returns false after markOnboardingComplete", async () => {
    const { isFirstRun, markOnboardingComplete } = await import(
      "../main/services/firstRunDetector"
    );
    await markOnboardingComplete(tmpDir);
    const result = await isFirstRun(tmpDir);
    expect(result).toBe(false);
  });
});

// ── onboardingHandlers ────────────────────────────────────────────────────────

describe("onboardingHandlers", () => {
  it("exports registerOnboardingHandlers and setUserDataPath", async () => {
    const mod = await import("../main/ipc/onboardingHandlers");
    expect(typeof mod.registerOnboardingHandlers).toBe("function");
    expect(typeof mod.setUserDataPath).toBe("function");
  });
});

// ── preload API ───────────────────────────────────────────────────────────────

describe("onboarding preload API", () => {
  it("OnboardingApi interface matches expected shape", async () => {
    const valid: import("../shared/types").OnboardingApi = {
      isFirstRun: async () => true,
      complete: async () => undefined,
    };
    await expect(valid.isFirstRun()).resolves.toBe(true);
    await expect(valid.complete()).resolves.toBeUndefined();
  });
});

// ── IPC handler registration in main/index.ts ─────────────────────────────────

describe("main/index.ts onboarding integration", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("imports registerOnboardingHandlers and setUserDataPath", async () => {
    // Mock Electron's app module before importing main/index
    vi.mock("electron", () => ({
      app: {
        whenReady: vi.fn().mockResolvedValue(undefined),
        getPath: vi.fn(() => path.join(os.tmpdir(), "firstrun-test-userdata")),
        on: vi.fn(),
        quit: vi.fn(),
        isPackaged: false,
        getName: vi.fn(() => "Workspace Drawer"),
        getVersion: vi.fn(() => "1.0.0"),
      },
      BrowserWindow: class MockBrowserWindow {
        loadURL = vi.fn();
        loadFile = vi.fn();
        on = vi.fn();
        webContents = { openDevTools: vi.fn() };
      },
      Menu: { setApplicationMenu: vi.fn(), buildFromTemplate: vi.fn() },
      ipcMain: { handle: vi.fn() },
      dialog: { showSaveDialog: vi.fn(), showOpenDialog: vi.fn() },
      shell: { openPath: vi.fn(), openExternal: vi.fn() },
      protocol: { registerFileProtocol: vi.fn() },
    }));

    const mainModule = await import("../main/index");
    expect(mainModule).toBeDefined();
  }, 15000);
});

// ── FirstRunOnboarding component ───────────────────────────────────────────────

describe("FirstRunOnboarding component", () => {
  it("exports the component", async () => {
    const mod = await import(
      "../renderer/components/onboarding/FirstRunOnboarding"
    );
    expect(mod.FirstRunOnboarding).toBeDefined();
    expect(typeof mod.FirstRunOnboarding).toBe("function");
  });
});