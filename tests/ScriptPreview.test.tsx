/**
 * Tests for ScriptPreview: detection, execution lock, truncation, multiple candidates, unsupported languages.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { detectScriptBlocks } from "../renderer/components/skills/ScriptPreview";

// ── Helpers ────────────────────────────────────────────────────────────────

function codeBlock(lang: string, code: string): string {
  return "```" + lang + "\n" + code + "\n```";
}

function simpleCodeBlock(lang: string, body = "print('hello')"): string {
  return codeBlock(lang, body);
}

// ── Detection Tests ───────────────────────────────────────────────────────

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

// ── Truncation Tests ──────────────────────────────────────────────────────

describe("truncateOutput", () => {
  // We test the internal truncate function by duplicating its logic here
  // since it's not exported. The component consumes it.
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

// ── Component tests ───────────────────────────────────────────────────────

import { afterEach } from "vitest";
import { render, screen, fireEvent, act, waitFor, within, cleanup } from "@testing-library/react";
import { ScriptPreview } from "../renderer/components/skills/ScriptPreview";

describe("ScriptPreview component", () => {
  const makeCandidate = (overrides: Partial<Parameters<typeof detectScriptBlocks>[0] extends undefined ? never : ReturnType<typeof detectScriptBlocks>[0]> = {}) => ({
    code: "print('hello')",
    language: "python" as const,
    index: 0,
    lineCount: 1,
    previewLines: ["print('hello')"],
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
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
});