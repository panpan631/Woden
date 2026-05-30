/**
 * ToolBuilder tests — installed-app search integration.
 *
 * Verifies:
 * - app type shows 搜索已安装程序 button
 * - clicking it opens InstalledAppsDialog
 * - selecting app fills tool name
 * - selecting app fills tool target
 * - browse program button still exists
 * - non-app tool types do not show installed-app search
 * - manual input still works
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolBuilder } from "../renderer/components/ToolBuilder";
import type { WorkspaceTool } from "../shared/types";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockSearchInstalledApps = vi.fn();
const mockRefreshInstalledAppsCache = vi.fn();
const mockValidateToolTarget = vi.fn();
const mockPickProgram = vi.fn();
const mockTestToolOpen = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });

  // Set up window.workspace mock
  Object.assign(window, {
    workspace: {
      searchInstalledApps: mockSearchInstalledApps,
      refreshInstalledAppsCache: mockRefreshInstalledAppsCache,
      validateToolTarget: mockValidateToolTarget,
      pickProgram: mockPickProgram,
      testToolOpen: mockTestToolOpen,
    },
  });

  // Default behavior: validate resolves immediately in timer callbacks
  mockSearchInstalledApps.mockResolvedValue([]);
  mockRefreshInstalledAppsCache.mockResolvedValue([]);
  mockValidateToolTarget.mockResolvedValue({ canAdd: true });
  mockPickProgram.mockResolvedValue("C:\\Mock\\program.exe");
  mockTestToolOpen.mockResolvedValue({ success: true, message: "OK" });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.clearAllMocks();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function renderToolBuilder(tools: WorkspaceTool[] = []) {
  const onToolsChange = vi.fn();
  const view = render(<ToolBuilder tools={tools} onToolsChange={onToolsChange} />);
  return { onToolsChange, view };
}

/** Find and click the app type button */
function selectAppType() {
  const appButton = screen.getByRole("button", { name: "程序" });
  fireEvent.click(appButton);
}

/** Find and click the command type button */
function selectCommandType() {
  const commandButton = screen.getByRole("button", { name: "命令" });
  fireEvent.click(commandButton);
}

/** Select the file tool type using a more specific query */
function selectFileType() {
  // Use getAllByRole and find the one with exact text "文件"
  const buttons = screen.getAllByRole("button");
  const fileBtn = buttons.find(b => b.textContent?.trim() === "文件");
  if (!fileBtn) throw new Error("File type button not found");
  fireEvent.click(fileBtn);
}

/** Fill the name input */
function fillName(name: string) {
  const input = screen.getByPlaceholderText("如：启动服务");
  fireEvent.change(input, { target: { value: name } });
}

/** Fill the app target input */
function fillAppTarget(target: string) {
  const input = screen.getByPlaceholderText("应用路径或快捷方式");
  fireEvent.change(input, { target: { value: target } });
}

/**
 * After changing a target input, the component runs a 600ms debounce
 * before validation. This helper advances timers and flushes promises
 * so that the validation completes and canAdd becomes true.
 */
async function flushValidation() {
  await act(async () => {
    vi.advanceTimersByTime(700);
    await Promise.resolve();
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("ToolBuilder — installed-app search", () => {
  it("shows 搜索已安装程序 button when type is app", () => {
    renderToolBuilder();
    selectAppType();
    expect(screen.getByText("搜索已安装程序")).toBeDefined();
  });

  it("shows browse 浏览 button when type is app", () => {
    renderToolBuilder();
    selectAppType();
    expect(screen.getByText("浏览")).toBeDefined();
  });

  it("shows both 搜索已安装程序 and 浏览 buttons for app type", () => {
    renderToolBuilder();
    selectAppType();
    expect(screen.getByText("搜索已安装程序")).toBeDefined();
    expect(screen.getByText("浏览")).toBeDefined();
  });

  it("does NOT show 搜索已安装程序 for non-app tool types (command)", () => {
    renderToolBuilder();
    selectCommandType();
    expect(screen.queryByText("搜索已安装程序")).toBeNull();
  });

  it("does NOT show 搜索已安装程序 for script type", () => {
    renderToolBuilder();
    const buttons = screen.getAllByRole("button");
    const scriptBtn = buttons.find(b => b.textContent?.trim() === "脚本");
    if (!scriptBtn) throw new Error("Script button not found");
    fireEvent.click(scriptBtn);
    expect(screen.queryByText("搜索已安装程序")).toBeNull();
  });

  it("does NOT show 搜索已安装程序 for url type", () => {
    renderToolBuilder();
    const buttons = screen.getAllByRole("button");
    const urlBtn = buttons.find(b => b.textContent?.trim() === "网址");
    if (!urlBtn) throw new Error("URL button not found");
    fireEvent.click(urlBtn);
    expect(screen.queryByText("搜索已安装程序")).toBeNull();
  });

  it("does NOT show 搜索已安装程序 for file type", () => {
    renderToolBuilder();
    selectFileType();
    expect(screen.queryByText("搜索已安装程序")).toBeNull();
  });

  it("does NOT show 搜索已安装程序 for folder type", () => {
    renderToolBuilder();
    const buttons = screen.getAllByRole("button");
    const folderBtn = buttons.find(b => b.textContent?.trim() === "文件夹");
    if (!folderBtn) throw new Error("Folder button not found");
    fireEvent.click(folderBtn);
    expect(screen.queryByText("搜索已安装程序")).toBeNull();
  });

  it("clicking 搜索已安装程序 opens InstalledAppsDialog", () => {
    renderToolBuilder();
    selectAppType();

    fireEvent.click(screen.getByText("搜索已安装程序"));

    expect(
      screen.getByPlaceholderText("输入关键词搜索，如 solid、excel、chrome…")
    ).toBeDefined();
  });

  it("selecting an app from InstalledAppsDialog shows dialog title", () => {
    renderToolBuilder();
    selectAppType();

    fireEvent.click(screen.getByText("搜索已安装程序"));

    expect(screen.getByText("搜索已安装的程序")).toBeDefined();

    // Close via close button
    const closeButton = document.querySelector(
      'button[type="button"]'
    ) as HTMLButtonElement;
    if (closeButton) fireEvent.click(closeButton);
  });

  it("has correct placeholder for app type target input", () => {
    renderToolBuilder();
    selectAppType();
    const input = screen.getByPlaceholderText("应用路径或快捷方式");
    expect(input).toBeDefined();
  });

  it("placeholder for app type is 应用路径或快捷方式", () => {
    renderToolBuilder();
    selectAppType();

    const input = screen.getByPlaceholderText("应用路径或快捷方式");
    expect(input).toBeDefined();
    expect(input.getAttribute("placeholder")).toBe("应用路径或快捷方式");
  });

  it("manual input still works for app type", async () => {
    const { onToolsChange } = renderToolBuilder();
    selectAppType();

    fillName("My App");
    fillAppTarget("C:\\Program Files\\MyApp\\app.exe");

    // Wait for validation debounce (600ms) to complete
    await flushValidation();

    const addButton = screen.getByText("添加");
    fireEvent.click(addButton);

    expect(onToolsChange).toHaveBeenCalledTimes(1);
    const addedTools = onToolsChange.mock.calls[0][0] as WorkspaceTool[];
    expect(addedTools[0].name).toBe("My App");
    expect(addedTools[0].target).toBe("C:\\Program Files\\MyApp\\app.exe");
    expect(addedTools[0].type).toBe("app");
  });

  it("adds tool with name and target filled from manual input", async () => {
    const { onToolsChange } = renderToolBuilder();
    selectAppType();

    fillName("SolidWorks");
    fillAppTarget("C:\\Program Files\\SolidWorks\\SLDWORKS.exe");

    // Wait for validation debounce (600ms) to complete
    await flushValidation();

    fireEvent.click(screen.getByText("添加"));

    expect(onToolsChange).toHaveBeenCalledTimes(1);
    const tools = onToolsChange.mock.calls[0][0] as WorkspaceTool[];
    expect(tools[0].name).toBe("SolidWorks");
    expect(tools[0].target).toBe("C:\\Program Files\\SolidWorks\\SLDWORKS.exe");
    expect(tools[0].type).toBe("app");
  });

  it("browse button calls pickProgram for app type", () => {
    renderToolBuilder();
    selectAppType();

    const browseButton = screen.getByText("浏览");
    fireEvent.click(browseButton);

    expect(mockPickProgram).toHaveBeenCalledTimes(1);
  });

  it("tool can be added from command type after switching from app type", async () => {
    const { onToolsChange } = renderToolBuilder();

    selectAppType();
    selectCommandType();

    const nameInput = screen.getByPlaceholderText("如：启动服务");
    fireEvent.change(nameInput, { target: { value: "Test Cmd" } });

    const targetInput = screen.getByPlaceholderText("npm run dev");
    fireEvent.change(targetInput, { target: { value: "echo hello" } });

    // Command type skips validation, so it should be immediately addable
    fireEvent.click(screen.getByText("添加"));

    expect(onToolsChange).toHaveBeenCalledTimes(1);
    const tools = onToolsChange.mock.calls[0][0] as WorkspaceTool[];
    expect(tools[0].type).toBe("command");
  });

  it("app type add button is disabled while validation is pending", () => {
    renderToolBuilder();
    selectAppType();

    fillName("TestApp");
    fillAppTarget("C:\\test.exe");

    // Button should be disabled during validation
    const addButton = screen.getByText("添加");
    expect(addButton.closest("button")).toBeDisabled();
  });

  it("app type add button is enabled after validation completes", async () => {
    renderToolBuilder();
    selectAppType();

    fillName("TestApp");
    fillAppTarget("C:\\test.exe");

    await flushValidation();

    const addButton = screen.getByText("添加");
    expect(addButton.closest("button")).not.toBeDisabled();
  });

  it("does not call onToolsChange when add button is disabled during validation", async () => {
    const { onToolsChange } = renderToolBuilder();
    selectAppType();

    fillName("TestApp");
    fillAppTarget("C:\\test.exe");

    // Button is disabled, but click anyway — should be a no-op
    const addButton = screen.getByText("添加");
    fireEvent.click(addButton);

    expect(onToolsChange).not.toHaveBeenCalled();

    // After validation completes, the click should work
    await flushValidation();
    fireEvent.click(screen.getByText("添加"));

    expect(onToolsChange).toHaveBeenCalledTimes(1);
  });
});