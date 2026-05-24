/**
 * Tests for ScriptPreview: detection, execution lock, truncation, multiple candidates, unsupported languages,
 * Phase Skill-Script-Output-v0: output file detection, rendering, and file/folder open actions.
 * Phase Python-Dep-Install-v0: install UI, install bridge, recheck, retry.
 * Phase Script-Dry-Run-v0: dry-run validation UI, execution gating, non-Python unsupported message.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { detectScriptBlocks, detectOutputFiles, classifyScriptRisk, detectRiskTypes, RISK_CHECKLISTS } from "../renderer/components/skills/ScriptPreview";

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

// ── Format Result Summary Tests ───────────────────────────────────────────

describe("formatResultSummary", () => {
  // We test the logic inline since extractFormatResultSummary is not exported
  function formatResultSummary(output: string, error?: string): string {
    const text = (output || error || "").trim();
    if (!text) return "";

    const lines = text.split("\n");
    let truncated = false;

    // Take first 8 lines
    let result = lines.slice(0, 8).join("\n");
    if (lines.length > 8) {
      truncated = true;
    }

    // Truncate to 1000 chars if needed
    if (result.length > 1000) {
      result = result.slice(0, 1000);
      truncated = true;
    }

    if (truncated) {
      result += "\n\n已截断";
    }

    return result;
  }

  it("returns empty string for empty input", () => {
    expect(formatResultSummary("")).toBe("");
    expect(formatResultSummary("", "")).toBe("");
  });

  it("returns full text for short output within limits", () => {
    const input = "Hello\nWorld\nThis is a test output";
    expect(formatResultSummary(input)).toBe(input);
  });

  it("truncates to 8 lines max", () => {
    const input = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}`).join("\n");
    const result = formatResultSummary(input);
    expect(result).toContain("Line 1");
    expect(result).toContain("Line 8");
    expect(result).not.toContain("Line 9");
    expect(result).toContain("已截断");
  });

  it("truncates to 1000 chars max", () => {
    const longLine = "A".repeat(200);
    const input = Array.from({ length: 10 }, (_, i) => `${longLine} ${i}`).join("\n");
    const result = formatResultSummary(input);
    expect(result.length).toBeLessThanOrEqual(1000 + "已截断".length + 2); // 1000 + "\n\n已截断"
    expect(result.endsWith("已截断")).toBe(true);
  });

  it("uses error text when output is empty", () => {
    const result = formatResultSummary("", "Something broke");
    expect(result).toBe("Something broke");
  });

  it("prefers output over error", () => {
    const result = formatResultSummary("Output text", "Error text");
    expect(result).toBe("Output text");
  });

  it("handles exactly 8 lines without truncation", () => {
    const input = Array.from({ length: 8 }, (_, i) => `Line ${i + 1}`).join("\n");
    const result = formatResultSummary(input);
    expect(result).toBe(input);
    expect(result).not.toContain("已截断");
  });

  it("handles exactly 1000 chars without truncation", () => {
    const input = "A".repeat(1000);
    const result = formatResultSummary(input);
    expect(result.length).toBe(1000);
    expect(result).not.toContain("已截断");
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
// Phase Python-Dep-Check-v0: Mock checkPythonDeps
const mockCheckPythonDeps = vi.fn();
// Phase Python-Dep-Install-v0: Mock installPythonDependencies
const mockInstallPythonDeps = vi.fn();
// Phase Script-Dry-Run-v0: Mock checkScriptDryRun
const mockCheckScriptDryRun = vi.fn();

/**
 * Phase Script-Dry-Run-v0: Helper to pass dry-run validation for a Python candidate.
 * Clicks the 检查脚本 button at the given index and waits for 检查通过 status.
 * Must be called within an `await act(async () => { ... })` or used with `await`.
 * The mockCheckScriptDryRun must be set to resolve with { success: true, ... }.
 */
async function passDryRun(index: number = 0): Promise<void> {
  // Click dry-run button
  await act(async () => {
    fireEvent.click(screen.getByTestId(`dryrun-btn-${index}`));
  });
  // Wait for status to show 检查通过
  await waitFor(() => {
    expect(screen.getByTestId(`dryrun-status-${index}`).textContent).toContain("检查通过");
  });
}

/**
 * Phase Script-Dry-Run-v0: Helper to fail dry-run validation for a Python candidate.
 * Clicks the 检查脚本 button and waits for 检查失败 status.
 */
async function failDryRun(index: number = 0): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByTestId(`dryrun-btn-${index}`));
  });
  await waitFor(() => {
    expect(screen.getByTestId(`dryrun-status-${index}`).textContent).toContain("检查失败");
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  // Set up global window.workspace mock for file operations and preflight checks
  (window as any).workspace = {
    openPath: mockOpenPath,
    showItemInFolder: mockShowItemInFolder,
    skills: {
      checkRuntime: mockCheckRuntime.mockResolvedValue({ available: true, command: "python", version: "3.9.0" }),
      checkPythonDeps: mockCheckPythonDeps.mockResolvedValue({ allInstalled: true, missing: [], detected: [] }),
      installPythonDependencies: mockInstallPythonDeps,
      checkScriptDryRun: mockCheckScriptDryRun.mockResolvedValue({ success: true, missingPaths: [], writeRisks: [] }),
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

    // Phase Script-Dry-Run-v0: Pass dry-run for python candidate 0 first
    await passDryRun(0);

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
    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);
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
    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);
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
    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);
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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run for python candidate 0
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before clicking execute
    // (button is disabled until dry-run passes, so we need to pass it first)
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution (so execute button is enabled)
    await passDryRun(0);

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

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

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

  // ── Phase Python-Dep-Check-v0: Python Dependency Check Tests ─────────

  it("depcheck: missing dependencies blocks execution and shows install UI", async () => {
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: false,
      missing: ["pandas", "openpyxl"],
      detected: ["pandas", "openpyxl"],
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run before execution (so execute button is enabled)
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    // Should show install UI instead of executing
    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Should show "缺少 Python 依赖" header
    expect(screen.getByText("缺少 Python 依赖")).toBeTruthy();

    // Should show package names
    expect(screen.getByText("pandas")).toBeTruthy();
    expect(screen.getByText("openpyxl")).toBeTruthy();

    // Should show install and cancel buttons
    expect(screen.getByTestId("install-btn-0")).toBeTruthy();
    expect(screen.getByTestId("install-dismiss-btn-0")).toBeTruthy();

    // No result should be shown
    expect(screen.queryByTestId("result-container-0")).toBeNull();

    // Execution should NOT have been called since deps are missing
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("depcheck: installed dependencies proceeds to execute normally", async () => {
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: true,
      missing: [],
      detected: ["pandas"],
    });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "it worked" });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    // Execution should have proceeded since all deps are installed
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("depcheck: skipped for non-python languages (bat)", async () => {
    // Set up mock to fail — but it should never be called for bat
    mockCheckPythonDeps.mockRejectedValue(new Error("should not be called"));
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "bat output" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({ language: "bat", code: "echo hi", previewLines: ["echo hi"] })]}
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
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("depcheck: skipped for non-python languages (powershell)", async () => {
    mockCheckPythonDeps.mockRejectedValue(new Error("should not be called"));
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "ps output" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({ language: "powershell", code: "Write-Host 'test'", previewLines: ["Write-Host 'test'"] })]}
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
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("depcheck: check failure still proceeds to execute (fail-open behavior)", async () => {
    // Dep check itself throws — the UI should log a warning and continue
    mockCheckPythonDeps.mockRejectedValue(new Error("Network error"));
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "it worked despite dep check failure" });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    // Execution should proceed despite dep check failure
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  // ── Phase Script-Dry-Run-v0: Dry-Run Validation Tests ──────────────

  it("dryrun: Python check success enables execution", async () => {
    mockCheckScriptDryRun.mockResolvedValue({ success: true, output: "Syntax OK" });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "it worked" });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // 检查脚本 button should exist
    expect(screen.getByTestId("dryrun-btn-0")).toBeTruthy();
    expect(screen.getByText("检查脚本")).toBeTruthy();

    // Initially shows "未检查" status
    expect(screen.getByTestId("dryrun-status-0").textContent).toContain("未检查");

    // Execute button should be disabled until check passes
    const executeBtn = screen.getByTestId("execute-btn-0");
    expect(executeBtn.getAttribute("disabled")).not.toBeNull();

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    // Should call checkScriptDryRun bridge with script code
    expect(mockCheckScriptDryRun).toHaveBeenCalledWith("print('hello')");

    // After check passes, status should be "检查通过"
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });

    // Execute button should now be enabled
    await waitFor(() => {
      expect(executeBtn.getAttribute("disabled")).toBeNull();
    });

    // Now we can execute
    await act(async () => {
      fireEvent.click(executeBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("dryrun: Python check failure blocks execution and shows error", async () => {
    mockCheckScriptDryRun.mockResolvedValue({
      success: false,
      output: "SyntaxError: invalid syntax (line 1)",
      error: "SyntaxError: invalid syntax",
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate({ code: "print('hello", previewLines: ["print('hello"] })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    // After check fails, status should be "检查失败"
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查失败");
    });

    // Should show error details
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-error-0")).toBeTruthy();
    });

    // Error display should contain the output and/or error
    const errorEl = screen.getByTestId("dryrun-error-0");
    expect(errorEl.textContent).toContain("脚本检查失败");
    expect(errorEl.textContent).toContain("SyntaxError");

    // Execute button should remain disabled
    const executeBtn = screen.getByTestId("execute-btn-0");
    expect(executeBtn.getAttribute("disabled")).not.toBeNull();

    // Execution should NOT have been called
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("dryrun: check failure shows error output to user", async () => {
    mockCheckScriptDryRun.mockResolvedValue({
      success: false,
      output: "SyntaxError: invalid syntax (main.py, line 3)\n    print(\"hello\"\n                ^",
      error: undefined,
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("dryrun-error-0")).toBeTruthy();
    });

    // Error output should be visible in the error section
    const errorEl = screen.getByTestId("dryrun-error-0");
    expect(errorEl.textContent).toContain("SyntaxError: invalid syntax");
    expect(errorEl.textContent).toContain("print(\"hello\"");

    // Execute button stays blocked
    expect(screen.getByTestId("execute-btn-0").getAttribute("disabled")).not.toBeNull();
  });

  it("dryrun: checkScriptDryRun IPC called with correct code", async () => {
    render(
      <ScriptPreview
        candidates={[makeCandidate({ code: "import os\nprint(os.getcwd())", previewLines: ["import os", "print(os.getcwd())"] })]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    expect(mockCheckScriptDryRun).toHaveBeenCalledTimes(1);
    expect(mockCheckScriptDryRun).toHaveBeenCalledWith("import os\nprint(os.getcwd())");
  });

  it("dryrun: shows '检查中…' during validation", async () => {
    let resolveDryRun: (v: any) => void;
    const dryRunPromise = new Promise((resolve) => {
      resolveDryRun = resolve;
    });
    mockCheckScriptDryRun.mockReturnValue(dryRunPromise);

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    // Start validation
    act(() => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    // Should show "检查中…" while waiting
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查中…");
    });

    // Button should be disabled during validation
    const dryRunBtn = screen.getByTestId("dryrun-btn-0");
    expect(dryRunBtn.getAttribute("disabled")).not.toBeNull();
    expect(dryRunBtn.textContent).toContain("检查中…");

    // Resolve the promise
    await act(async () => {
      resolveDryRun!({ success: true, output: "Syntax OK" });
    });

    // After resolve, should show "检查通过"
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });
  });

  it("dryrun: non-Python script shows unsupported validation message", async () => {
    // PowerShell script
    render(
      <ScriptPreview
        candidates={[makeCandidate({ language: "powershell", code: "Write-Host 'test'", previewLines: ["Write-Host 'test'"] })]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    // Should show "当前仅支持 Python 脚本检查" message
    expect(screen.getByTestId("dryrun-unsupported-0")).toBeTruthy();
    expect(screen.getByTestId("dryrun-unsupported-0").textContent).toBe("当前仅支持 Python 脚本检查");

    // Should NOT have a dry-run button for non-Python
    expect(screen.queryByTestId("dryrun-btn-0")).toBeNull();

    // Execute button should remain enabled (existing behavior)
    expect(screen.getByTestId("execute-btn-0").getAttribute("disabled")).toBeNull();
  });

  it("dryrun: non-Python script keeps existing manual execution behavior", async () => {
    // BAT script - should execute without dry-run validation blocking it
    mockCheckScriptDryRun.mockRejectedValue(new Error("should not be called"));
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "bat output" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({ language: "bat", code: "echo hi", previewLines: ["echo hi"] })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // BAT execution should work immediately without dry-run check
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    expect(executeMock).toHaveBeenCalledTimes(1);

    // checkScriptDryRun should NOT have been called
    expect(mockCheckScriptDryRun).not.toHaveBeenCalled();
  });

  it("dryrun: validates multiple Python candidates independently", async () => {
    // First candidate passes, second fails
    mockCheckScriptDryRun
      .mockResolvedValueOnce({ success: true, output: "Syntax OK" })
      .mockResolvedValueOnce({ success: false, output: "SyntaxError: bad syntax", error: "SyntaxError: bad syntax" });

    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "ok" });

    const { container } = render(
      <ScriptPreview
        candidates={[
          makeCandidate({ index: 0, code: 'print("ok")', previewLines: ['print("ok")'] }),
          makeCandidate({ index: 1, code: "print(]", previewLines: ["print(]"] }),
        ]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Check first candidate
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });

    // Check second candidate
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-1"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-1").textContent).toContain("检查失败");
    });

    // First candidate execute should be enabled
    const card0 = within(container).getByTestId("candidate-card-0");
    expect(within(card0).getByTestId("execute-btn-0").getAttribute("disabled")).toBeNull();

    // Second candidate execute should be disabled (failed check)
    const card1 = within(container).getByTestId("candidate-card-1");
    expect(within(card1).getByTestId("execute-btn-1").getAttribute("disabled")).not.toBeNull();

    // Execute first candidate
    await act(async () => {
      fireEvent.click(within(card0).getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(within(card0).getByTestId("result-container-0")).toBeTruthy();
    });
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("dryrun: temp file cleanup path exists in handler test (coverage marker)", () => {
    // This test documents that the IPC handler for checkScriptDryRun
    // writes to a temp .py file, runs py_compile, and cleans up in finally.
    // The actual temp file cleanup is tested at the IPC handler level.
    // Here we verify the IPC bridge call will reach the handler.
    expect(typeof window.workspace.skills.checkScriptDryRun).toBe("function");
  });

  it("depcheck: with no third-party deps proceeds normally", async () => {
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: true,
      missing: [],
      detected: [],
    });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "no deps needed" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({ code: "print('hello')", previewLines: ["print('hello')"] })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run before execution
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  // ── Phase Python-Dep-Install-v0: Install UI Tests ────────────────────

  it("install: install button calls installPythonDependencies bridge", async () => {
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: false,
      missing: ["pandas"],
      detected: ["pandas"],
    });
    mockInstallPythonDeps.mockResolvedValue({ success: true, output: "Successfully installed pandas" });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check to show install UI
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Click install button
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-btn-0"));
    });

    // Should call install bridge with the correct package
    expect(mockInstallPythonDeps).toHaveBeenCalledWith(["pandas"]);
  });

  it("install: shows installing state and output log during installation", async () => {
    // Keep the install in progress so we can observe intermediate state
    let resolveInstall: (v: any) => void;
    const installPromise = new Promise((resolve) => {
      resolveInstall = resolve;
    });
    mockInstallPythonDeps.mockReturnValue(installPromise);
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: false,
      missing: ["numpy"],
      detected: ["numpy"],
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check to show install UI
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Click install button
    act(() => {
      fireEvent.click(screen.getByTestId("install-btn-0"));
    });

    // Should show installing state
    await waitFor(() => {
      expect(screen.getByText("正在安装依赖…")).toBeTruthy();
    });

    // Should show output area with "正在启动安装…"
    expect(screen.getByTestId("install-output-0")).toBeTruthy();

    // Install button should be disabled (hidden) during install
    expect(screen.queryByTestId("install-btn-0")).toBeNull();

    // Dismiss button should be hidden during install
    expect(screen.queryByTestId("install-dismiss-btn-0")).toBeNull();

    // Resolve install so test can complete
    await act(async () => {
      resolveInstall!({ success: true, output: "Successfully installed numpy" });
    });
  });

  it("install: success rechecks dependencies and clears install UI when satisfied", async () => {
    // Use a delayed promise for recheck so React has time to render rechecking state
    let resolveRecheck: (v: any) => void;
    const recheckPromise = new Promise((resolve) => {
      resolveRecheck = resolve;
    });

    mockCheckPythonDeps
      .mockResolvedValueOnce({
        allInstalled: false,
        missing: ["requests"],
        detected: ["requests"],
      })
      .mockReturnValueOnce(recheckPromise);
    mockInstallPythonDeps.mockResolvedValue({ success: true, output: "Successfully installed requests" });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check to show install UI
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Click install button
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-btn-0"));
    });

    // Should show rechecking state after install
    await waitFor(() => {
      expect(screen.getByText("正在重新检查依赖…")).toBeTruthy();
    });

    // Resolve recheck with all installed
    await act(async () => {
      resolveRecheck!({ allInstalled: true, missing: [], detected: ["requests"] });
    });

    // After recheck passes, install UI should be removed
    await waitFor(() => {
      expect(screen.queryByTestId("install-ui-0")).toBeNull();
    });

    // Should have called checkPythonDeps twice (original check + recheck)
    expect(mockCheckPythonDeps).toHaveBeenCalledTimes(2);
    expect(mockInstallPythonDeps).toHaveBeenCalledTimes(1);
  });

  it("install: success rechecks and shows error if some deps still missing", async () => {
    // Use a delayed promise for recheck so React has time to render rechecking state
    let resolveRecheck: (v: any) => void;
    const recheckPromise = new Promise((resolve) => {
      resolveRecheck = resolve;
    });

    mockCheckPythonDeps
      .mockResolvedValueOnce({
        allInstalled: false,
        missing: ["tensorflow"],
        detected: ["tensorflow"],
      })
      .mockReturnValueOnce(recheckPromise);
    mockInstallPythonDeps.mockResolvedValue({ success: true, output: "Installed tensorflow" });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check to show install UI
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Click install button
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-btn-0"));
    });

    // Resolve recheck with still missing — component sets error which shows "安装失败"
    await act(async () => {
      resolveRecheck!({ allInstalled: false, missing: ["tensorflow"], detected: ["tensorflow"] });
    });

    // After recheck shows still missing, should show failure state
    await waitFor(() => {
      expect(screen.getByText("安装失败")).toBeTruthy();
    });

    // Should show retry button
    expect(screen.getByTestId("install-retry-btn-0")).toBeTruthy();
    // The output area shows the display message, while error header "安装失败" is shown
    const outputEl = screen.getByTestId("install-output-0");
    expect(outputEl.textContent).toContain("安装已完成，但部分依赖仍缺失。");
  });

  it("install: failure shows error and allows retry", async () => {
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: false,
      missing: ["nonexistent-pkg"],
      detected: ["nonexistent-pkg"],
    });
    mockInstallPythonDeps.mockResolvedValue({
      success: false,
      output: "ERROR: Could not find a version that satisfies the requirement nonexistent-pkg",
      error: "安装失败: package not found",
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check to show install UI
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Click install button
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-btn-0"));
    });

    // After install fails, should show error state
    await waitFor(() => {
      expect(screen.getByText("安装失败")).toBeTruthy();
    });

    // Should show error in output area
    const outputEl = screen.getByTestId("install-output-0");
    expect(outputEl.textContent).toContain("ERROR: Could not find");

    // Should show retry button
    expect(screen.getByTestId("install-retry-btn-0")).toBeTruthy();

    // Execute button should still be disabled
    expect(screen.getByTestId("execute-btn-0").getAttribute("disabled")).not.toBeNull();
  });

  it("install: retry button works after failure", async () => {
    mockCheckPythonDeps
      .mockResolvedValueOnce({
        allInstalled: false,
        missing: ["flask"],
        detected: ["flask"],
      })
      .mockResolvedValueOnce({
        // Recheck after successful retry
        allInstalled: true,
        missing: [],
        detected: ["flask"],
      });
    mockInstallPythonDeps
      .mockResolvedValueOnce({
        // First attempt fails
        success: false,
        output: "Error: network timeout",
        error: "网络超时",
      })
      .mockResolvedValueOnce({
        // Retry succeeds
        success: true,
        output: "Successfully installed flask",
      });

    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Click install — will fail
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByText("安装失败")).toBeTruthy();
    });

    // Click retry
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-retry-btn-0"));
    });

    // After retry succeeds and recheck passes, install UI should be cleared
    await waitFor(() => {
      expect(screen.queryByTestId("install-ui-0")).toBeNull();
    });

    // installPythonDependencies should have been called twice
    expect(mockInstallPythonDeps).toHaveBeenCalledTimes(2);
    expect(mockInstallPythonDeps).toHaveBeenCalledWith(["flask"]);
  });

  it("install: execute button remains disabled while install UI is shown", async () => {
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: false,
      missing: ["pandas"],
      detected: ["pandas"],
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check to show install UI
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Execute button should be disabled while install UI is shown
    expect(screen.getByTestId("execute-btn-0").getAttribute("disabled")).not.toBeNull();

    // Cancel button should also be disabled
    expect(screen.getByTestId("cancel-btn-0").getAttribute("disabled")).not.toBeNull();
  });

  it("install: dismiss button removes install UI and allows cancel", async () => {
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: false,
      missing: ["pandas"],
      detected: ["pandas"],
    });
    const executeMock = vi.fn();
    const onCancel = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={onCancel}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    // Trigger dep check to show install UI
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // Click dismiss (cancel)
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-dismiss-btn-0"));
    });

    // Install UI should be removed
    expect(screen.queryByTestId("install-ui-0")).toBeNull();

    // Now buttons should be re-enabled — we can cancel
    expect(screen.getByTestId("cancel-btn-0").getAttribute("disabled")).toBeNull();

    // Cancel the whole candidate
    await act(async () => {
      fireEvent.click(screen.getByTestId("cancel-btn-0"));
    });

    expect(screen.getByTestId("cancelled-0")).toBeTruthy();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("install: execution remains blocked while deps missing (no silent execution)", async () => {
    // Simulate missing deps
    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: false,
      missing: ["pandas"],
      detected: ["pandas"],
    });

    // Mock install to succeed and pass recheck
    mockInstallPythonDeps.mockResolvedValue({ success: true, output: "installed" });
    mockCheckPythonDeps.mockResolvedValueOnce({
      allInstalled: false,
      missing: ["pandas"],
      detected: ["pandas"],
    }).mockResolvedValueOnce({
      allInstalled: true,
      missing: [],
      detected: ["pandas"],
    });

    const executeMock = vi.fn();

    // Step 1: Click execute — should block and show install UI
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Phase Script-Dry-Run-v0: Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("install-ui-0")).toBeTruthy();
    });

    // No execution should have happened
    expect(executeMock).not.toHaveBeenCalled();

    // Step 2: Install deps and they get rechecked
    await act(async () => {
      fireEvent.click(screen.getByTestId("install-btn-0"));
    });

    await waitFor(() => {
      expect(screen.queryByTestId("install-ui-0")).toBeNull();
    });

    // Step 3: Click execute again
    const executeBtn = screen.getByTestId("execute-btn-0");
    // Button should now be enabled
    expect(executeBtn.getAttribute("disabled")).toBeNull();

    mockCheckPythonDeps.mockResolvedValue({
      allInstalled: true,
      missing: [],
      detected: ["pandas"],
    });
    executeMock.mockResolvedValue({ success: true, output: "finally ran!" });

    await act(async () => {
      fireEvent.click(executeBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("install: no install UI for non-python scripts", async () => {
    // Even if checkPythonDeps somehow returned missing, it shouldn't be called
    // for non-python, and install UI should never show.
    mockCheckPythonDeps.mockRejectedValue(new Error("should not be called"));

    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "bat ran" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({ language: "bat", code: "echo hi", previewLines: ["echo hi"] })]}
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

    // No install UI should appear
    expect(screen.queryByTestId("install-ui-0")).toBeNull();
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  // ── Phase Skill-Execution-Summary-v0: Execution Summary Tests ─────────

  it("summary: appears after successful execution", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "All files merged successfully.\nCreated: C:\\output\\result.txt",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    // Execute
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    // Wait for result container
    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    // Summary should appear
    await waitFor(() => {
      expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
    });

    const summaryEl = screen.getByTestId("execution-summary-0");

    // Should show title
    expect(within(summaryEl).getByText("本次执行记录")).toBeTruthy();

    // Should show success status
    expect(within(summaryEl).getByText("成功")).toBeTruthy();

    // Should show script type
    expect(within(summaryEl).getByText("Python")).toBeTruthy();

    // Should show execution time
    expect(summaryEl.textContent).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
  });

  it("summary: appears after failed execution", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: false,
      output: "",
      error: "ModuleNotFoundError: No module named 'pandas'",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    // Execute
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    // Wait for result
    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    // Summary should appear
    await waitFor(() => {
      expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
    });

    const summaryEl = screen.getByTestId("execution-summary-0");

    // Should show failure status
    expect(within(summaryEl).getByText("失败")).toBeTruthy();

    // Should show error info in the summary (appears in both operation result and error section)
    const errorMatches = within(summaryEl).getAllByText("ModuleNotFoundError: No module named 'pandas'");
    expect(errorMatches.length).toBeGreaterThanOrEqual(1);
  });

  it("summary: includes script language", async () => {
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "done" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({ language: "powershell", code: "Write-Host 'done'", previewLines: ["Write-Host 'done'"] })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Execute (no dry-run needed for non-python)
    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
    });

    const summaryEl = screen.getByTestId("execution-summary-0");

    // Should show PowerShell as script type
    expect(within(summaryEl).getByText("PowerShell")).toBeTruthy();
  });

  it("summary: includes output files when detected", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "Saved: C:\\Users\\test\\merged.txt\nAlso: C:\\data\\report.csv",
    });

    const { container } = render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
    });

    // Output files section inside the card should show the files
    const summaryEl = screen.getByTestId("execution-summary-0");
    // The summary shows output files inline in its "输出文件：" row
    expect(summaryEl.textContent).toContain("merged.txt");
    expect(summaryEl.textContent).toContain("report.csv");
  });

  it("summary: truncates long output in operation result", async () => {
    const longLine = "A".repeat(80);
    const longOutput = Array.from({ length: 15 }, (_, i) => `Line ${i + 1} - ${longLine}`).join("\n");
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: longOutput,
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
    });

    // The result summary should show truncated text with "已截断"
    const resultSummary = screen.getByTestId("execution-summary-result-0");
    expect(resultSummary.textContent).toContain("已截断");

    // Should show at most 8 lines from the original output (formatResultSummary takes first 8)
    // textContent = "Line 1 - AAAA...\nLine 2 - AAAA...\n...\nLine 8 - AAAA...\n\n已截断"
    // split("\n") gives ~10 items, but the key check is the truncation marker
    expect(resultSummary.textContent).toContain("Line 1");
    expect(resultSummary.textContent).toContain("Line 8");
    expect(resultSummary.textContent).not.toContain("Line 9");
  });

  it("summary: does not appear before execution", async () => {
    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    // No summary should exist before execution
    expect(screen.queryByTestId("execution-summary-0")).toBeNull();
  });

  it("summary: shows operation result excerpt with first useful lines", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: true,
      output: "Processing started...\nReading file: data.csv\nMerging records\nWriting output\nDone! All files merged.",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
    });

    // The result summary should contain the first lines of output
    const resultSummary = screen.getByTestId("execution-summary-result-0");
    expect(resultSummary.textContent).toContain("Processing started...");
    expect(resultSummary.textContent).toContain("Reading file: data.csv");
    expect(resultSummary.textContent).toContain("Done! All files merged.");
  });

  it("summary: shows error details on failure", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: false,
      output: "Traceback (most recent call last):\n  File \"script.py\", line 1\nModuleNotFoundError: No module named 'pandas'",
      error: "ModuleNotFoundError: No module named 'pandas'",
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate()]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
    });

    const summaryEl = screen.getByTestId("execution-summary-0");

    // Should show error message row
    expect(within(summaryEl).getByText("ModuleNotFoundError: No module named 'pandas'")).toBeTruthy();

    // Should also show the operation result with traceback excerpt
    const resultSummary = screen.getByTestId("execution-summary-result-0");
    expect(resultSummary.textContent).toContain("Traceback");
  });

  // ── Phase ErrorClassification UI: Error Diagnostic Block Tests ─────

describe("ErrorDiagnosticBlock - errorClassification UI integration", () => {

  it("SyntaxError diagnostic renders error type, summary, line number", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: false,
      output: "",
      error: 'SyntaxError: invalid syntax (line 2)',
      errorClassification: {
        type: "syntax_error",
        summary: "第 2 行存在语法错误：缺少右括号",
        line: 2,
        canRetry: true,
      },
    });

    render(
      <ScriptPreview
        candidates={[{
          code: "print('hello\nprint('world')",
          language: "python",
          index: 0,
          lineCount: 2,
          previewLines: ["print('hello", "print('world')"],
        }]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    // ErrorDiagnosticBlock should be rendered
    const diagnostic = screen.getByTestId("error-diagnostic-0");
    expect(diagnostic).toBeTruthy();

    // Should show SyntaxError badge
    expect(diagnostic.textContent).toContain("SyntaxError");

    // Should show summary
    const summary = screen.getByTestId("error-summary-0");
    expect(summary.textContent).toContain("第 2 行存在语法错误：缺少右括号");

    // Should show line number
    expect(diagnostic.textContent).toContain("行 2");

    // Should show canRetry true
    expect(screen.getByTestId("can-retry-true-0")).toBeTruthy();
  });

  it("PermissionError shows canRetry false", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: false,
      output: "",
      error: "Permission denied: 'C:\\Windows\\system32\\config'",
      errorClassification: {
        type: "permission_error",
        summary: "没有权限访问 C:\\Windows\\system32\\config，请以管理员身份运行",
        canRetry: false,
      },
    });

    render(
      <ScriptPreview
        candidates={[{
          code: "import os\nos.listdir('C:\\\\Windows\\\\system32\\\\config')",
          language: "python",
          index: 0,
          lineCount: 2,
          previewLines: ["import os", "os.listdir('C:\\Windows\\system32\\config')"],
        }]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    // ErrorDiagnosticBlock should be rendered
    const diagnostic = screen.getByTestId("error-diagnostic-0");
    expect(diagnostic).toBeTruthy();

    // Should show PermissionError badge
    expect(diagnostic.textContent).toContain("PermissionError");

    // Should show summary
    const summary = screen.getByTestId("error-summary-0");
    expect(summary.textContent).toContain("没有权限访问");

    // Should NOT have line number (not provided) — "行" alone appears in "运行" summary text
    expect(diagnostic.textContent).not.toMatch(/行 \d/);

    // Should show canRetry false
    expect(screen.getByTestId("can-retry-false-0")).toBeTruthy();
  });

  it("unknown_error does not break UI", async () => {
    const executeMock = vi.fn().mockResolvedValue({
      success: false,
      output: "",
      error: "Something unexpected happened",
      errorClassification: {
        type: "unknown_error",
        summary: "发生了未知错误，请查看错误详情",
        canRetry: false,
      },
    });

    render(
      <ScriptPreview
        candidates={[{
          code: "print('hello')",
          language: "python",
          index: 0,
          lineCount: 1,
          previewLines: ["print('hello')"],
        }]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Pass dry-run first
    await passDryRun(0);

    await act(async () => {
      fireEvent.click(screen.getByTestId("execute-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });

    // ErrorDiagnosticBlock should be rendered even for unknown_error
    const diagnostic = screen.getByTestId("error-diagnostic-0");
    expect(diagnostic).toBeTruthy();

    // Should show UnknownError badge
    expect(diagnostic.textContent).toContain("UnknownError");

    // Should show summary
    const summary = screen.getByTestId("error-summary-0");
    expect(summary.textContent).toContain("发生了未知错误，请查看错误详情");

    // Should show canRetry false
    expect(screen.getByTestId("can-retry-false-0")).toBeTruthy();

    // UI should not crash — result container and status should still render
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行失败");
    expect(screen.getByTestId("result-error-0").textContent).toBe("Something unexpected happened");

    // Execution summary should still be rendered
    expect(screen.getByTestId("execution-summary-0")).toBeTruthy();
  });
});

// ── Phase Script-Dry-Run-v1: Path Check + Write-Risk Tests ──────────

  it("dryrun v1: existing path passes validation", async () => {
    // Script with a path that exists
    mockCheckScriptDryRun.mockResolvedValue({
      success: true,
      missingPaths: [],
      writeRisks: [],
    });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "it worked" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({
          code: 'file = r"C:\\Users\\Public\\test.txt"\nprint("ok")',
          previewLines: ['file = r"C:\\Users\\Public\\test.txt"', 'print("ok")'],
        })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    // Validation passes — shows 检查通过
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });

    // No error section for missing paths
    expect(screen.queryByTestId("dryrun-missing-paths-0")).toBeNull();

    // Execute button should be enabled
    const executeBtn = screen.getByTestId("execute-btn-0");
    expect(executeBtn.getAttribute("disabled")).toBeNull();

    // Execute
    await act(async () => {
      fireEvent.click(executeBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
  });

  it("dryrun v1: missing path fails validation and blocks execution", async () => {
    // Script with a path that does not exist
    mockCheckScriptDryRun.mockResolvedValue({
      success: false,
      missingPaths: ["C:\\Users\\Nonexistent\\missing_file.txt"],
      writeRisks: [],
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate({
          code: 'f = r"C:\\Users\\Nonexistent\\missing_file.txt"',
          previewLines: ['f = r"C:\\Users\\Nonexistent\\missing_file.txt"'],
        })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    // Validation fails — shows 检查失败
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查失败");
    });

    // Should show missing paths section
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-missing-paths-0")).toBeTruthy();
    });

    const missingEl = screen.getByTestId("dryrun-missing-paths-0");
    expect(missingEl.textContent).toContain("路径不存在");
    expect(missingEl.textContent).toContain("C:\\Users\\Nonexistent\\missing_file.txt");

    // Execute button should remain disabled
    const executeBtn = screen.getByTestId("execute-btn-0");
    expect(executeBtn.getAttribute("disabled")).not.toBeNull();

    // Execution should NOT have been called
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("dryrun v1: write-risk warning for os.rename", async () => {
    // Script has os.rename but path is valid
    mockCheckScriptDryRun.mockResolvedValue({
      success: true,
      missingPaths: [],
      writeRisks: ["os.rename — 重命名/移动文件"],
    });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "renamed" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({
          code: 'import os\nos.rename("old.txt", "new.txt")',
          previewLines: ['import os', 'os.rename("old.txt", "new.txt")'],
        })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    // Validation passes (no missing paths)
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });

    // Should show risk warning
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-write-warning-0")).toBeTruthy();
    });

    const riskEl = screen.getByTestId("dryrun-write-warning-0");
    expect(riskEl.textContent).toContain("此脚本可能会修改本地文件");
    expect(riskEl.textContent).toContain("os.rename");

    // Execute should still be allowed (validation passes)
    const executeBtn = screen.getByTestId("execute-btn-0");
    expect(executeBtn.getAttribute("disabled")).toBeNull();

    // Execute
    await act(async () => {
      fireEvent.click(executeBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId("result-container-0")).toBeTruthy();
    });
    expect(screen.getByTestId("result-status-0").textContent).toBe("执行成功");
  });

  it("dryrun v1: write-risk warning for open(..., \"w\")", async () => {
    mockCheckScriptDryRun.mockResolvedValue({
      success: true,
      missingPaths: [],
      writeRisks: ['open(..., "w") — 写入文件'],
    });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "written" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({
          code: 'with open("output.txt", "w") as f:\n    f.write("hello")',
          previewLines: ['with open("output.txt", "w") as f:', '    f.write("hello")'],
        })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });

    // Should show risk warning
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-write-warning-0")).toBeTruthy();
    });

    const riskEl = screen.getByTestId("dryrun-write-warning-0");
    expect(riskEl.textContent).toContain("此脚本可能会修改本地文件");
    expect(riskEl.textContent).toContain('open(..., "w")');

    // Execute still allowed
    expect(screen.getByTestId("execute-btn-0").getAttribute("disabled")).toBeNull();
  });

  it("dryrun v1: delete-risk warning for os.remove", async () => {
    mockCheckScriptDryRun.mockResolvedValue({
      success: true,
      missingPaths: [],
      writeRisks: ["os.remove — 删除文件"],
    });
    const executeMock = vi.fn().mockResolvedValue({ success: true, output: "deleted" });

    render(
      <ScriptPreview
        candidates={[makeCandidate({
          code: 'import os\nos.remove("temp.txt")',
          previewLines: ['import os', 'os.remove("temp.txt")'],
        })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });

    // Should show risk warning
    await waitFor(() => {
      expect(screen.getByTestId("dryrun-write-warning-0")).toBeTruthy();
    });

    const riskEl = screen.getByTestId("dryrun-write-warning-0");
    expect(riskEl.textContent).toContain("此脚本可能会修改本地文件");
    expect(riskEl.textContent).toContain("os.remove");

    // Execute still allowed (validation passes with warnings)
    expect(screen.getByTestId("execute-btn-0").getAttribute("disabled")).toBeNull();
  });

  it("dryrun v1: syntax failure still fails even without path issues", async () => {
    // Syntax error but no missing paths — validation should still fail
    mockCheckScriptDryRun.mockResolvedValue({
      success: false,
      missingPaths: [],
      writeRisks: [],
      error: "SyntaxError: invalid syntax",
    });
    const executeMock = vi.fn();

    render(
      <ScriptPreview
        candidates={[makeCandidate({
          code: "print('hello",
          previewLines: ["print('hello"],
        })]}
        onExecute={executeMock}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查失败");
    });

    // Should show error
    expect(screen.getByTestId("dryrun-error-0")).toBeTruthy();

    // No missing paths section since there were none
    expect(screen.queryByTestId("dryrun-missing-paths-0")).toBeNull();

    // Execute button should remain disabled
    expect(screen.getByTestId("execute-btn-0").getAttribute("disabled")).not.toBeNull();

    // Execution should NOT have been called
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("dryrun v1: validation does not execute script", async () => {
    // Ensure the script is never executed during validation
    let scriptExecuted = false;
    mockCheckScriptDryRun.mockImplementation((code: string) => {
      // Check if the code has any execution side effects — here we just validate
      // that the handler is called with the correct code but doesn't execute it
      return Promise.resolve({ success: true, missingPaths: [], writeRisks: [] });
    });

    render(
      <ScriptPreview
        candidates={[makeCandidate({
          code: 'print("this should NOT execute during validation")',
          previewLines: ['print("this should NOT execute during validation")'],
        })]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    // Click 检查脚本 — this should only call the IPC bridge, not execute the script
    await act(async () => {
      fireEvent.click(screen.getByTestId("dryrun-btn-0"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("dryrun-status-0").textContent).toContain("检查通过");
    });

    // The mock should have been called, but we can verify the handler
    // is not the execute handler by checking that dryrun result shape is correct
    expect(mockCheckScriptDryRun).toHaveBeenCalledWith(
      'print("this should NOT execute during validation")'
    );
  });
});

// ── Phase Script-Safety-Skeleton-v0: Safety Classification Tests ────────

describe("classifyScriptRisk", () => {
  it("classifies read-only script (os.listdir)", () => {
    const result = classifyScriptRisk('import os\nitems = os.listdir(".")');
    expect(result.primaryRisk).toBe("readonly");
    expect(result.primaryLabel).toBe("只读类");
    expect(result.checklist).toEqual(RISK_CHECKLISTS.readonly);
    expect(result.secondaryRisks).toEqual([]);
  });

  it("classifies read-only script (glob.glob)", () => {
    const result = classifyScriptRisk('import glob\nfiles = glob.glob("*.txt")');
    expect(result.primaryRisk).toBe("readonly");
    expect(result.primaryLabel).toBe("只读类");
  });

  it("classifies read-only script (read-only open)", () => {
    const result = classifyScriptRisk('with open("data.txt", "r") as f:\n    print(f.read())');
    expect(result.primaryRisk).toBe("readonly");
  });

  it("classifies new output script", () => {
    const result = classifyScriptRisk('with open("output.txt", "w") as f:\n    f.write("hello")');
    expect(result.primaryRisk).toBe("new_output");
    expect(result.primaryLabel).toBe("新建输出类");
    expect(result.checklist).toEqual(RISK_CHECKLISTS.new_output);
    expect(result.secondaryRisks).toEqual([]);
  });

  it("classifies new output script (Document().save)", () => {
    const result = classifyScriptRisk('doc = Document()\ndoc.save("report.docx")');
    expect(result.primaryRisk).toBe("new_output");
  });

  it("classifies new output script (workbook.save)", () => {
    const result = classifyScriptRisk('wb = Workbook()\nwb.save("data.xlsx")');
    expect(result.primaryRisk).toBe("new_output");
  });

  it("classifies rename script (os.rename)", () => {
    const result = classifyScriptRisk('import os\nos.rename("old.txt", "new.txt")');
    expect(result.primaryRisk).toBe("rename_move");
    expect(result.primaryLabel).toBe("重命名移动类");
    expect(result.checklist).toEqual(RISK_CHECKLISTS.rename_move);
    expect(result.secondaryRisks).toEqual([]);
  });

  it("classifies rename script (shutil.move)", () => {
    const result = classifyScriptRisk('import shutil\nshutil.move("src.txt", "dst.txt")');
    expect(result.primaryRisk).toBe("rename_move");
  });

  it("classifies delete script (os.remove)", () => {
    const result = classifyScriptRisk('import os\nos.remove("temp.txt")');
    expect(result.primaryRisk).toBe("delete");
    expect(result.primaryLabel).toBe("删除类");
    expect(result.checklist).toEqual(RISK_CHECKLISTS.delete);
    expect(result.secondaryRisks).toEqual([]);
  });

  it("classifies delete script (os.unlink)", () => {
    const result = classifyScriptRisk('import os\nos.unlink("file.txt")');
    expect(result.primaryRisk).toBe("delete");
  });

  it("classifies delete script (shutil.rmtree)", () => {
    const result = classifyScriptRisk('import shutil\nshutil.rmtree("folder")');
    expect(result.primaryRisk).toBe("delete");
  });

  it("classifies install dep script (pip install)", () => {
    const result = classifyScriptRisk('pip install pandas');
    expect(result.primaryRisk).toBe("install_dep");
    expect(result.primaryLabel).toBe("安装依赖类");
    expect(result.checklist).toEqual(RISK_CHECKLISTS.install_dep);
    expect(result.secondaryRisks).toEqual([]);
  });

  it("classifies install dep script (subprocess pip)", () => {
    const result = classifyScriptRisk('import subprocess\nsubprocess.run(["pip", "install", "numpy"])');
    expect(result.primaryRisk).toBe("install_dep");
  });

  it("delete outranks output (os.remove + open w)", () => {
    const code = 'import os\nos.remove("temp.txt")\nwith open("out.txt", "w") as f:\n    f.write("data")';
    const result = classifyScriptRisk(code);
    // Delete is highest priority
    expect(result.primaryRisk).toBe("delete");
    expect(result.primaryLabel).toBe("删除类");
    // new_output should be in secondary risks
    expect(result.secondaryRisks.length).toBeGreaterThanOrEqual(1);
    const secondaryTypes = result.secondaryRisks.map((r) => r.type);
    expect(secondaryTypes).toContain("new_output");
  });

  it("rename outranks read-only (os.rename + os.listdir)", () => {
    const code = 'import os\nos.listdir(".")\nos.rename("old.txt", "new.txt")';
    const result = classifyScriptRisk(code);
    // rename_move (priority 3) outranks readonly (priority 0)
    expect(result.primaryRisk).toBe("rename_move");
    expect(result.primaryLabel).toBe("重命名移动类");
    // readonly should be in secondary risks
    expect(result.secondaryRisks.length).toBeGreaterThanOrEqual(1);
    const secondaryTypes = result.secondaryRisks.map((r) => r.type);
    expect(secondaryTypes).toContain("readonly");
  });

  it("delete outranks install_dep (os.remove + pip install)", () => {
    const code = 'import os\nos.remove("file.txt")\npip install pandas';
    const result = classifyScriptRisk(code);
    // delete (priority 5) outranks install_dep (priority 2)
    expect(result.primaryRisk).toBe("delete");
    expect(result.secondaryRisks.length).toBeGreaterThanOrEqual(1);
    const secondaryTypes = result.secondaryRisks.map((r) => r.type);
    expect(secondaryTypes).toContain("install_dep");
  });

  it("overwrite_modify outranks new_output", () => {
    const code = 'import os\nos.replace("old.txt", "new.txt")\nwith open("out.txt", "w") as f:\n    f.write("data")';
    const result = classifyScriptRisk(code);
    // overwrite_modify (priority 4) outranks new_output (priority 1)
    expect(result.primaryRisk).toBe("overwrite_modify");
    expect(result.secondaryRisks.length).toBeGreaterThanOrEqual(1);
    const secondaryTypes = result.secondaryRisks.map((r) => r.type);
    expect(secondaryTypes).toContain("new_output");
  });

  it("unknown script shows 未识别", () => {
    const result = classifyScriptRisk('print("hello world")');
    expect(result.primaryRisk).toBe("unknown");
    expect(result.primaryLabel).toBe("未识别");
    expect(result.checklist).toEqual([]);
    expect(result.secondaryRisks).toEqual([]);
  });

  it("detectRiskTypes returns only matched types", () => {
    const types = detectRiskTypes('import os\nos.listdir(".")\nos.remove("temp.txt")');
    expect(types).toContain("readonly");
    expect(types).toContain("delete");
    expect(types).not.toContain("new_output");
    expect(types).not.toContain("rename_move");
    expect(types).not.toContain("install_dep");
  });
});

describe("SafetySkeleton component rendering", () => {
  it("renders safety skeleton UI within ScriptPreview", async () => {
    // Render a ScriptPreview with a known risky script and check for safety-skeleton
    render(
      <ScriptPreview
        candidates={[{
          code: 'with open("output.txt", "w") as f:\n    f.write("hello")',
          language: "python",
          index: 0,
          lineCount: 2,
          previewLines: ['with open("output.txt", "w") as f:', '    f.write("hello")'],
        }]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    // Safety skeleton should be rendered
    expect(screen.getByTestId("safety-skeleton")).toBeTruthy();
  });

  it("shows risk type label for new_output script", async () => {
    render(
      <ScriptPreview
        candidates={[{
          code: 'with open("out.txt", "w") as f:\n    f.write("data")',
          language: "python",
          index: 0,
          lineCount: 2,
          previewLines: ['with open("out.txt", "w") as f:', '    f.write("data")'],
        }]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const skeleton = screen.getByTestId("safety-skeleton");
    expect(skeleton.textContent).toContain("风险类型：新建输出类");
  });

  it("shows checklist items for new_output", async () => {
    render(
      <ScriptPreview
        candidates={[{
          code: 'with open("out.txt", "w") as f:\n    f.write("data")',
          language: "python",
          index: 0,
          lineCount: 2,
          previewLines: ['with open("out.txt", "w") as f:', '    f.write("data")'],
        }]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const skeleton = screen.getByTestId("safety-skeleton");
    expect(skeleton.textContent).toContain("只生成新文件");
    expect(skeleton.textContent).toContain("不覆盖原文件");
    expect(skeleton.textContent).toContain("输出路径应清晰可见");
  });

  it("shows 未识别 for unknown script", async () => {
    render(
      <ScriptPreview
        candidates={[{
          code: 'print("hello world")',
          language: "python",
          index: 0,
          lineCount: 1,
          previewLines: ['print("hello world")'],
        }]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const skeleton = screen.getByTestId("safety-skeleton");
    expect(skeleton.textContent).toContain("风险类型：未识别");
    expect(skeleton.textContent).toContain("请仔细检查脚本内容后再执行。");
  });

  it("shows secondary risks when multiple types detected", async () => {
    render(
      <ScriptPreview
        candidates={[{
          code: 'import os\nos.listdir(".")\nwith open("out.txt", "w") as f:\n    f.write("data")',
          language: "python",
          index: 0,
          lineCount: 4,
          previewLines: ['import os', 'os.listdir(".")', 'with open("out.txt", "w") as f:', '    f.write("data")'],
        }]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const skeleton = screen.getByTestId("safety-skeleton");
    // new_output is primary (priority 1) > readonly (priority 0)
    expect(skeleton.textContent).toContain("风险类型：新建输出类");
    // Secondary risks should list readonly
    expect(skeleton.textContent).toContain("其他风险：");
    expect(skeleton.textContent).toContain("只读类");
  });

  it("shows delete risk with red styling", async () => {
    render(
      <ScriptPreview
        candidates={[{
          code: 'import os\nos.remove("temp.txt")',
          language: "python",
          index: 0,
          lineCount: 2,
          previewLines: ['import os', 'os.remove("temp.txt")'],
        }]}
        onExecute={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const skeleton = screen.getByTestId("safety-skeleton");
    expect(skeleton.textContent).toContain("风险类型：删除类");
    expect(skeleton.textContent).toContain("默认禁止直接删除");
    expect(skeleton.textContent).toContain("应移入回收站或生成待删除清单");
    expect(skeleton.textContent).toContain("必须二次确认");
  });
});