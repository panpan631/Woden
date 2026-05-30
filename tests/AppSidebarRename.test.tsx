import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppSidebar } from "../renderer/components/app/AppSidebar";
import type { Workspace } from "../shared/types";

function makeWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: 1,
    name: "Old Name",
    description: "",
    projectFolder: "C:\\Demo",
    openProjectFolderOnLaunch: false,
    commands: [],
    urls: [],
    files: [],
    aiContext: "",
    tools: [],
    createdAt: "2026-05-22T00:00:00.000Z",
    updatedAt: "2026-05-22T00:00:00.000Z",
    ...overrides,
  };
}

function openRenameInput(workspace: Workspace, onRename: ReturnType<typeof vi.fn>) {
  const onRenameWorkspace = onRename as (id: number, newName: string) => Promise<void>;

  render(
    <AppSidebar
      loading={false}
      filteredWorkspaces={[workspace]}
      editingId={null}
      selectedWorkspaceId={workspace.id}
      mode="list"
      isWorkspaceView={true}
      launchingId={null}
      onStartCreate={() => {}}
      onLaunchWorkspace={() => {}}
      onEditWorkspace={() => {}}
      onRenameWorkspace={onRenameWorkspace}
      onTogglePinned={() => {}}
      onDeleteWorkspace={() => {}}
      onSelectWorkspace={() => {}}
      onGoHome={() => {}}
      onOpenVault={() => {}}
      onOpenAiWorkspace={() => {}}
      onOpenSettings={() => {}}
    />
  );

  const nameSpan = screen.getAllByText(workspace.name)[0];
  const workspaceRow = nameSpan.closest("button")!;
  const rowContainer = workspaceRow.parentElement as Element;

  fireEvent.mouseEnter(rowContainer);

  const rowButtons = rowContainer.querySelectorAll("button");
  const moreButton = rowButtons[1] as HTMLButtonElement;
  fireEvent.click(moreButton);

  fireEvent.click(screen.getByLabelText("rename-workspace"));

  const input = screen.getByDisplayValue(workspace.name);
  return { input, onRenameWorkspace };
}

function getWorkspaceRowButton(name: string) {
  const buttons = screen.getAllByRole("button", { name: new RegExp(name) });
  return buttons[0];
}

describe("AppSidebar rename", () => {
  afterEach(() => {
    cleanup();
  });

  it("saves on Enter with trimmed value", async () => {
    const onRenameWorkspace = vi.fn();
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "  New Name  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(onRenameWorkspace).toHaveBeenCalledTimes(1);
      expect(onRenameWorkspace).toHaveBeenCalledWith(1, "New Name");
    });
  });

  it("saves on blur (click outside)", async () => {
    const onRenameWorkspace = vi.fn().mockResolvedValue(undefined);
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "BlurSaved" } });
    await act(() => {
      fireEvent.blur(input);
    });

    await waitFor(() => {
      expect(onRenameWorkspace).toHaveBeenCalledTimes(1);
      expect(onRenameWorkspace).toHaveBeenCalledWith(1, "BlurSaved");
    });
  });

  it("cancels on Escape and restores old value", () => {
    const onRenameWorkspace = vi.fn();
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "EscapedName" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
    expect(onRenameWorkspace).not.toHaveBeenCalled();
  });

  it("rejects empty name (Enter)", () => {
    const onRenameWorkspace = vi.fn();
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("rejects empty name (blur)", () => {
    const onRenameWorkspace = vi.fn();
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.blur(input);

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("does nothing when name is unchanged", () => {
    const onRenameWorkspace = vi.fn();
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "Old Name" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("does nothing when trimmed name equals original", () => {
    const onRenameWorkspace = vi.fn();
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "  Old Name  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("enforces max length of 32 characters", () => {
    const onRenameWorkspace = vi.fn();
    const workspace = makeWorkspace();
    const { input } = openRenameInput(workspace, onRenameWorkspace);

    expect((input as HTMLInputElement).maxLength).toBe(32);

    const exactName = "A".repeat(32);
    fireEvent.change(input, { target: { value: exactName } });
    expect((input as HTMLInputElement).value).toBe(exactName);
  });
});
