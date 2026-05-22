import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../renderer/App";
import type { Workspace, WorkspaceInput } from "../shared/types";

vi.mock("../renderer/components/app/AppSidebar", () => ({
  AppSidebar: ({ onRenameWorkspace }: { onRenameWorkspace: (id: number, name: string) => void }) => (
    <button type="button" onClick={() => onRenameWorkspace(1, "  Renamed Workspace  ")}>
      Trigger Rename
    </button>
  ),
}));

vi.mock("../renderer/components/app/WorkspaceListView", () => ({
  WorkspaceListView: () => <div>List View</div>,
}));

describe("App rename persistence", () => {
  let workspaceStore: Workspace;
  let initialWorkspace: Workspace;
  const list = vi.fn();
  const update = vi.fn();

  beforeEach(() => {
    workspaceStore = {
      id: 1,
      name: "Old Workspace",
      description: "desc",
      projectFolder: "C:\\Demo",
      openProjectFolderOnLaunch: false,
      commands: ["npm run dev"],
      urls: ["https://example.com"],
      files: ["C:\\Demo\\README.md"],
      aiContext: "ctx",
      tools: [],
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z",
    };
    initialWorkspace = { ...workspaceStore };

    list.mockImplementation(async () => [workspaceStore]);
    update.mockImplementation(async (_id: number, input: Partial<WorkspaceInput>) => {
      workspaceStore = { ...workspaceStore, ...input, updatedAt: "2026-05-22T01:00:00.000Z" };
      return workspaceStore;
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
        get: vi.fn(async (id: number) => (id === workspaceStore.id ? workspaceStore : null)),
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

  it("renames using the full workspace payload with only name changed", async () => {
    render(<App />);
    await screen.findByRole("button", { name: "Trigger Rename" });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Trigger Rename" }));
    });

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(1, {
      ...initialWorkspace,
      name: "Renamed Workspace",
    });
  });
});
