import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../renderer/App";
import type { LaunchResult, Workspace, WorkspaceInput } from "../shared/types";

describe("App autoStart persistence", () => {
  let workspaceStore: Workspace;
  const list = vi.fn();
  const update = vi.fn();
  const launch = vi.fn();

  beforeEach(() => {
    workspaceStore = {
      id: 1,
      name: "Demo Workspace",
      description: "",
      projectFolder: "C:\\Demo",
      openProjectFolderOnLaunch: false,
      commands: [],
      urls: [],
      files: [],
      aiContext: "",
      tools: [
        {
          id: "tool_1",
          name: "Dev Server",
          type: "command",
          target: "npm run dev",
          createdAt: "2026-05-22T00:00:00.000Z"
        }
      ],
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z"
    };

    list.mockImplementation(async () => [workspaceStore]);
    update.mockImplementation(async (_id: number, input: WorkspaceInput) => {
      workspaceStore = {
        ...workspaceStore,
        ...input,
        updatedAt: "2026-05-22T01:00:00.000Z"
      };
      return workspaceStore;
    });
    launch.mockImplementation(async (): Promise<LaunchResult> => ({
      success: true,
      errors: []
    }));

    // Preserve getComputedStyle from real window before spreading
    // (spreading loses prototype properties like getComputedStyle in jsdom)
    const realGetComputedStyle = window.getComputedStyle;
    vi.stubGlobal("window", {
      ...window,
      getComputedStyle: realGetComputedStyle,
      location: { ...window.location, hash: "" },
      workspace: {
        onboarding: {
          isFirstRun: vi.fn().mockResolvedValue(false),
          complete: vi.fn().mockResolvedValue(undefined),
        },
        updates: {
          checkForUpdates: vi.fn().mockResolvedValue(null),
          openDownloadPage: vi.fn().mockResolvedValue(undefined),
        },
        list,
        get: vi.fn(async (id: number) => (id === workspaceStore.id ? workspaceStore : null)),
        create: vi.fn(),
        update,
        delete: vi.fn(),
        launch,
        runTool: vi.fn(),
        exportWorkspace: vi.fn(),
        importWorkspace: vi.fn(),
        pickFolder: vi.fn(),
        pickFiles: vi.fn(),
        aiWorkspace: { open: vi.fn() },
      },
    });

    // getComputedStyle is defined on jsdom's prototype (not own property),
    // so { ...window } loses it. Restore a stub for Radix Dialog internals.
    if (!(window as any).getComputedStyle) {
      (window as any).getComputedStyle = () => ({
        getPropertyValue: () => "",
        length: 0,
      }) as any;
    }

  });

  it("persists tool autoStart through save, list reload, launch, and edit reopen", async () => {
    render(<App />);

    // Select workspace in sidebar, then open card More menu > 编辑
    // (old "编辑工作空间" button was removed — now in three-dot dropdown)
    await screen.findByRole("button", { name: (n) => n === "Demo Workspace" });
    fireEvent.click(screen.getByRole("button", { name: (n) => n === "Demo Workspace" }));

    fireEvent.click(screen.getByRole("button", { name: "更多操作" }));
    fireEvent.click(screen.getByText("编辑"));

    await screen.findByRole("button", { name: /下一步/i });
    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));
    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));

    let autoStartCheckbox = screen.getByRole("checkbox");
    expect((autoStartCheckbox as HTMLInputElement).checked).toBe(false);

    expect((autoStartCheckbox as HTMLInputElement).checked).toBe(false);

    fireEvent.click(autoStartCheckbox);
    expect((autoStartCheckbox as HTMLInputElement).checked).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /保存工作空间/i }));
    });

    expect(update).toHaveBeenCalledTimes(1);
    const savedInput = update.mock.calls[0][1] as WorkspaceInput;
    expect(savedInput.tools[0].autoStart).toBe(true);

    // Card click now launches workspace (card has aria-label="工作空间：Demo Workspace")
    // Use exact name match to avoid sidebar button with just "Demo Workspace"
    await screen.findByRole("button", { name: (n) => n.startsWith("工作空间：") });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: (n) => n.startsWith("工作空间：") }));
    });
    expect(launch).toHaveBeenCalledWith(1);

    // Reopen edit wizard via More menu
    fireEvent.click(screen.getByRole("button", { name: "更多操作" }));
    fireEvent.click(screen.getByText("编辑"));

    await screen.findByRole("button", { name: /下一步/i });
    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));
    fireEvent.click(screen.getByRole("button", { name: /下一步/i }));

    autoStartCheckbox = screen.getByRole("checkbox");
    expect((autoStartCheckbox as HTMLInputElement).checked).toBe(true);
  });
});
