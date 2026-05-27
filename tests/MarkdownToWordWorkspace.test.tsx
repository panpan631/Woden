/**
 * MarkdownToWordWorkspace.test.tsx — Tests for Markdown → Word drag/drop UX fixes
 *
 * Verifies:
 * 1. Dropping non-.md file shows inline "请选择 .md 文件。" error (Task A)
 * 2. Clear button resets selected file path, name, error, and result (Task B)
 * 3. Dropped .md file stores absolute path from Electron (Task C)
 * 4. Missing file path shows user-friendly error with "重新选择" (Task D)
 * 5. Renderer does not read file content (zero execution authority)
 * 6. Renderer remains zero execution authority (no fs/path imports)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { MarkdownToWordWorkspace } from "../renderer/components/skills/MarkdownToWordWorkspace";
import type { HubSkillDefinition } from "../shared/skills/types";

/**
 * Polyfill DataTransfer for jsdom — not natively available.
 * Matches the subset used by MarkdownToWordWorkspace.getDroppedFileInfo:
 *   - dt.files: FileList
 *   - dt.setData(key, value)
 *   - dt.getData(key)
 *   - dt.items: DataTransferItemList (minimal — used only for existence check)
 */
if (typeof DataTransfer === "undefined") {
  (globalThis as any).DataTransfer = class DataTransferPolyfill {
    public files: FileList = [] as unknown as FileList;
    private textData: Record<string, string> = {};

    setData(format: string, data: string): void {
      this.textData[format] = data;
    }

    getData(format: string): string {
      return this.textData[format] || "";
    }

    get items(): DataTransferItemList {
      return [] as unknown as DataTransferItemList;
    }
  } as unknown as typeof DataTransfer;
}

// ── Test skill definition ──────────────────────────────────────────────────

const mockSkill: HubSkillDefinition = {
  id: "markdown_to_word",
  name: "Markdown 转 Word",
  description: "将 Markdown 文件转换为 Word 文档",
  category: "文件处理",
  version: "1.0.0",
  kind: "built-in",
  icon: "file-text",
  inputSchema: {
    fields: [
      { id: "markdownFile", label: "Markdown 文件", type: "file", required: true },
    ],
  },
  outputSchema: { format: "docx" },
  promptTemplate: "",
};

// ── Mock window.workspace ──────────────────────────────────────────────────

const mockPickMarkdownFile = vi.fn();
const mockExecuteMarkdownToWord = vi.fn();
const mockShowItemInFolder = vi.fn();
const mockGetPathForFile = vi.fn();
const mockPickFolder = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  (window as any).workspace = {
    pickMarkdownFile: mockPickMarkdownFile,
    pickFolder: mockPickFolder,
    showItemInFolder: mockShowItemInFolder,
    getPathForFile: mockGetPathForFile,
    skills: {
      executeMarkdownToWord: mockExecuteMarkdownToWord,
    },
  };
});

afterEach(() => {
  cleanup();
});

// ── Helper: create a mock DataTransfer for drag/drop ───────────────────────

function createFileDataTransfer(file: File): DataTransfer {
  const dt = new DataTransfer();
  // In jsdom, DataTransfer.files is not populated via items.add.
  // We need to also set .files directly for getDroppedFileInfo which reads dt.files[0].
  Object.defineProperty(dt, "files", {
    value: [file] as unknown as FileList,
    writable: false,
    configurable: true,
  });
  // Also add via items for the dragOver state check
  try { dt.items.add(file); } catch { /* polyfill may not support items.add */ }
  return dt;
}

function createTextDataTransfer(text: string): DataTransfer {
  const dt = new DataTransfer();
  dt.setData("text/plain", text);
  return dt;
}

// ── Helper: simulate drop event on the drop zone ───────────────────────────

function simulateDrop(element: HTMLElement, dataTransfer: DataTransfer) {
  fireEvent.dragEnter(element, { dataTransfer });
  fireEvent.dragOver(element, { dataTransfer });
  fireEvent.drop(element, { dataTransfer });
  fireEvent.dragLeave(element, { dataTransfer });
}

// ── Helper: render with mock skill ─────────────────────────────────────────

function renderWorkspace() {
  const onBack = vi.fn();
  const result = render(<MarkdownToWordWorkspace skill={mockSkill} onBack={onBack} />);
  return { onBack, ...result };
}

// ── Tests: Non-.md drag/drop feedback (Task A) ─────────────────────────────

describe("non-.md drag/drop feedback (Task A)", () => {
  it("shows inline error when dropping non-.md file", () => {
    renderWorkspace();

    // Find the drop zone (the div with onDrop handler)
    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    // Create a .txt file and drop it
    const txtFile = new File(["content"], "readme.txt", { type: "text/plain" });
    const dt = createFileDataTransfer(txtFile);

    simulateDrop(dropZone!, dt);

    // Should show error message
    expect(screen.getByText("请选择 .md 文件。")).toBeTruthy();
  });

  it("shows inline error when dropping non-.docx file", () => {
    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    // Create a .docx file and drop it
    const docxFile = new File(["content"], "report.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    const dt = createFileDataTransfer(docxFile);

    simulateDrop(dropZone!, dt);

    expect(screen.getByText("请选择 .md 文件。")).toBeTruthy();
  });

  it("shows error in red alert box for non-.md drop", () => {
    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    const txtFile = new File(["content"], "readme.txt", { type: "text/plain" });
    simulateDrop(dropZone!, createFileDataTransfer(txtFile));

    // The error should be inside a red-bordered container
    const errorContainer = document.querySelector('.border-red-200');
    expect(errorContainer).not.toBeNull();
    expect(errorContainer?.textContent).toContain("请选择 .md 文件。");
  });

  it("does not show error when dropping valid .md file", () => {
    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    // Mock getPathForFile to return an absolute path
    mockGetPathForFile.mockReturnValue("C:/Users/test/document.md");

    const mdFile = new File(["# Title"], "document.md", { type: "text/markdown" });
    simulateDrop(dropZone!, createFileDataTransfer(mdFile));

    // Error should not appear
    expect(screen.queryByText("请选择 .md 文件。")).toBeNull();
  });

  it("does not silently ignore invalid drop — dragError state is set", () => {
    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    const pdfFile = new File(["content"], "document.pdf", { type: "application/pdf" });
    simulateDrop(dropZone!, createFileDataTransfer(pdfFile));

    // The error message must be visible — not just in console
    const errorText = screen.queryByText("请选择 .md 文件。");
    expect(errorText).not.toBeNull();
    expect(errorText?.closest('[class*="border-"]')).toBeTruthy();
  });
});

// ── Tests: Clear selected file (Task B) ────────────────────────────────────

describe("clear selected file (Task B)", () => {
  it("shows clear button when file is selected", async () => {
    renderWorkspace();

    // Type a file path into the input
    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/doc.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    // Clear button should be visible
    const clearBtn = screen.getByTitle("清除所选文件");
    expect(clearBtn).toBeTruthy();
    expect(clearBtn.textContent).toContain("清除");
  });

  it("does not show clear button when no file is selected", () => {
    renderWorkspace();

    // Clear button should not be visible
    expect(screen.queryByTitle("清除所选文件")).toBeNull();
  });

  it("clear button resets selected file path", async () => {
    renderWorkspace();

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/doc.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(input.value).toBe("C:/Users/test/doc.md");

    // Click clear button
    const clearBtn = screen.getByTitle("清除所选文件");
    await act(async () => {
      fireEvent.click(clearBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Input should be cleared
    expect(input.value).toBe("");
  });

  it("clear button resets validation error", async () => {
    renderWorkspace();

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/doc.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    // Set an error (simulated via submit failure)
    const clearBtn = screen.getByTitle("清除所选文件");
    await act(async () => {
      fireEvent.click(clearBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // No error should be shown
    expect(screen.queryByText(/不存在/)).toBeNull();
  });

  it("clear button resets result/summary state", async () => {
    // Mock an error response to get into error state
    mockExecuteMarkdownToWord.mockRejectedValueOnce(new Error("模拟错误"));

    renderWorkspace();

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/doc.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    // Submit to trigger error
    const submitBtn = screen.getByTestId("convert-button");
    await act(async () => {
      fireEvent.click(submitBtn);
      await new Promise((r) => setTimeout(r, 100));
    });

    // Error should be visible
    expect(screen.queryByText("模拟错误")).toBeTruthy();

    // Now clear
    const clearBtn = screen.getByTitle("清除所选文件");
    await act(async () => {
      fireEvent.click(clearBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Error should be gone
    expect(screen.queryByText("模拟错误")).toBeNull();
    expect(input.value).toBe("");
  });

  it("user can select a different file after clearing", async () => {
    mockPickMarkdownFile.mockResolvedValue("C:/Users/test/new-file.md");

    renderWorkspace();

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/old.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(input.value).toBe("C:/Users/test/old.md");

    // Clear
    const clearBtn = screen.getByTitle("清除所选文件");
    await act(async () => {
      fireEvent.click(clearBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Now pick a new file
    const pickBtn = screen.getByText("选择文件");
    await act(async () => {
      fireEvent.click(pickBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(input.value).toBe("C:/Users/test/new-file.md");
    expect(mockPickMarkdownFile).toHaveBeenCalledTimes(1);
  });

  it("shows mini X icon next to selected file", async () => {
    renderWorkspace();

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/doc.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    // Selected file display should have an X button
    const fileList = document.querySelectorAll('[class*="rounded"][class*="bg-zinc-50"]');
    const fileDisplay = Array.from(fileList).find(
      (el) => el.textContent?.includes("doc.md")
    );
    expect(fileDisplay).toBeTruthy();
    // Should have a clear button with X icon
    const xBtn = fileDisplay?.querySelector('[title="清除"]');
    expect(xBtn).toBeTruthy();
  });
});

// ── Tests: Absolute path from dropped .md file (Task C) ────────────────────

describe("dropped .md stores absolute path (Task C)", () => {
  it("uses webUtils.getPathForFile when available", () => {
    mockGetPathForFile.mockReturnValue("C:/Users/ALIENWARE/Desktop/doc.md");

    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    const mdFile = new File(["# Title"], "doc.md", { type: "text/markdown" });
    simulateDrop(dropZone!, createFileDataTransfer(mdFile));

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    expect(input.value).toBe("C:/Users/ALIENWARE/Desktop/doc.md");
    expect(mockGetPathForFile).toHaveBeenCalledTimes(1);
  });

  it("falls back to File.path property when getPathForFile is unavailable", () => {
    // getPathForFile returns undefined
    mockGetPathForFile.mockReturnValue(undefined);

    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    // Create file with .path property (like Electron does)
    const mdFile = new File(["# Title"], "doc.md", { type: "text/markdown" });
    Object.defineProperty(mdFile, "path", {
      value: "D:/projects/woden/docs/readme.md",
      writable: false,
    });
    simulateDrop(dropZone!, createFileDataTransfer(mdFile));

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    expect(input.value).toBe("D:/projects/woden/docs/readme.md");
  });

  it("shows user-friendly error when File.path and getPathForFile are both unavailable", () => {
    mockGetPathForFile.mockReturnValue(undefined);

    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    // File without .path property
    const mdFile = new File(["# Title"], "doc.md", { type: "text/markdown" });
    simulateDrop(dropZone!, createFileDataTransfer(mdFile));

    expect(screen.getByText("无法读取拖入文件路径，请使用选择文件按钮。")).toBeTruthy();
  });

  it("does not use only file.name as runtime input path", () => {
    mockGetPathForFile.mockReturnValue(undefined);

    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    const mdFile = new File(["# Title"], "doc.md", { type: "text/markdown" });
    simulateDrop(dropZone!, createFileDataTransfer(mdFile));

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    // Must NOT be just "doc.md" (file.name only)
    expect(input.value).not.toBe("doc.md");
    // Must be empty since path unavailable
    expect(input.value).toBe("");
  });

  it("stores absolute path for text/plain paste of .md path", () => {
    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    // Simulate text paste with absolute path
    const dt = createTextDataTransfer("C:/Users/test/documentation.md");
    simulateDrop(dropZone!, dt);

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    expect(input.value).toBe("C:/Users/test/documentation.md");
  });

  it("rejects text/plain paste of non-.md path", () => {
    renderWorkspace();

    const dropZone = document.querySelector('[class*="border-dashed"]');
    expect(dropZone).not.toBeNull();

    const dt = createTextDataTransfer("C:/Users/test/document.pdf");
    simulateDrop(dropZone!, dt);

    // Error shown, path NOT set
    expect(screen.getByText("请选择 .md 文件。")).toBeTruthy();
    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    expect(input.value).toBe("");
  });
});

// ── Tests: Missing file existence precheck UX (Task D) ─────────────────────

describe("missing file existence precheck UX (Task D)", () => {
  it("shows '重新选择' action for missing file error", async () => {
    mockExecuteMarkdownToWord.mockResolvedValueOnce({
      success: false,
      blockedReason: "输入文件不存在: C:/Users/test/missing.md",
      outputFile: null,
      inputFile: "C:/Users/test/missing.md",
      isRealDocx: false,
      isFallback: false,
      summary: "文件不存在",
      warnings: [],
    });

    renderWorkspace();

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/missing.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    const submitBtn = screen.getByTestId("convert-button");
    await act(async () => {
      fireEvent.click(submitBtn);
      await new Promise((r) => setTimeout(r, 100));
    });

    // Should show "重新选择" button
    const reselectBtn = screen.getByText("重新选择");
    expect(reselectBtn).toBeTruthy();
  });

  it('"重新选择" button triggers file picker', async () => {
    mockPickMarkdownFile.mockResolvedValue("C:/Users/test/new-file.md");
    mockExecuteMarkdownToWord.mockResolvedValueOnce({
      success: false,
      blockedReason: "输入文件不存在: C:/Users/test/missing.md",
      outputFile: null,
      inputFile: "C:/Users/test/missing.md",
      isRealDocx: false,
      isFallback: false,
      summary: "文件不存在",
      warnings: [],
    });

    renderWorkspace();

    const input = screen.getByLabelText("Markdown 文件路径") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { value: "C:/Users/test/missing.md" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    const submitBtn = screen.getByTestId("convert-button");
    await act(async () => {
      fireEvent.click(submitBtn);
      await new Promise((r) => setTimeout(r, 100));
    });

    // Click "重新选择" — should clear and open file picker
    const reselectBtn = screen.getByText("重新选择");
    await act(async () => {
      fireEvent.click(reselectBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    // File picker should have been called
    expect(mockPickMarkdownFile).toHaveBeenCalledTimes(1);
  });

  it('shows "请选择 Markdown 文件" when button is disabled', () => {
    renderWorkspace();

    const submitBtn = screen.getByTestId("convert-button");
    expect(submitBtn.textContent).toContain("请选择 Markdown 文件");
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
  });
});

// ── Tests: Renderer zero execution authority ───────────────────────────────

describe("renderer zero execution authority", () => {
  it("MarkdownToWordWorkspace does not import from main/services", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("from '../../../main/");
    expect(content).not.toContain("from '../../main/");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("node:fs");
    expect(content).not.toContain("node:path");
    expect(content).not.toContain("child_process");
  });

  it("MarkdownToWordWorkspace does not read file contents", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // Should not call readFile, readFileSync, etc.
    expect(content).not.toContain("readFile");
    expect(content).not.toContain("readFileSync");
    expect(content).not.toContain("fs.read");
    expect(content).not.toContain("fs.write");
  });

  it("MarkdownToWordWorkspace only calls IPC via window.workspace", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // Allowed IPC calls
    expect(content).toContain("window.workspace.pickMarkdownFile");
    expect(content).toContain("window.workspace.pickFolder");
    expect(content).toContain("window.workspace.showItemInFolder");
    expect(content).toContain("window.workspace.skills.executeMarkdownToWord");
    expect(content).toContain("window.workspace.getPathForFile");
    // No direct fs access
    expect(content).not.toContain("require('fs')");
    expect(content).not.toContain("import fs from");
  });

  it("MarkdownToWordWorkspace does not call executeScript or subprocess APIs", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("executeScript");
    expect(content).not.toContain("exec(");
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("child_process");
  });

  it("renderer does not perform filesystem work (zero execution authority)", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/MarkdownToWordWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // No Node.js filesystem APIs
    expect(content).not.toContain("require('fs')");
    expect(content).not.toContain("import fs from");
    expect(content).not.toContain("readFileSync");
    expect(content).not.toContain("writeFileSync");
    // No shell/spawn APIs
    expect(content).not.toContain("exec(");
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("shell:");
    // No IPC invoke that executes shell/subprocess
    expect(content).not.toContain("executeScript");
  });
});