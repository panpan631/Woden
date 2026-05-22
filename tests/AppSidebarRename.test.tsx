import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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

function openRenameInput(ws: Workspace, onRename: ReturnType<typeof vi.fn>) {
  const onRenameWorkspace = onRename as (id: number, newName: string) => void;
  render(
    <AppSidebar
      loading={false}
      filteredWorkspaces={[ws]}
      editingId={null}
      selectedWorkspaceId={ws.id}
      mode="list"
      isWorkspaceView={true}
      launchingId={null}
      onStartCreate={() => {}}
      onLaunchWorkspace={() => {}}
      onEditWorkspace={() => {}}
      onRenameWorkspace={onRenameWorkspace}
      onDeleteWorkspace={() => {}}
      onSelectWorkspace={() => {}}
      onGoHome={() => {}}
      onOpenVault={() => {}}
      onOpenSkills={() => {}}
      onOpenAiWorkspace={() => {}}
      onOpenSettings={() => {}}
    />
  );

  // Multiple text nodes may exist (button accessible name + span).
  // Pick the first; we only need its parent button.
  const nameSpan = screen.getAllByText(ws.name)[0];
  const workspaceRow = nameSpan.closest("button")!;
  fireEvent.mouseEnter(workspaceRow.parentElement as Element);

  // Open the "more" menu and click rename
  const moreButton = workspaceRow.querySelector('[aria-label="工作空间更多操作"]')!;
  fireEvent.click(moreButton);
  fireEvent.click(screen.getByText("重命名"));

  const input = screen.getByDisplayValue(ws.name);
  return { input, onRenameWorkspace };
}

/** Get the workspace row button after exiting inline rename (no input present). */
function getWorkspaceRowButton(name: string) {
  const buttons = screen.getAllByRole("button", { name: new RegExp(name) });
  return buttons[0];
}

describe("AppSidebar rename", () => {
  it("saves on Enter with trimmed value", async () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "  New Name  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(onRenameWorkspace).toHaveBeenCalledTimes(1);
      expect(onRenameWorkspace).toHaveBeenCalledWith(1, "New Name");
    });
  });

  it("saves on blur (click outside)", async () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "BlurSaved" } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(onRenameWorkspace).toHaveBeenCalledTimes(1);
      expect(onRenameWorkspace).toHaveBeenCalledWith(1, "BlurSaved");
    });
  });

  it("cancels on Escape and restores old value", () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "EscapedName" } });
    fireEvent.keyDown(input, { key: "Escape" });

    // Input should be gone (editing mode exited), original name displayed
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
    expect(onRenameWorkspace).not.toHaveBeenCalled();
  });

  it("rejects empty name (Enter)", () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    // Should exit editing mode and show original name
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("rejects empty name (blur)", () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.blur(input);

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("does nothing when name is unchanged", () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "Old Name" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("does nothing when trimmed name equals original", () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    fireEvent.change(input, { target: { value: "  Old Name  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRenameWorkspace).not.toHaveBeenCalled();
    expect(getWorkspaceRowButton("Old Name")).toBeDefined();
  });

  it("enforces max length of 32 characters", () => {
    const onRenameWorkspace = vi.fn();
    const ws = makeWorkspace();
    const { input } = openRenameInput(ws, onRenameWorkspace);

    // Input should have maxLength=32 attribute
    expect((input as HTMLInputElement).maxLength).toBe(32);

    // Typing a 32-character name should work
    const exactName = "A".repeat(32);
    fireEvent.change(input, { target: { value: exactName } });
    expect((input as HTMLInputElement).value).toBe(exactName);

    // The browser enforces maxLength on user input; jsdom fireEvent bypasses it.
    // The maxLength attr is our contract – the browser handles the rest.
  });
});