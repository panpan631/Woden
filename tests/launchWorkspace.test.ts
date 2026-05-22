import { describe, expect, it, vi } from "vitest";
import { launchWorkspace } from "../main/launchWorkspace";
import type { ToolRunResult, Workspace, WorkspaceTool } from "../shared/types";

const workspace: Workspace = {
  id: 1,
  name: "Client Portal",
  description: "",
  projectFolder: "C:\\Projects\\ClientPortal",
  openProjectFolderOnLaunch: true,
  commands: ["npm run dev", "npm test"],
  urls: ["https://example.com"],
  files: ["C:\\Projects\\ClientPortal\\README.md"],
  aiContext: "",
  tools: [],
  createdAt: "2026-05-17T00:00:00.000Z",
  updatedAt: "2026-05-17T00:00:00.000Z"
};

describe("launchWorkspace", () => {
  it("opens folder (when openProjectFolderOnLaunch=true), urls, files, and runs commands sequentially", async () => {
    const calls: string[] = [];

    const result = await launchWorkspace(workspace, {
      openPath: vi.fn(async (target) => {
        calls.push(`path:${target}`);
        return "";
      }),
      openExternal: vi.fn(async (target) => {
        calls.push(`url:${target}`);
      }),
      spawnCommand: vi.fn(async (command) => {
        calls.push(`cmd:${command}`);
        return { command, exitCode: 0 };
      }),
      runTool: vi.fn(async () => ({ success: true, output: "ok" }))
    });

    expect(result.success).toBe(true);
    expect(result.errors).toEqual([]);
    expect(calls).toEqual([
      "path:C:\\Projects\\ClientPortal",
      "url:https://example.com",
      "path:C:\\Projects\\ClientPortal\\README.md",
      "cmd:npm run dev",
      "cmd:npm test"
    ]);
  });

  it("does NOT open folder when openProjectFolderOnLaunch=false", async () => {
    const calls: string[] = [];
    const wsNoFolder: Workspace = { ...workspace, openProjectFolderOnLaunch: false };

    const result = await launchWorkspace(wsNoFolder, {
      openPath: vi.fn(async (target) => {
        calls.push(`path:${target}`);
        return "";
      }),
      openExternal: vi.fn(async (target) => {
        calls.push(`url:${target}`);
      }),
      spawnCommand: vi.fn(async (command) => {
        calls.push(`cmd:${command}`);
        return { command, exitCode: 0 };
      }),
      runTool: vi.fn(async () => ({ success: true, output: "ok" }))
    });

    expect(result.success).toBe(true);
    // folder should NOT be in calls
    expect(calls).not.toContain("path:C:\\Projects\\ClientPortal");
    expect(calls).toContain("url:https://example.com");
  });

  it("continues launching remaining resources and reports failures", async () => {
    const result = await launchWorkspace(workspace, {
      openPath: vi.fn(async (target) =>
        target.endsWith("README.md") ? "File not found" : ""
      ),
      openExternal: vi.fn(async () => {
        throw new Error("Browser unavailable");
      }),
      spawnCommand: vi.fn(async (command) => ({
        command,
        exitCode: command.includes("test") ? 1 : 0,
        stderr: command.includes("test") ? "tests failed" : ""
      })),
      runTool: vi.fn(async () => ({ success: true, output: "ok" }))
    });

    expect(result.success).toBe(false);
    expect(result.errors).toEqual([
      "打开 URL 失败 https://example.com: Browser unavailable",
      "打开文件失败 C:\\Projects\\ClientPortal\\README.md: File not found",
      "命令执行失败 \"npm test\"，退出码 1: tests failed"
    ]);
  });

  it("launches autoStart tools after commands", async () => {
    const toolCalls: string[] = [];
    const wsWithTools: Workspace = {
      ...workspace,
      tools: [
        {
          id: "t1",
          name: "百度网盘",
          type: "app",
          target: "C:\\Program Files\\BaiduNetdisk\\BaiduNetdisk.exe",
          autoStart: true,
          createdAt: ""
        },
        {
          id: "t2",
          name: "VSCode",
          type: "app",
          target: "C:\\Program Files\\VSCode\\Code.exe",
          autoStart: true,
          createdAt: ""
        }
      ]
    };

    const result = await launchWorkspace(wsWithTools, {
      openPath: vi.fn(async () => ""),
      openExternal: vi.fn(async () => {}),
      spawnCommand: vi.fn(async (command) => ({ command, exitCode: 0 })),
      runTool: vi.fn(async (tool: WorkspaceTool) => {
        toolCalls.push(tool.name);
        return { success: true, output: `已打开：${tool.target}` };
      })
    });

    expect(result.success).toBe(true);
    expect(result.errors).toEqual([]);
    expect(toolCalls).toEqual(["百度网盘", "VSCode"]);
  });

  it("collects autoStart tool errors without halting launch", async () => {
    const wsWithFailingTool: Workspace = {
      ...workspace,
      tools: [
        {
          id: "t3",
          name: "坏工具",
          type: "app",
          target: "C:\\DoesNotExist.exe",
          autoStart: true,
          createdAt: ""
        },
        {
          id: "t4",
          name: "好工具",
          type: "url",
          target: "https://example.com/tool",
          autoStart: true,
          createdAt: ""
        }
      ]
    };

    const result = await launchWorkspace(wsWithFailingTool, {
      openPath: vi.fn(async () => ""),
      openExternal: vi.fn(async () => {}),
      spawnCommand: vi.fn(async (command) => ({ command, exitCode: 0 })),
      runTool: vi.fn(async (tool: WorkspaceTool) => {
        if (tool.id === "t3") {
          return { success: false, output: "文件不存在" };
        }
        return { success: true, output: "已打开" };
      })
    });

    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("坏工具");
    expect(result.errors[0]).toContain("文件不存在");
  });

  it("launches autoStart tools in sorted order (by order field)", async () => {
    const toolCalls: string[] = [];
    const wsOrdered: Workspace = {
      ...workspace,
      tools: [
        { id: "t3", name: "Third",   type: "app", target: "3.exe", autoStart: true, order: 3, createdAt: "" },
        { id: "t1", name: "First",    type: "app", target: "1.exe", autoStart: true, order: 1, createdAt: "" },
        { id: "t2", name: "Second",   type: "app", target: "2.exe", autoStart: true, order: 2, createdAt: "" },
        { id: "nx", name: "Skipped",  type: "app", target: "x.exe", autoStart: false, order: 0, createdAt: "" },
      ]
    };

    const result = await launchWorkspace(wsOrdered, {
      openPath: vi.fn(async () => ""),
      openExternal: vi.fn(async () => {}),
      spawnCommand: vi.fn(async (command) => ({ command, exitCode: 0 })),
      runTool: vi.fn(async (tool: WorkspaceTool) => {
        toolCalls.push(tool.name);
        return { success: true, output: "" };
      })
    });

    expect(result.success).toBe(true);
    expect(toolCalls).toEqual(["First", "Second", "Third"]);
  });
});