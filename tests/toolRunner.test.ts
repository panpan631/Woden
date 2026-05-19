import { describe, expect, it, vi } from "vitest";
import { runTool } from "../main/services/toolRunner";
import type { ToolRunnerDeps, } from "../main/services/toolRunner";
import type { WorkspaceTool } from "../shared/types";

// ── Mock deps ─────────────────────────────────────────────────────────────────

function makeDeps(overrides: Partial<ToolRunnerDeps> = {}): ToolRunnerDeps {
  return {
    openPath:     vi.fn().mockResolvedValue(""),
    openExternal: vi.fn().mockResolvedValue(undefined),
    execCommand:  vi.fn().mockResolvedValue({ success: true, output: "ok" }),
    ...overrides
  };
}

function makeTool(overrides: Partial<WorkspaceTool> = {}): WorkspaceTool {
  return {
    id: "t1",
    name: "Test Tool",
    type: "command",
    target: "echo hello",
    createdAt: "2024-01-01T00:00:00.000Z",
    ...overrides
  };
}

// ── url ───────────────────────────────────────────────────────────────────────

describe("runTool — url", () => {
  it("calls openExternal and returns success", async () => {
    const deps = makeDeps();
    const result = await runTool(
      makeTool({ type: "url", target: "https://github.com" }),
      undefined,
      deps
    );
    expect(deps.openExternal).toHaveBeenCalledWith("https://github.com");
    expect(result.success).toBe(true);
    expect(result.output).toContain("github.com");
  });
});

// ── command ───────────────────────────────────────────────────────────────────

describe("runTool — command", () => {
  it("calls execCommand with target and cwd", async () => {
    const deps = makeDeps();
    const result = await runTool(
      makeTool({ type: "command", target: "npm run dev" }),
      "C:\\Projects\\App",
      deps
    );
    expect(deps.execCommand).toHaveBeenCalledWith("npm run dev", "C:\\Projects\\App");
    expect(result.success).toBe(true);
  });

  it("calls execCommand without cwd when undefined", async () => {
    const deps = makeDeps();
    await runTool(makeTool({ type: "command", target: "ls" }), undefined, deps);
    expect(deps.execCommand).toHaveBeenCalledWith("ls", undefined);
  });

  it("surfaces execCommand failure", async () => {
    const deps = makeDeps({
      execCommand: vi.fn().mockResolvedValue({ success: false, output: "command not found" })
    });
    const result = await runTool(
      makeTool({ type: "command", target: "bad-cmd" }),
      undefined,
      deps
    );
    expect(result.success).toBe(false);
    expect(result.output).toBe("command not found");
  });
});

// ── script ────────────────────────────────────────────────────────────────────

describe("runTool — script", () => {
  it("wraps .bat script with cmd.exe /C", async () => {
    const deps = makeDeps();
    await runTool(
      makeTool({ type: "script", target: "C:\\scripts\\build.bat" }),
      "C:\\Projects",
      deps
    );
    expect(deps.execCommand).toHaveBeenCalledWith(
      `cmd.exe /C "C:\\scripts\\build.bat"`,
      "C:\\Projects"
    );
  });

  it("wraps .py script with python", async () => {
    const deps = makeDeps();
    await runTool(
      makeTool({ type: "script", target: "C:\\scripts\\clean.py" }),
      "C:\\Projects",
      deps
    );
    expect(deps.execCommand).toHaveBeenCalledWith(
      `python "C:\\scripts\\clean.py"`,
      "C:\\Projects"
    );
  });

  it("wraps .ps1 script with powershell -File", async () => {
    const deps = makeDeps();
    await runTool(
      makeTool({ type: "script", target: "C:\\scripts\\setup.ps1" }),
      undefined,
      deps
    );
    expect(deps.execCommand).toHaveBeenCalledWith(
      `powershell.exe -ExecutionPolicy Bypass -File "C:\\scripts\\setup.ps1"`,
      undefined
    );
  });
});

// ── app / file / folder ───────────────────────────────────────────────────────

describe("runTool — app", () => {
  it("calls openPath and returns success", async () => {
    const deps = makeDeps({ openPath: vi.fn().mockResolvedValue("") });
    const result = await runTool(
      makeTool({ type: "app", target: "C:\\App\\App.exe" }),
      undefined,
      deps
    );
    expect(deps.openPath).toHaveBeenCalledWith("C:\\App\\App.exe");
    expect(result.success).toBe(true);
  });

  it("returns failure when openPath returns error message", async () => {
    const deps = makeDeps({
      openPath: vi.fn().mockResolvedValue("Failed to open application")
    });
    const result = await runTool(
      makeTool({ type: "app", target: "C:\\Missing.exe" }),
      undefined,
      deps
    );
    expect(result.success).toBe(false);
    expect(result.output).toBe("Failed to open application");
  });
});

describe("runTool — file", () => {
  it("calls openPath", async () => {
    const deps = makeDeps();
    await runTool(
      makeTool({ type: "file", target: "C:\\notes.txt" }),
      undefined,
      deps
    );
    expect(deps.openPath).toHaveBeenCalledWith("C:\\notes.txt");
  });
});

describe("runTool — folder", () => {
  it("calls openPath", async () => {
    const deps = makeDeps();
    await runTool(
      makeTool({ type: "folder", target: "C:\\Projects" }),
      undefined,
      deps
    );
    expect(deps.openPath).toHaveBeenCalledWith("C:\\Projects");
  });
});

// ── error handling ────────────────────────────────────────────────────────────

describe("runTool — unexpected throw", () => {
  it("catches thrown errors and returns failure", async () => {
    const deps = makeDeps({
      openExternal: vi.fn().mockRejectedValue(new Error("network error"))
    });
    const result = await runTool(
      makeTool({ type: "url", target: "https://example.com" }),
      undefined,
      deps
    );
    expect(result.success).toBe(false);
    expect(result.output).toBe("network error");
  });
});
