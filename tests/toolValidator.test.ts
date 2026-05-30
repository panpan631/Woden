import { describe, expect, it, vi } from "vitest";
import { validateToolTarget, type ValidatorDeps } from "../main/services/toolValidator";
import type { ShortcutResolveResult } from "../shared/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeDeps(overrides: Partial<ValidatorDeps> = {}): ValidatorDeps {
  return {
    fileExists:      vi.fn().mockReturnValue(true),
    isDirectory:     vi.fn().mockReturnValue(false),
    resolveShortcut: vi.fn().mockReturnValue({ success: false } as ShortcutResolveResult),
    detectRuntime:   vi.fn().mockReturnValue({ available: true, checkedCommand: "python" }),
    ...overrides
  };
}

// ── command ───────────────────────────────────────────────────────────────────

describe("validateToolTarget — command", () => {
  it("always returns canAdd:true for non-empty target", () => {
    const result = validateToolTarget("command", "npm run dev", makeDeps());
    expect(result.canAdd).toBe(true);
    expect(result.errorMessage).toBeUndefined();
  });

  it("returns canAdd:false for empty target", () => {
    const result = validateToolTarget("command", "   ", makeDeps());
    expect(result.canAdd).toBe(false);
  });

  it("suggests the first word as name", () => {
    const result = validateToolTarget("command", "npm run dev", makeDeps());
    expect(result.suggestedName).toBe("npm");
  });
});

// ── url ───────────────────────────────────────────────────────────────────────

describe("validateToolTarget — url", () => {
  it("accepts https URLs", () => {
    const result = validateToolTarget("url", "https://github.com/user/repo", makeDeps());
    expect(result.canAdd).toBe(true);
    expect(result.suggestedName).toBe("github.com");
  });

  it("accepts http URLs", () => {
    const result = validateToolTarget("url", "http://localhost:3000", makeDeps());
    expect(result.canAdd).toBe(true);
  });

  it("rejects bare domain without scheme", () => {
    // Bare domains become valid URLs when prefixed with https://
    // but if they have no dot they'll fail URL parsing
    const result = validateToolTarget("url", "not-a-url !!!", makeDeps());
    // The validator prefixes https:// then tries URL.parse — this has a space so fails
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain("URL 格式不正确");
  });

  it("shows detectionInfo with hostname", () => {
    const result = validateToolTarget("url", "https://notion.so/workspace", makeDeps());
    expect(result.detectionInfo).toContain("notion.so");
  });
});

// ── app ───────────────────────────────────────────────────────────────────────

describe("validateToolTarget — app", () => {
  it("accepts existing .exe", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(true) });
    const result = validateToolTarget("app", "C:\\Program Files\\Chrome\\chrome.exe", deps);
    expect(result.canAdd).toBe(true);
    expect(result.suggestedName).toBe("chrome");
    expect(result.detectionInfo).toContain("chrome.exe");
  });

  it("rejects missing .exe", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(false) });
    const result = validateToolTarget("app", "C:\\Missing.exe", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain("不存在");
  });

  it("rejects unsupported extension", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(true) });
    const result = validateToolTarget("app", "C:\\App.dmg", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain(".dmg");
  });

  it("accepts .lnk when file exists and resolves successfully", () => {
    const deps = makeDeps({
      fileExists: vi.fn().mockReturnValue(true),
      resolveShortcut: vi.fn().mockReturnValue({
        success: true,
        targetPath: "C:\\Program Files\\Chrome\\chrome.exe",
        appName: "Chrome"
      } as ShortcutResolveResult)
    });
    const result = validateToolTarget("app", "C:\\Users\\User\\Desktop\\Chrome.lnk", deps);
    expect(result.canAdd).toBe(true);
    expect(result.resolvedPath).toBe("C:\\Program Files\\Chrome\\chrome.exe");
    expect(result.suggestedName).toBe("Chrome");
    expect(result.detectionInfo).toContain("chrome.exe");
  });

  it("allows .lnk with warning when shortcut cannot be resolved", () => {
    const deps = makeDeps({
      fileExists: vi.fn().mockReturnValue(true),
      resolveShortcut: vi.fn().mockReturnValue({
        success: false,
        errorMessage: "无法解析此快捷方式，请选择原始 .exe 文件。"
      } as ShortcutResolveResult)
    });
    const result = validateToolTarget("app", "C:\\Desktop\\UnknownApp.lnk", deps);
    expect(result.canAdd).toBe(true); // allow adding but warn
    expect(result.warningMessage).toBeTruthy();
  });

  it("blocks .lnk when the shortcut file does not exist", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(false) });
    const result = validateToolTarget("app", "C:\\Desktop\\Missing.lnk", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain("不存在");
  });

  it("accepts .url internet shortcut when file exists", () => {
    const deps = makeDeps({
      fileExists: vi.fn().mockReturnValue(true)
    });
    const result = validateToolTarget("app", "C:\\Users\\User\\Desktop\\SolidWorks.url", deps);
    expect(result.canAdd).toBe(true);
    expect(result.suggestedName).toBe("SolidWorks");
    expect(result.detectionInfo).toContain("Internet 快捷方式");
  });

  it("blocks .url when the internet shortcut file does not exist", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(false) });
    const result = validateToolTarget("app", "C:\\Desktop\\Missing.url", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain("Internet 快捷方式");
  });
});

// ── file ──────────────────────────────────────────────────────────────────────

describe("validateToolTarget — file", () => {
  it("accepts existing regular file", () => {
    const deps = makeDeps({
      fileExists:  vi.fn().mockReturnValue(true),
      isDirectory: vi.fn().mockReturnValue(false)
    });
    const result = validateToolTarget("file", "C:\\Projects\\README.md", deps);
    expect(result.canAdd).toBe(true);
    expect(result.suggestedName).toBe("README.md");
  });

  it("rejects missing file", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(false) });
    const result = validateToolTarget("file", "C:\\Missing.txt", deps);
    expect(result.canAdd).toBe(false);
  });

  it("rejects directories when type is file", () => {
    const deps = makeDeps({
      fileExists:  vi.fn().mockReturnValue(true),
      isDirectory: vi.fn().mockReturnValue(true)
    });
    const result = validateToolTarget("file", "C:\\Projects", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain("文件夹");
  });
});

// ── folder ────────────────────────────────────────────────────────────────────

describe("validateToolTarget — folder", () => {
  it("accepts existing directory", () => {
    const deps = makeDeps({
      fileExists:  vi.fn().mockReturnValue(true),
      isDirectory: vi.fn().mockReturnValue(true)
    });
    const result = validateToolTarget("folder", "C:\\Projects\\MyApp", deps);
    expect(result.canAdd).toBe(true);
    expect(result.suggestedName).toBe("MyApp");
  });

  it("rejects missing folder", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(false) });
    const result = validateToolTarget("folder", "C:\\Missing", deps);
    expect(result.canAdd).toBe(false);
  });

  it("rejects files when type is folder", () => {
    const deps = makeDeps({
      fileExists:  vi.fn().mockReturnValue(true),
      isDirectory: vi.fn().mockReturnValue(false)
    });
    const result = validateToolTarget("folder", "C:\\file.txt", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain("文件");
  });
});

// ── script ────────────────────────────────────────────────────────────────────

describe("validateToolTarget — script", () => {
  it("accepts .bat script (always-available runtime)", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(true) });
    const result = validateToolTarget("script", "C:\\scripts\\build.bat", deps);
    expect(result.canAdd).toBe(true);
    expect(result.detectionInfo).toContain("批处理脚本");
    expect(result.detectionInfo).toContain("始终可用");
    expect(deps.detectRuntime).not.toHaveBeenCalled();
  });

  it("accepts .cmd script (always-available runtime)", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(true) });
    const result = validateToolTarget("script", "C:\\scripts\\run.cmd", deps);
    expect(result.canAdd).toBe(true);
    expect(result.detectionInfo).toContain("始终可用");
  });

  it("accepts .py with Python detected", () => {
    const deps = makeDeps({
      fileExists:    vi.fn().mockReturnValue(true),
      detectRuntime: vi.fn().mockReturnValue({ available: true, checkedCommand: "python" })
    });
    const result = validateToolTarget("script", "C:\\scripts\\clean.py", deps);
    expect(result.canAdd).toBe(true);
    expect(result.detectionInfo).toContain("Python 脚本");
    expect(result.detectionInfo).toContain("已检测到 Python");
    expect(result.warningMessage).toBeUndefined();
  });

  it("allows .py but warns when Python is missing", () => {
    const deps = makeDeps({
      fileExists:    vi.fn().mockReturnValue(true),
      detectRuntime: vi.fn().mockReturnValue({ available: false, checkedCommand: "python" })
    });
    const result = validateToolTarget("script", "C:\\scripts\\clean.py", deps);
    expect(result.canAdd).toBe(true); // still allow add
    expect(result.warningMessage).toContain("未检测到 Python");
    expect(result.detectionInfo).toContain("未检测到 Python");
  });

  it("allows .ps1 but warns when PowerShell is missing", () => {
    const deps = makeDeps({
      fileExists:    vi.fn().mockReturnValue(true),
      detectRuntime: vi.fn().mockReturnValue({ available: false, checkedCommand: "powershell" })
    });
    const result = validateToolTarget("script", "C:\\scripts\\setup.ps1", deps);
    expect(result.canAdd).toBe(true);
    expect(result.warningMessage).toContain("未检测到 PowerShell");
  });

  it("accepts .js with Node.js detected", () => {
    const deps = makeDeps({
      fileExists:    vi.fn().mockReturnValue(true),
      detectRuntime: vi.fn().mockReturnValue({ available: true, checkedCommand: "node" })
    });
    const result = validateToolTarget("script", "C:\\scripts\\seed.js", deps);
    expect(result.canAdd).toBe(true);
    expect(result.detectionInfo).toContain("Node.js 脚本");
    expect(result.detectionInfo).toContain("已检测到 Node.js");
  });

  it("rejects missing script file", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(false) });
    const result = validateToolTarget("script", "C:\\Missing.bat", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain("不存在");
  });

  it("rejects unsupported script extension", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(true) });
    const result = validateToolTarget("script", "C:\\scripts\\run.rb", deps);
    expect(result.canAdd).toBe(false);
    expect(result.errorMessage).toContain(".rb");
  });

  it("suggests script name without extension", () => {
    const deps = makeDeps({ fileExists: vi.fn().mockReturnValue(true) });
    const result = validateToolTarget("script", "C:\\scripts\\clean_excel.py", deps);
    expect(result.suggestedName).toBe("clean_excel");
  });
});