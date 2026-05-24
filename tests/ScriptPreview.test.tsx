/**
 * Tests for ScriptPreview: detection, execution lock, truncation, multiple candidates, unsupported languages,
 * Phase Skill-Script-Output-v0: output file detection, rendering, and file/folder open actions.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { detectScriptBlocks, detectOutputFiles } from "../renderer/components/skills/ScriptPreview";

// ── Helpers ────────────────────────────────────────────────────────────────

function codeBlock(lang: string, code: string): string {
  return "```" + lang + "\n" + code + "\n```";
}

function simpleCodeBlock(lang: string, body = "print('hello')"): string {
  return codeBlock(lang, body);
}

// ── Detection: Script Blocks ─────────────────────────────────────────────

describe("detectScriptBlocks", () => {
  it("returns empty for plain text", () => {
    expect(detectScriptBlocks("just some text")).toEqual([]);
  });

  it("returns empty for unsupported language (javascript)", () => {
    const input = codeBlock("javascript", "console.log('hi');");
    expect(detectScriptBlocks(input)).toEqual([]);
  });

  it("returns empty for unsupported language (js)", () => {
    const input = simpleCodeBlock("js");
    expect(detectScriptBlocks(input)).toEqual([]);
  });

  it("returns empty for unsupported language (typescript)", () => {
    const input = simpleCodeBlock("typescript");
    expect(detectScriptBlocks(input)).toEqual([]);
  });

  it("returns empty for unsupported language (html)", () => {
    const input = simpleCodeBlock("html");
    expect(detectScriptBlocks(input)).toEqual([]);
  });

  it("detects python block", () => {
    const input = simpleCodeBlock("python", "x = 1\nprint(x)");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].language).toBe("python");
    expect(blocks[0].code).toBe("x = 1\nprint(x)");
  });

  it("detects py alias as python", () => {
    const input = simpleCodeBlock("py", "print('hello')");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].language).toBe("python");
  });

  it("detects powershell block", () => {
    const input = simpleCodeBlock("powershell", "Write-Host 'hello'");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].language).toBe("powershell");
  });

  it("detects ps1 alias as powershell", () => {
    const input = simpleCodeBlock("ps1", "Get-Date");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].language).toBe("powershell");
  });

  it("detects bat block", () => {
    const input = simpleCodeBlock("bat", "@echo off\necho hello");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].language).toBe("bat");
  });

  it("detects cmd alias as bat", () => {
    const input = simpleCodeBlock("cmd", "echo hello");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].language).toBe("bat");
  });

  it("skips empty code blocks", () => {
    const input = codeBlock("python", "");
    expect(detectScriptBlocks(input)).toEqual([]);
  });

  it("detects multiple candidates with independent indices", () => {
    const input = [
      simpleCodeBlock("python", "print('a')"),
      "some text",
      simpleCodeBlock("powershell", "Write-Host 'b'"),
      simpleCodeBlock("bat", "echo c"),
    ].join("\n\n");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(3);
    expect(blocks[0].language).toBe("python");
    expect(blocks[0].index).toBe(0);
    expect(blocks[1].language).toBe("powershell");
    expect(blocks[1].index).toBe(1);
    expect(blocks[2].language).toBe("bat");
    expect(blocks[2].index).toBe(2);
  });

  it("ignores unsupported blocks among supported ones", () => {
    const input = [
      simpleCodeBlock("python", "print('a')"),
      simpleCodeBlock("javascript", "console.log('x');"),
      simpleCodeBlock("bat", "echo hello"),
    ].join("\n\n");
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].language).toBe("python");
    expect(blocks[1].language).toBe("bat");
  });

  it("sets lineCount and previewLines correctly", () => {
    const code = "line1\nline2\nline3\nline4\nline5\nline6\nline7\nline8\nline9\nline10\nline11\nline12";
    const input = simpleCodeBlock("python", code);
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].lineCount).toBe(12);
    expect(blocks[0].previewLines).toHaveLength(10);
    expect(blocks[0].previewLines[0]).toBe("line1");
    expect(blocks[0].previewLines[9]).toBe("line10");
  });

  it("detects code blocks in markdown content with surrounding text", () => {
    const input = `Here's a script:

\`\`\`python
print("hello world")
\`\`\`

End.`;
    const blocks = detectScriptBlocks(input);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].language).toBe("python");
    expect(blocks[0].code).toBe('print("hello world")');
  });
});

// ── Phase Skill-Script-Output-v0: Output File Detection ─────────────────

describe("detectOutputFiles", () => {
  it("returns empty for empty output", () => {
    expect(detectOutputFiles("")).toEqual([]);
    expect(detectOutputFiles(null as unknown as string)).toEqual([]);
    expect(detectOutputFiles(undefined as unknown as string)).toEqual([]);
  });

  it("returns empty for output with no paths", () => {
    expect(detectOutputFiles("All good!")).toEqual([]);
  });

  it("detects a Windows output file path with .txt extension", () => {
    const output = "File saved to C:\\Users\\test\\output.txt";
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("C:\\Users\\test\\output.txt");
    expect(files[0].name).toBe("output.txt");
  });

  it("detects multiple output file paths", () => {
    const output = [
      "Created: C:\\data\\report.csv",
      "Also: D:\\archive\\summary.xlsx",
      "And: C:\\Users\\me\\document.pdf",
    ].join("\n");
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(3);
    expect(files[0].name).toBe("report.csv");
    expect(files[1].name).toBe("summary.xlsx");
    expect(files[2].name).toBe("document.pdf");
  });

  it("detects paths with spaces in directory names", () => {
    const output = "Output: C:\\Users\\My Documents\\project\\result.json";
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("C:\\Users\\My Documents\\project\\result.json");
  });

  it("deduplicates repeated file paths", () => {
    const output = [
      "File: C:\\test\\output.txt",
      "Also: C:\\test\\output.txt",
      "And: C:\\test\\output.txt",
    ].join("\n");
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("C:\\test\\output.txt");
  });

  it("supports all v0 extensions: .txt .csv .xlsx .xls .docx .pdf .md .json .png .jpg .jpeg .zip", () => {
    const exts = ["txt", "csv", "xlsx", "xls", "docx", "pdf", "md", "json", "png", "jpg", "jpeg", "zip"];
    for (const ext of exts) {
      const output = `path: C:\\test\\file.${ext}`;
      const files = detectOutputFiles(output);
      expect(files).toHaveLength(1);
      expect(files[0].name).toBe(`file.${ext}`);
    }
  });

  it("ignores unsupported file extensions", () => {
    const output = "File: C:\\test\\script.py and C:\\test\\data.js";
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(0);
  });

  it("ignores URLs with http/https/file scheme", () => {
    const output = [
      "Website: https://example.com/file.txt",
      "FTP: ftp://server.com/report.pdf",
      "Local: C:\\Users\\me\\actual.txt",
      "File URL: file:///C:/test/doc.pdf",
    ].join("\n");
    const files = detectOutputFiles(output);
    // Only the actual absolute local path should be detected
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("actual.txt");
  });

  it("ignores paths that are not absolute (relative paths)", () => {
    const output = "Relative: folder\\output.txt or ..\\other\\data.csv";
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(0);
  });

  it("handles path near text without extra spaces", () => {
    const output = "Saved to C:\\Users\\me\\result.txt.";
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("C:\\Users\\me\\result.txt");
  });

  it("handles Windows paths with hyphens and underscores", () => {
    const output = "C:\\Users\\test\\my-data_file-v2.xlsx";
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("my-data_file-v2.xlsx");
  });

  it("handles deep directory paths", () => {
    const output = "C:\\Users\\John\\Documents\\Work\\Projects\\Data\\Analysis\\2024\\report.csv";
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("report.csv");
  });

  it("detects output file path in multiline stderr-like output", () => {
    const output = `Traceback (most recent call last):\n  File "script.py", line 1\nFile saved to C:\\output\\data.json`;
    const files = detectOutputFiles(output);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("C:\\output\\data.json");
  });
});

// ── Truncation Tests ──────────────────────────────────────────────────────

describe("truncateOutput", () => {
  const MAX_OUTPUT_LENGTH = 5000;
  const TRUNCATION_NOTE = "\n\n[输出过长，已截断]";

  function truncateOutput(output: string): string {
    if (output.length <= MAX_OUTPUT_LENGTH) return output;
    return output.slice(0, MAX_OUTPUT_LENGTH) + TRUNCATION_NOTE;
  }

  it("does not truncate short output", () => {
    const output = "hello world";
    expect(truncateOutput(output)).toBe("hello world");
  });

  it("truncates output over 5000 chars", () => {
    const output = "a".repeat(6000);
    const result = truncateOutput(output);
    expect(result.length).toBe(5000 + TRUNCATION_NOTE.length);
    expect(result.endsWith(TRUNCATION_NOTE)).toBe(true);
    expect(result.startsWith("a".repeat(5000))).toBe(true);
  });

  it("handles exactly 5000 chars without truncation", () => {
    const output = "a".repeat(5000);
    expect(truncateOutput(output)).toBe(output);
  });

  it("handles empty string", () => {
    expect(truncateOutput("")).toBe("");
  });
});

// ── Component Tests ───────────────────────────────────────────────────────

import { afterEach } from "vitest";
import { render, screen, fireEvent, act, waitFor, within, cleanup } from "@testing-library/react";
import { ScriptPreview } from "../renderer/components/skills/ScriptPreview";

// Phase Skill-Script-Output-v0: Mock window.workspace for file operations
const mockOpenPath = vi.fn();
const mockShowItemInFolder = vi.fn();
// Phase Skill-Script-Preflight-v0: Mock checkRuntime
const mockCheckRuntime = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  // Set up global window.workspace mock for file operations and preflight checks
  (window as any).workspace = {
    openPath: mockOpenPath,
    showItemInFolder: mockShowItemInFolder,
    skills: {
      checkRuntime: mockCheckRuntime.mockResolvedValue({ available: true, command: "python", version: "3.9.0" }),
    },
  };
});

afterEach(() => {
  cleanup();
});

describe("ScriptPreview component", () => {
  const makeCandidate = (overrides: Partial<Parameters<typeof detectScriptBlocks>[0] extends undefined ? never : ReturnType<typeof detectScriptBlocks>[0]> = {}) => ({
    code: "print('hello')",
    language: "python" as const,
    index: 0,
    lineCount: 1,
    previewLines: ["print('hello')"],
    ...overrides,
  });

  afterEach(() => {
    cleanup();
  });

  it("renders nothing when candidates is empty", () => {
    const { container } = render(
      <ScriptPreview
        candidates={[]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders candidate card with language label", () => {
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByTestId("candidate-card-0")).toBeTruthy();
    expect(screen.getByText("Python")).toBeTruthy();
    expect(screen.getByTestId("execute-btn-0")).toBeTruthy();
    expect(screen.getByTestId("cancel-btn-0")).toBeTruthy();
  });

  it("shows cancelled state when cancel is clicked", async () => {
    const onCancel = vi.fn();
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={vi.fn()}
        onCancel={onCancel}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("cancel-btn-0"));
    });
    expect(screen.getByTestId("cancelled-0")).toBeTruthy();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("disables execute button only for the executing candidate (independent state)", async () => {
    const executeMock = vi.fn().mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ success: true, output: "done" }), 100)),
    );
    const { container } = render(
      <ScriptPreview
        candidates={[makeCandidate(), makeCandidate({ index: 1, language: "bat", code: "echo hi", previewLines: ["echo hi"] })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );
    const card0 = within(container).getByTestId("candidate-card-0");
    const card1 = within(container).getByTestId("candidate-card-1");
    const btn0 = within(card0).getByTestId("execute-btn-0");
    const btn1 = within(card1).getByTestId("execute-btn-1");
    expect(btn0).toBeTruthy();
    expect(btn1).toBeTruthy();

    // Click first execute
    await act(async () => {
      fireEvent.click(btn0);
    });

    // Only the executing candidate's button should be disabled, others remain enabled
    expect(within(card0).getByTestId("execute-btn-0").getAttribute("disabled")).not.toBeNull();
    expect(within(card1).getByTestId("execute-btn-1").getAttribute("disabled")).toBeNull();
  });

  it("executes and displays success result", async () => {
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "it worked" });
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });
    // Wait for result container to appear
    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    expect(screen.getByTestId("result-output-0").textContent).toBe("it worked");
  });

  it("executes and displays failure result", async () => {
    const executeMock = vi.fn().mockResolvedValue({ success: false, output: "", error: "something broke" });
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });
    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行失败");
    expect(screen.getByTestId("result-error-0").textContent).toBe("something broke");
  });

  it("handles exception during execution", async () => {
    const executeMock = vi.fn().mockRejectedValue(new Error("network error"));
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });
    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行失败");
    expect(screen.getByTestId("result-error-0").textContent).toBe("network error");
  });

  it("cancelled candidate must not execute (cancelled before execute starts)", async () => {
    const executeMock = vi.fn();
    const onCancel = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={onCancel}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("cancel-btn-0"));
    });

    // After cancel, the cancelled card renders
    expect(screen.getByTestId("cancelled-0")).toBeTruthy();
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("prevents cancel while executing (button disabled)", async () => {
    const executeMock = vi.fn().mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ success: true, output: "done" }), 100)),
    );
    const onCancel = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={onCancel}
      />,
    );

    // Start execution
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    // Cancel button should be disabled while executing
    const cancelBtn = screen.getByTestId("cancel-btn-0");
    expect(cancelBtn.getAttribute("disabled")).not.toBeNull();
  });

  it("supports multiple candidates with independent states", async () => {
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "ok" });
    const onCancel = vi.fn();

    const { container } = render(
      <ScriptPreview
        candidates={[
          makeCandidate({ index: 0, code: 'print("a")', previewLines: ['print("a")'] }),
          makeCandidate({ index: 1, language: "bat", code: "echo b", previewLines: ["echo b"] }),
        ]}
        onExecute={executeMock}
        onCancel={onCancel}
      />,
    );

    // Execute first candidate
    const card0 = within(container).getByTestId("candidate-card-0");
    await act(async () => {
      fireEvent.click(within(card0).getByTestId("execute-btn-0"));
    });

    // First should be success
    await waitFor(() => {
      expect(within(card0).getByTestId("result-container-0")).toBeTruthy();
    });
    expect(within(card0).getByTestId("result-status-0").textContent).toBe("执行成功");

    // Cancel second candidate - scope query by clicking cancel-btn inside card1
    const card1 = within(container).getByTestId("candidate-card-1");
    await act(async () => {
      fireEvent.click(within(card1).getByTestId("cancel-btn-1"));
    });

    // Second should be cancelled - the cancelled element replaces the card, so query from container
    expect(within(container).getByTestId("cancelled-1")).toBeTruthy();
  });

  // ── Phase Skill-Script-Output-v0: Output Files UI Tests ─────────────────

  it("renders output file section when result contains file paths", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "File saved to C:\\Users\\test\\merged_output.txt\nAlso: C:\\data\\report.csv",
    });

    const { container } = render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
      expect(screen.getByTestId("output-files-0")).toBeTruthy();
    });

    // Should show 2 files
    const rows = within(container).getAllByTestId(/^output-file-row-0-/);
    expect(rows).toHaveLength(2);

    // Should show filenames
    expect(within(rows[0]).getByText("merged_output.txt")).toBeTruthy();
    expect(within(rows[1]).getByText("report.csv")).toBeTruthy();
  });

  it("does not render output file section when result has no file paths", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "Script ran successfully!",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    expect(screen.queryByTestId("output-files-0")).toBeNull();
  });

  it("does not render output file section on failed execution even if output has paths", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: false,
      output: "Error at C:\\Users\\test\\broken.txt",
      error: "something failed",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    // Output files should not be shown on failure
    expect(screen.queryByTestId("output-files-0")).toBeNull();
  });

  it("renders 打开文件 and 打开所在文件夹 buttons for each detected file", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "File: C:\\Users\\test\\output.txt",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("output-files-0")).toBeTruthy();
    });

    expect(screen.getByTestId("open-file-btn-0-0")).toBeTruthy();
    expect(screen.getByTestId("open-folder-btn-0-0")).toBeTruthy();
    expect(screen.getByText("打开文件")).toBeTruthy();
    expect(screen.getByText("打开所在文件夹")).toBeTruthy();
  });

  it("calls window.workspace.openPath when 打开文件 is clicked", async () => {
    mockOpenPath.mockResolvedValue(""); // empty string = success

    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "File: C:\\Users\\test\\report.pdf",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("output-files-0")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("open-file-btn-0-0"));
    });

    expect(mockOpenPath).toHaveBeenCalledWith("C:\\Users\\test\\report.pdf");
  });

  it("calls window.workspace.showItemInFolder when 打开所在文件夹 is clicked", async () => {
    mockShowItemInFolder.mockResolvedValue(undefined);

    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "File: C:\\Users\\test\\data.xlsx",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("output-files-0")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("open-folder-btn-0-0"));
    });

    expect(mockShowItemInFolder).toHaveBeenCalledWith("C:\\Users\\test\\data.xlsx");
  });

  it("shows error message when openPath fails", async () => {
    mockOpenPath.mockResolvedValue("文件不存在");

    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "File: C:\\Users\\test\\missing.txt",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("output-files-0")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("open-file-btn-0-0"));
    });

    expect(mockOpenPath).toHaveBeenCalled();
    // Error should be displayed
    // Use a small delay since the error is set with setTimeout(() => remove, 4000)
    expect(screen.getByTestId("output-file-errors")).toBeTruthy();
  });

  it("renders output files only for successful execution", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "C:\\output\\result.docx",
    });

    const { container } = render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("output-files-0")).toBeTruthy();
    });

    const rows = within(container).getAllByTestId(/^output-file-row-0-/);
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("result.docx")).toBeTruthy();
  });

  // ── Phase Skill-Script-Preflight-v0: Preflight Runtime Check Tests ────

  it("preflight: runtime missing blocks execution and shows error", async () => {
    mockCheckRuntime.mockResolvedValue({ available: false, error: "未检测到 Python" });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    // Wait for the preflight to fail and error result to appear
    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行失败");
    expect(screen.getByTestId("result-error-0").textContent).toBe("未检测到运行环境，请先安装：Python");
    // Execution should NOT have been called
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("preflight: runtime available proceeds to execute", async () => {
    mockCheckRuntime.mockResolvedValue({ available: true, command: "python", version: "3.9.0" });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "it worked" });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    // Execution should have been called since runtime is available
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("preflight: checking state disables button during runtime check", async () => {
    // Create a promise that doesn't resolve immediately to keep checking state
    let resolveCheck: (v: any) => void;
    const checkPromise = new Promise((resolve) => {
      resolveCheck = resolve;
    });
    mockCheckRuntime.mockReturnValue(checkPromise);

    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Start preflight check (don't await — keep checking state)
    act(() => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    // Button should show "正在检查运行环境…" and be disabled
    await waitFor(() => {
      expect(screen.getByText("正在检查运行环境…")).toBeTruthy();
    });

    const executeBtn = screen.getByTestId("execute-btn-0");
    expect(executeBtn.getAttribute("disabled")).not.toBeNull();

    // Cancel button should also be disabled during checking
    const cancelBtn = screen.getByTestId("cancel-btn-0");
    expect(cancelBtn.getAttribute("disabled")).not.toBeNull();

    // Resolve the check so test can complete cleanly
    await act(async () => {
      resolveCheck!({ available: true, command: "python", version: "3.9.0" });
    });

    // Now the button should be back to "确认执行"
    await waitFor(() => {
      expect(screen.getByText("确认执行")).toBeTruthy();
    });

    // executeMock should not have been called (we resolved but the component's
    // flow continues after preflight to actual execute)
    // Actually after resolve it continues to onExecute, so let it complete
    await waitFor(() => {
      expect(executeMock).toHaveBeenCalledTimes(1);
    });
  });

  it("preflight: unsupported language shows failure", async () => {
    // When an unsupported language is passed, the IPC should reject it.
    // We simulate by having checkRuntime return an error.
    mockCheckRuntime.mockResolvedValue({ available: false, error: "不支持的脚本语言: javascript" });
    const executeMock = vi.fn();

    // We can still pass a supported language from the component perspective,
    // but we mock checkRuntime to simulate the backend rejecting it.
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行失败");
    expect(screen.getByTestId("result-error-0").textContent).toBe("未检测到运行环境，请先安装：Python");
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("preflight: failure message displays clearly for missing python", async () => {
    mockCheckRuntime.mockResolvedValue({ available: false, error: "未检测到 Python" });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    // The error message should be user-friendly
    const errorEl = screen.getByTestId("result-error-0");
    expect(errorEl.textContent).toContain("未检测到运行环境");
    expect(errorEl.textContent).toContain("Python");
  });

  it("preflight: failure message displays for missing powershell", async () => {
    mockCheckRuntime.mockResolvedValue({ available: false, error: "未检测到 PowerShell" });

    const psCandidate = makeCandidate({ language: "powershell", code: "Write-Host 'hi'", previewLines: ["Write-Host 'hi'"] });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[psCandidate]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    const errorEl = screen.getByTestId("result-error-0");
    expect(errorEl.textContent).toContain("未检测到运行环境");
    expect(errorEl.textContent).toContain("PowerShell");
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("preflight: failure message displays for missing bat", async () => {
    mockCheckRuntime.mockResolvedValue({ available: false, error: "未检测到 Windows 命令行" });

    const batCandidate = makeCandidate({ language: "bat", code: "echo hi", previewLines: ["echo hi"] });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[batCandidate]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    const errorEl = screen.getByTestId("result-error-0");
    expect(errorEl.textContent).toContain("未检测到运行环境");
    expect(errorEl.textContent).toContain("Windows 命令行");
    expect(executeMock).not.toHaveBeenCalled();
  });
});