import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../renderer/App";
import type { Workspace, WorkspaceInput } from "../shared/types";

vi.mock("../renderer/components/app/AppSidebar", () => ({
  AppSidebar: ({
    filteredWorkspaces,
    onTogglePinned,
  }: {
    filteredWorkspaces: Workspace[];
    onTogglePinned: (workspace: Workspace) => void;
  }) => (
    <div>
      <div data-testid="sidebar-order">
        {filteredWorkspaces.map((workspace) => workspace.name).join(" > ")}
      </div>
      {filteredWorkspaces.map((workspace) => (
        <button
          key={workspace.id}
          type="button"
          onClick={() => onTogglePinned(workspace)}
        >
          Toggle {workspace.name}
        </button>
      ))}
    </div>
  ),
}));

vi.mock("../renderer/components/app/WorkspaceListView", () => ({
  WorkspaceListView: ({
    filteredWorkspaces,
  }: {
    filteredWorkspaces: Workspace[];
  }) => (
    <div data-testid="grid-order">
      {filteredWorkspaces.map((workspace) => workspace.name).join(" > ")}
    </div>
  ),
}));

describe("App workspace pinning", () => {
  let workspaceStore: Workspace[];
  const list = vi.fn();
  const update = vi.fn();

  beforeEach(() => {
    list.mockReset();
    update.mockReset();
    workspaceStore = [
      {
        id: 1,
        name: "Alpha",
        pinned: false,
        description: "",
        projectFolder: "C:\\Alpha",
        openProjectFolderOnLaunch: false,
        commands: [],
        urls: [],
        files: [],
        aiContext: "",
        tools: [],
        createdAt: "2026-05-23T00:00:00.000Z",
        updatedAt: "2026-05-23T00:00:00.000Z",
      },
      {
        id: 2,
        name: "Beta",
        pinned: true,
        description: "",
        projectFolder: "C:\\Beta",
        openProjectFolderOnLaunch: false,
        commands: [],
        urls: [],
        files: [],
        aiContext: "",
        tools: [],
        createdAt: "2026-05-23T00:00:00.000Z",
        updatedAt: "2026-05-23T00:00:00.000Z",
      },
      {
        id: 3,
        name: "Gamma",
        pinned: false,
        description: "",
        projectFolder: "C:\\Gamma",
        openProjectFolderOnLaunch: false,
        commands: [],
        urls: [],
        files: [],
        aiContext: "",
        tools: [],
        createdAt: "2026-05-23T00:00:00.000Z",
        updatedAt: "2026-05-23T00:00:00.000Z",
      },
    ];

    list.mockImplementation(async () => workspaceStore);
    update.mockImplementation(async (id: number, input: Partial<WorkspaceInput>) => {
      workspaceStore = workspaceStore.map((workspace) =>
        workspace.id === id
          ? {
              ...workspace,
              ...input,
              updatedAt: "2026-05-23T01:00:00.000Z",
            }
          : workspace
      );
      return workspaceStore.find((workspace) => workspace.id === id)!;
    });

    vi.stubGlobal("window", {
      ...window,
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
        get: vi.fn(async (id: number) => workspaceStore.find((workspace) => workspace.id === id) ?? null),
        create: vi.fn(),
        update,
        delete: vi.fn(),
        launch: vi.fn(),
        runTool: vi.fn(),
        exportWorkspace: vi.fn(),
        importWorkspace: vi.fn(),
        aiWorkspace: { open: vi.fn() },
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("sorts pinned workspaces first in the sidebar without reordering the main grid", async () => {
    render(<App />);

    expect((await screen.findByTestId("sidebar-order")).textContent).toBe("Beta > Alpha > Gamma");
    expect(screen.getByTestId("grid-order").textContent).toBe("Alpha > Beta > Gamma");
  });

  it("toggles pinned state with the full workspace payload and refreshes sidebar order", async () => {
    const originalAlpha = { ...workspaceStore[0] };
    render(<App />);
    await screen.findByTestId("sidebar-order");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Toggle Alpha" }));
    });

    expect(update).toHaveBeenCalledWith(1, {
      ...originalAlpha,
      pinned: true,
    });
    expect((await screen.findByTestId("sidebar-order")).textContent).toBe("Alpha > Beta > Gamma");
  });
});
