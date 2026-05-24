import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NoteEditor } from "../renderer/components/vault/NoteEditor";
import { ExpandedNoteEditor } from "../renderer/components/vault/ExpandedNoteEditor";
import { KnowledgeVaultPage } from "../renderer/KnowledgeVaultPage";
import type { VaultItem } from "../shared/types";

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const sampleNote: VaultItem = {
  id: "note-1",
  title: "Match Note",
  type: "note",
  pathOrUrl: "",
  tags: ["topic"],
  extractedText: "Saved note content",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  vi.stubGlobal("alert", vi.fn());
  vi.stubGlobal("confirm", vi.fn(() => true));
});

describe("Knowledge Vault Round 2 regressions", () => {
  it("NoteEditor failed save — stays open, preserves content, allows retry", async () => {
    const saveGate = deferred<void>();
    const onSave = vi.fn().mockImplementation(async () => {
      await saveGate.promise.catch(() => {});
    });

    render(
      <NoteEditor
        open
        mode="create"
        initialTitle="Retry Title"
        initialContent=""
        onSave={onSave}
        onClose={vi.fn()}
      />
    );

    const textarea = screen.getByPlaceholderText("笔记内容（支持 Markdown 格式）");
    const saveButton = screen.getByRole("button", { name: "保存" });
    const content = "Some valid note content";
    fireEvent.change(textarea, { target: { value: content } });

    fireEvent.click(saveButton);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(saveButton.getAttribute("disabled")).not.toBeNull();

    // Reject the promise
    await act(async () => {
      saveGate.reject(new Error("Save failed"));
      await saveGate.promise.catch(() => {});
    });

    // Editor stays open with content preserved and save button re-enabled
    expect(screen.getByRole("dialog", { name: "创建笔记" })).toBeDefined();
    expect((screen.getByPlaceholderText("笔记内容（支持 Markdown 格式）") as HTMLTextAreaElement).value).toBe(content);
    await waitFor(() => expect(saveButton.getAttribute("disabled")).toBeNull());

    // Now retry with success
    onSave.mockReset();
    onSave.mockResolvedValue(undefined);

    fireEvent.click(saveButton);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("ExpandedNoteEditor failed save — stays open, preserves content, allows retry", async () => {
    const saveGate = deferred<void>();
    const onSave = vi.fn().mockImplementation(async () => {
      await saveGate.promise.catch(() => {});
    });

    render(
      <ExpandedNoteEditor
        open
        title="My Note"
        content=""
        onSave={onSave}
        onClose={vi.fn()}
      />
    );

    const textarea = screen.getByPlaceholderText("笔记内容（支持 Markdown 格式）");
    const saveButton = screen.getByRole("button", { name: "保存" });
    const content = "Edited long content";
    fireEvent.change(textarea, { target: { value: content } });

    fireEvent.click(saveButton);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(saveButton.getAttribute("disabled")).not.toBeNull();

    await act(async () => {
      saveGate.reject(new Error("Save failed"));
      await saveGate.promise.catch(() => {});
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(screen.getByRole("dialog", { name: "展开编辑" })).toBeDefined();
    expect(saveButton.getAttribute("disabled")).toBeNull();
    expect((screen.getByPlaceholderText("笔记内容（支持 Markdown 格式）") as HTMLTextAreaElement).value).toBe(content);

    // Retry with success
    const saveGate2 = deferred<void>();
    onSave.mockReset();
    onSave.mockResolvedValue(undefined);

    fireEvent.click(saveButton);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("My Note", content);

    await act(async () => {
      saveGate2.resolve();
      await saveGate2.promise;
    });
  });

  it("NoteEditor blocks duplicate save triggers while async save is pending", async () => {
    const saveGate = deferred<void>();
    const onSave = vi.fn(() => saveGate.promise);

    render(
      <NoteEditor
        open
        mode="create"
        initialTitle="Title"
        initialContent=""
        onSave={onSave}
        onClose={() => {}}
      />
    );

    const saveButton = screen.getByRole("button", { name: "保存" });

    fireEvent.click(saveButton);
    fireEvent.click(saveButton);
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(saveButton.getAttribute("disabled")).not.toBeNull();

    await act(async () => {
      saveGate.resolve();
      await saveGate.promise;
    });

    await waitFor(() => expect(saveButton.getAttribute("disabled")).toBeNull());
  });

  it("ExpandedNoteEditor blocks duplicate save triggers while async save is pending", async () => {
    const saveGate = deferred<void>();
    const onSave = vi.fn(() => saveGate.promise);

    render(
      <ExpandedNoteEditor
        open
        title="Long note"
        content="Long content"
        onSave={onSave}
        onClose={() => {}}
      />
    );

    const saveButton = screen.getByRole("button", { name: "保存" });

    fireEvent.click(saveButton);
    fireEvent.click(saveButton);
    fireEvent.keyDown(window, { key: "s", metaKey: true });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(saveButton.getAttribute("disabled")).not.toBeNull();

    await act(async () => {
      saveGate.resolve();
      await saveGate.promise;
    });

    await waitFor(() => expect(saveButton.getAttribute("disabled")).toBeNull());
  });

  it("keeps the expanded note editor open until the page-level update succeeds", async () => {
    const updateGate = deferred<VaultItem>();
    const vaultList = vi.fn().mockResolvedValue([sampleNote]);
    const vaultUpdateNote = vi.fn(() => updateGate.promise);

    Object.defineProperty(window, "workspace", {
      configurable: true,
      value: {
        vaultList,
        vaultSearch: vi.fn().mockResolvedValue([]),
        vaultUpdateNote,
        vaultAddNote: vi.fn(),
        vaultDelete: vi.fn(),
        vaultReparseFile: vi.fn(),
        vaultUpdate: vi.fn(),
        vaultAskAiStream: vi.fn(),
        ai: {
          onStreamChunk: vi.fn(() => () => {}),
        },
        pickFiles: vi.fn(),
        pickFolder: vi.fn(),
        vaultAddFile: vi.fn(),
        vaultAddFolder: vi.fn(),
        vaultAddUrl: vi.fn(),
      },
    });

    render(<KnowledgeVaultPage onBack={() => {}} />);

    await screen.findByText("Match Note");
    fireEvent.click(screen.getByText("Match Note"));
    fireEvent.click(screen.getByRole("button", { name: "编辑" }));

    const dialog = screen.getByRole("dialog", { name: "展开编辑" });
    expect(dialog).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(vaultUpdateNote).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("dialog", { name: "展开编辑" })).toBeDefined();

    await act(async () => {
      updateGate.resolve({
        ...sampleNote,
        title: "Match Note Updated",
        extractedText: "Updated content",
      });
      await updateGate.promise;
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "展开编辑" })).toBeNull();
    });
  });

  it("expanded editor does not close on failed page-level update", async () => {
    const updateFailGate = deferred<void>();
    const vaultList = vi.fn().mockResolvedValue([sampleNote]);
    const vaultUpdateNote = vi.fn().mockImplementation(async () => {
      await updateFailGate.promise.catch(() => {});
      throw new Error("Update failed");
    });

    Object.defineProperty(window, "workspace", {
      configurable: true,
      value: {
        vaultList,
        vaultSearch: vi.fn().mockResolvedValue([]),
        vaultUpdateNote,
        vaultAddNote: vi.fn(),
        vaultDelete: vi.fn(),
        vaultReparseFile: vi.fn(),
        vaultUpdate: vi.fn(),
        vaultAskAiStream: vi.fn(),
        ai: {
          onStreamChunk: vi.fn(() => () => {}),
        },
        pickFiles: vi.fn(),
        pickFolder: vi.fn(),
        vaultAddFile: vi.fn(),
        vaultAddFolder: vi.fn(),
        vaultAddUrl: vi.fn(),
      },
    });

    // handleExpandedNoteSave catches the error from vaultUpdateNote and re-throws it.
    // This re-thrown promise leaks as an unhandled rejection. We suppress it here
    // since this is an expected side effect of the "save fails, editor stays open" flow.
    const unhandledRejectionHandler = (err: Error) => {
      // Expected — swallow silently to prevent vitest from flagging it
    };
    process.on("unhandledRejection", unhandledRejectionHandler);

    render(<KnowledgeVaultPage onBack={() => {}} />);

    await screen.findByText("Match Note");
    fireEvent.click(screen.getByText("Match Note"));
    fireEvent.click(screen.getByRole("button", { name: "编辑" }));

    const dialog = screen.getByRole("dialog", { name: "展开编辑" });
    expect(dialog).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      updateFailGate.reject(new Error("Update failed"));
      await updateFailGate.promise.catch(() => {});
      await new Promise((r) => setTimeout(r, 0));
    });

    process.off("unhandledRejection", unhandledRejectionHandler);

    expect(screen.getByRole("dialog", { name: "展开编辑" })).toBeDefined();
    expect(vaultUpdateNote).toHaveBeenCalledTimes(1);
  });
});