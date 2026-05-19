import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  scanRegistryApps,
  scanKnownPaths,
  setExecAdapter,
  resetExecAdapter,
  setFsAdapter,
  resetFsAdapter,
} from "../main/services/windowsRegistryApps";

// ── Adapter mocks ─────────────────────────────────────────────────────────────

const mockExec = {
  execFile: vi.fn(),
};

const mockFs = {
  existsSync: vi.fn(),
  readdirSync: vi.fn(),
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Helper: succeed a promisify(execFile) call with the given stdout. */
function mockExecFileSuccess(stdout: string) {
  mockFs.existsSync.mockReturnValue(false);
  mockExec.execFile.mockResolvedValue({ stdout, stderr: "" });
}

/** Helper: fail an execFile call. */
function mockExecFileError() {
  mockExec.execFile.mockRejectedValue(new Error("reg not available"));
}

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("USERPROFILE", "C:\\Users\\TestUser");
  mockFs.existsSync.mockReturnValue(false);
  mockFs.readdirSync.mockReturnValue([]);

  setExecAdapter(mockExec);
  setFsAdapter(mockFs);
});

afterEach(() => {
  resetExecAdapter();
  resetFsAdapter();
});

// ── scanKnownPaths ────────────────────────────────────────────────────────────

describe("scanKnownPaths", () => {
  it("returns empty array when no known paths exist", () => {
    const result = scanKnownPaths();
    expect(result).toEqual([]);
  });

  it("detects Chrome when installed at default x64 path", () => {
    mockFs.existsSync.mockImplementation(((p: string) => {
      return p === "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
    }) as any);
    const result = scanKnownPaths();
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Google Chrome");
    expect(result[0].path).toBe("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe");
    expect(result[0].sourcePath).toContain("known://");
    expect(result[0].isShortcut).toBe(false);
  });

  it("detects Chrome when installed at default x86 path", () => {
    mockFs.existsSync.mockImplementation(((p: string) => {
      return p === "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
    }) as any);
    const result = scanKnownPaths();
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Google Chrome");
  });

  it("detects VS Code when USERPROFILE-based path matches", () => {
    mockFs.existsSync.mockImplementation(((p: string) => {
      return p.includes("Microsoft VS Code\\Code.exe");
    }) as any);
    const result = scanKnownPaths();
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Visual Studio Code");
    expect(result[0].path).toContain("Code.exe");
  });

  it("detects multiple known apps simultaneously", () => {
    mockFs.existsSync.mockReturnValue(true);
    const result = scanKnownPaths();
    expect(result.length).toBeGreaterThanOrEqual(4);
    const names = result.map((r) => r.name);
    expect(names).toContain("Google Chrome");
    expect(names).toContain("Microsoft Edge");
    expect(names).toContain("Visual Studio Code");
  });
});

// ── scanRegistryApps ──────────────────────────────────────────────────────────

describe("scanRegistryApps", () => {
  beforeEach(() => {
    mockFs.existsSync.mockReturnValue(false);
  });

  it("returns empty array when registry queries fail", async () => {
    mockExecFileError();
    const apps = await scanRegistryApps();
    expect(apps).toEqual([]);
  });

  it("returns known paths even when registry fails", async () => {
    mockFs.existsSync.mockImplementation(((p: string) => {
      return p === "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
    }) as any);

    mockExecFileError();

    const apps = await scanRegistryApps();
    expect(apps.length).toBeGreaterThanOrEqual(1);
    expect(apps.some((a) => a.name === "Google Chrome")).toBe(true);
  });

  it("parses App Paths registry output for HKLM", async () => {
    mockFs.existsSync.mockImplementation(((p: string) => {
      return p === "C:\\Custom\\chrome.exe";
    }) as any);

    let callIndex = 0;
    mockExec.execFile.mockImplementation(() => {
      callIndex++;
      if (callIndex === 1) {
        return Promise.resolve({
          stdout: `
HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe
    (Default)    REG_SZ    C:\\Custom\\chrome.exe
`,
          stderr: "",
        });
      }
      return Promise.reject(new Error("no data"));
    });

    const apps = await scanRegistryApps();
    const chrome = apps.find((a) => a.path.includes("chrome.exe"));
    expect(chrome).toBeDefined();
    expect(chrome!.name).toMatch(/Chrome/i);
    expect(chrome!.sourcePath).toContain("registry://apppaths/");
  });

  it("parses Uninstall registry output for HKLM", async () => {
    mockFs.existsSync.mockImplementation(((p: string) => {
      return p === "C:\\Program Files\\SOLIDWORKS Corp\\SLDWORKS.exe";
    }) as any);

    let callIndex = 0;
    mockExec.execFile.mockImplementation(() => {
      callIndex++;
      if (callIndex === 3) {
        return Promise.resolve({
          stdout: `
HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{SOLIDWORKS}
    DisplayName    REG_SZ    SOLIDWORKS 2023
    DisplayIcon    REG_SZ    C:\\Program Files\\SOLIDWORKS Corp\\SLDWORKS.exe,0
`,
          stderr: "",
        });
      }
      return Promise.reject(new Error("no data"));
    });

    const apps = await scanRegistryApps();
    const sw = apps.find((a) => a.name === "SOLIDWORKS 2023");
    expect(sw).toBeDefined();
    expect(sw!.path).toBe("C:\\Program Files\\SOLIDWORKS Corp\\SLDWORKS.exe");
    expect(sw!.sourcePath).toContain("registry://uninstall/");
    expect(sw!.isShortcut).toBe(false);
  });

  it("skips uninstall entries with no executable path", async () => {
    let callIndex = 0;
    mockExec.execFile.mockImplementation(() => {
      callIndex++;
      if (callIndex === 3) {
        return Promise.resolve({
          stdout: `
HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{NOEXE}
    DisplayName    REG_SZ    Some App With No Exe
`,
          stderr: "",
        });
      }
      return Promise.reject(new Error("no data"));
    });

    const apps = await scanRegistryApps();
    const noExe = apps.find((a) => a.name === "Some App With No Exe");
    expect(noExe).toBeUndefined();
  });

  it("deduplicates uninstall entries by display name", async () => {
    mockFs.existsSync.mockReturnValue(true);

    let callIndex = 0;
    mockExec.execFile.mockImplementation(() => {
      callIndex++;
      if (callIndex === 3) {
        return Promise.resolve({
          stdout: `
HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{DUP1}
    DisplayName    REG_SZ    Duplicate App
    DisplayIcon    REG_SZ    C:\\Program Files\\dup\\app.exe
HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{DUP2}
    DisplayName    REG_SZ    Duplicate App
    DisplayIcon    REG_SZ    C:\\Program Files\\dup\\app.exe
`,
          stderr: "",
        });
      }
      return Promise.reject(new Error("no data"));
    });

    const apps = await scanRegistryApps();
    const dups = apps.filter((a) => a.name === "Duplicate App");
    expect(dups).toHaveLength(1);
  });
});
