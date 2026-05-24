/**
 * Test: Skill File Input v0
 *
 * Validates:
 * 1. Required file field validation (canSubmit)
 * 2. File path stored in form values
 * 3. Folder path stored in form values
 * 4. Generate button enabled after required selection
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import {
  GenericSkillForm,
  type SkillFormValues,
} from "../renderer/components/skills/GenericSkillForm";
import type { HubSkillDefinition, SkillInputField } from "../shared/skills/types";

// ── Mock window.workspace ──────────────────────────────────────────────────
const mockPickFiles = vi.fn();
const mockPickFolder = vi.fn();

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
  // Set up global window.workspace mock
  (window as any).workspace = {
    pickFiles: mockPickFiles,
    pickFolder: mockPickFolder,
  };
});

afterEach(() => {
  cleanup();
});

// ── Helper: build a HubSkillDefinition with fields ─────────────────────────

function createSkillWithFields(
  fields: SkillInputField[],
): HubSkillDefinition {
  return {
    id: "test_file_skill",
    name: "Test File Skill",
    description: "A test skill for file/folder input",
    category: "测试",
    version: "1.0.0",
    kind: "built-in",
    icon: "test",
    inputSchema: { fields },
    promptTemplate: "{{testField}}",
    outputSchema: { format: "markdown" },
  };
}

/** Find the generate button by its text content */
function getGenerateBtn(): HTMLButtonElement {
  const btns = screen.getAllByRole("button");
  const genBtn = btns.find(
    (b) => b.textContent?.includes("生成") && !b.textContent?.includes("中"),
  );
  if (!genBtn) throw new Error("Generate button not found");
  return genBtn as HTMLButtonElement;
}

/** Find the required count summary */
function getRequiredCount(): HTMLElement | null {
  const allElements = document.querySelectorAll("span");
  for (const el of allElements) {
    const text = el.textContent?.replace(/\s+/g, " ").trim() ?? "";
    if (/^\d+ \/ \d+ 必填项$/.test(text)) {
      return el;
    }
  }
  return null;
}

/**
 * Helper: click a button and wait for all pending microtasks/flushes.
 * Ensures async onClick handlers complete before returning.
 */
async function clickButton(title: string): Promise<void> {
  const btn = screen.getByTitle(title);
  await act(async () => {
    fireEvent.click(btn);
    // Allow the click handler's async operations to settle.
    // Since the handler awaits pickFile/pickFolder and then calls onChange,
    // we wait a tick for the state update to flush.
    await new Promise((r) => setTimeout(r, 50));
  });
}

describe("Skill File Input v0", () => {
  // ── 1. Required file field prevents submit without value ────────────────
  it("disables generate button when required file field is empty", () => {
    const skill = createSkillWithFields([
      { id: "myFile", label: "选择文件", type: "file", required: true },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    expect(getGenerateBtn().disabled).toBe(true);
  });

  // ── 2. Required folder field prevents submit without value ──────────────
  it("disables generate button when required folder field is empty", () => {
    const skill = createSkillWithFields([
      { id: "myFolder", label: "选择文件夹", type: "folder", required: true },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    expect(getGenerateBtn().disabled).toBe(true);
  });

  // ── 3. File path stored in values after selection ───────────────────────
  it("stores file path in form values after file selection and enables submit", async () => {
    mockPickFiles.mockResolvedValue(["C:/Users/test/document.txt"]);

    const skill = createSkillWithFields([
      { id: "myFile", label: "选择文件", type: "file", required: true },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Click "选择文件" button
    await clickButton("选择文件");

    expect(mockPickFiles).toHaveBeenCalledTimes(1);

    // Generate button should now be enabled
    expect(getGenerateBtn().disabled).toBe(false);

    // Submit and verify file path is in payload
    fireEvent.click(getGenerateBtn());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedValues: SkillFormValues = onSubmit.mock.calls[0][0];
    expect(submittedValues.myFile).toBe("C:/Users/test/document.txt");
  });

  // ── 4. Folder path stored in values after selection ─────────────────────
  it("stores folder path in form values after folder selection and enables submit", async () => {
    mockPickFolder.mockResolvedValue("C:/Users/test/myFolder");

    const skill = createSkillWithFields([
      { id: "myFolder", label: "选择文件夹", type: "folder", required: true },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    await clickButton("选择文件夹");

    expect(mockPickFolder).toHaveBeenCalledTimes(1);

    // Generate button should now be enabled
    expect(getGenerateBtn().disabled).toBe(false);

    // Submit and verify folder path is in payload
    fireEvent.click(getGenerateBtn());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedValues: SkillFormValues = onSubmit.mock.calls[0][0];
    expect(submittedValues.myFolder).toBe("C:/Users/test/myFolder");
  });

  // ── 5. Existing text field type still works ───────────────────────────────
  it("existing text field type continues working alongside file fields", () => {
    const skill = createSkillWithFields([
      { id: "name", label: "名称", type: "text", required: true },
      { id: "notes", label: "备注", type: "textarea" },
      { id: "myFile", label: "文件", type: "file", required: true },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Initially disabled because file field is empty (text field is also empty)
    // Two required fields, both empty → disabled
    expect(getGenerateBtn().disabled).toBe(true);
  });

  // ── 6. Select field type continues working ────────────────────────────────
  it("existing select field type continues working", () => {
    const skill = createSkillWithFields([
      {
        id: "mode",
        label: "模式",
        type: "select",
        required: true,
        options: ["A", "B"],
      },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Initially disabled
    expect(getGenerateBtn().disabled).toBe(true);

    // Select a value
    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "A" } });

    // Now enabled
    expect(getGenerateBtn().disabled).toBe(false);
  });

  // ── 7. Clear button resets file field ──────────────────────────────────────
  it("clear button resets file field and disables submit again", async () => {
    mockPickFiles.mockResolvedValue(["C:/data/test.txt"]);

    const skill = createSkillWithFields([
      { id: "myFile", label: "选择文件", type: "file", required: true },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Select file
    await clickButton("选择文件");
    expect(getGenerateBtn().disabled).toBe(false);

    // Click clear
    fireEvent.click(screen.getByTitle("清除"));

    // Generate disabled again
    expect(getGenerateBtn().disabled).toBe(true);
  });

  // ── 8. Required count shows correct file/folder field count ────────────────
  it("required count shows 0 / 2 for two empty required fields including a file field", () => {
    const skill = createSkillWithFields([
      { id: "name", label: "名称", type: "text", required: true },
      { id: "myFile", label: "文件", type: "file", required: true },
    ]);

    render(<GenericSkillForm skill={skill} onSubmit={vi.fn()} />);

    const countEl = getRequiredCount();
    expect(countEl).not.toBeNull();
    const text = countEl!.textContent?.replace(/\s+/g, " ").trim() ?? "";
    expect(text).toBe("0 / 2 必填项");
  });

  // ── 9. Required count updates after filling fields ──────────────────────
  it("required count shows 2 / 2 after filling both fields", async () => {
    mockPickFiles.mockResolvedValue(["C:/data/file.txt"]);

    const skill = createSkillWithFields([
      { id: "name", label: "名称", type: "text", required: true },
      { id: "myFile", label: "文件", type: "file", required: true },
    ]);

    render(<GenericSkillForm skill={skill} onSubmit={vi.fn()} />);

    // Fill text field
    const textInput = document.querySelector("input[id='name']") as HTMLInputElement;
    expect(textInput).not.toBeNull();
    await act(async () => {
      fireEvent.change(textInput, { target: { value: "test" } });
      await new Promise((r) => setTimeout(r, 10));
    });

    // Select file
    await clickButton("选择文件");
    expect(mockPickFiles).toHaveBeenCalledTimes(1);

    // Required count should now show 2 / 2
    const countEl = getRequiredCount();
    expect(countEl).not.toBeNull();
    const text = countEl!.textContent?.replace(/\s+/g, " ").trim() ?? "";
    expect(text).toBe("2 / 2 必填项");
  });
});

// ── Skill Multi-Field Input v1 tests ───────────────────────────────────────

describe("Skill Multi-Field Input v1", () => {
  // ── 1. Optional text field does not block submit ────────────────────────
  it("does not block submit when optional text field is empty", () => {
    const skill = createSkillWithFields([
      { id: "targetFolder", label: "选择文件夹", type: "folder", required: true },
      { id: "outputFileName", label: "输出文件名", type: "text", required: false },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Initially disabled because required folder is empty
    expect(getGenerateBtn().disabled).toBe(true);
  });

  it("enables submit when required folder is set and optional text is empty", async () => {
    mockPickFolder.mockResolvedValue("C:/Users/test/txtFiles");

    const skill = createSkillWithFields([
      { id: "targetFolder", label: "选择文件夹", type: "folder", required: true },
      { id: "outputFileName", label: "输出文件名", type: "text", required: false },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Select folder (required)
    await clickButton("选择文件夹");
    expect(mockPickFolder).toHaveBeenCalledTimes(1);

    // Submit should be enabled even though optional text is empty
    expect(getGenerateBtn().disabled).toBe(false);

    // Submit and verify payload
    fireEvent.click(getGenerateBtn());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedValues: SkillFormValues = onSubmit.mock.calls[0][0];
    expect(submittedValues.targetFolder).toBe("C:/Users/test/txtFiles");
    expect(submittedValues.outputFileName).toBe("");
  });

  // ── 2. Optional textarea does not block submit ─────────────────────────
  it("does not block submit when optional textarea field is empty", async () => {
    mockPickFolder.mockResolvedValue("C:/Users/test/txtFiles");

    const skill = createSkillWithFields([
      { id: "targetFolder", label: "选择文件夹", type: "folder", required: true },
      { id: "extraInstructions", label: "附加要求", type: "textarea", required: false },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Select folder (required)
    await clickButton("选择文件夹");
    expect(mockPickFolder).toHaveBeenCalledTimes(1);

    // Submit should be enabled even though optional textarea is empty
    expect(getGenerateBtn().disabled).toBe(false);

    // Submit and verify payload
    fireEvent.click(getGenerateBtn());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedValues: SkillFormValues = onSubmit.mock.calls[0][0];
    expect(submittedValues.targetFolder).toBe("C:/Users/test/txtFiles");
    expect(submittedValues.extraInstructions).toBe("");
  });

  // ── 3. Required folder still blocks submit when empty ──────────────────
  it("blocks submit when required folder is empty even if optional fields are filled", () => {
    const skill = createSkillWithFields([
      { id: "targetFolder", label: "选择文件夹", type: "folder", required: true },
      { id: "outputFileName", label: "输出文件名", type: "text", required: false },
      { id: "extraInstructions", label: "附加要求", type: "textarea", required: false },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Fill optional text field
    const textInput = document.querySelector("input[id='outputFileName']") as HTMLInputElement;
    expect(textInput).not.toBeNull();
    fireEvent.change(textInput, { target: { value: "result.txt" } });

    // Still disabled because required folder is empty
    expect(getGenerateBtn().disabled).toBe(true);
  });

  // ── 4. Payload includes all three fields ───────────────────────────────
  it("includes targetFolder, outputFileName, and extraInstructions in payload", async () => {
    mockPickFolder.mockResolvedValue("C:/Users/test/myDocs");

    const skill = createSkillWithFields([
      { id: "targetFolder", label: "选择文件夹", type: "folder", required: true },
      { id: "outputFileName", label: "输出文件名", type: "text", required: false },
      { id: "extraInstructions", label: "附加要求", type: "textarea", required: false },
    ]);

    const onSubmit = vi.fn();
    render(<GenericSkillForm skill={skill} onSubmit={onSubmit} />);

    // Select folder
    await clickButton("选择文件夹");

    // Fill optional text field
    const textInput = document.querySelector("input[id='outputFileName']") as HTMLInputElement;
    expect(textInput).not.toBeNull();
    fireEvent.change(textInput, { target: { value: "result.txt" } });

    // Fill optional textarea
    const textarea = document.querySelector("textarea[id='extraInstructions']") as HTMLTextAreaElement;
    expect(textarea).not.toBeNull();
    fireEvent.change(textarea, { target: { value: "按文件名排序" } });

    // Submit
    fireEvent.click(getGenerateBtn());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedValues: SkillFormValues = onSubmit.mock.calls[0][0];
    expect(submittedValues.targetFolder).toBe("C:/Users/test/myDocs");
    expect(submittedValues.outputFileName).toBe("result.txt");
    expect(submittedValues.extraInstructions).toBe("按文件名排序");
  });

  // ── 5. Required count shows correct count with optional fields ─────────
  it("required count shows 1 / 1 when only folder is required", () => {
    const skill = createSkillWithFields([
      { id: "targetFolder", label: "选择文件夹", type: "folder", required: true },
      { id: "outputFileName", label: "输出文件名", type: "text", required: false },
      { id: "extraInstructions", label: "附加要求", type: "textarea", required: false },
    ]);

    render(<GenericSkillForm skill={skill} onSubmit={vi.fn()} />);

    const countEl = getRequiredCount();
    expect(countEl).not.toBeNull();
    const text = countEl!.textContent?.replace(/\s+/g, " ").trim() ?? "";
    expect(text).toBe("0 / 1 必填项");
  });

  it("required count shows 1 / 1 after selecting folder", async () => {
    mockPickFolder.mockResolvedValue("C:/Users/test/myDocs");

    const skill = createSkillWithFields([
      { id: "targetFolder", label: "选择文件夹", type: "folder", required: true },
      { id: "outputFileName", label: "输出文件名", type: "text", required: false },
      { id: "extraInstructions", label: "附加要求", type: "textarea", required: false },
    ]);

    render(<GenericSkillForm skill={skill} onSubmit={vi.fn()} />);

    // Select folder
    await clickButton("选择文件夹");

    const countEl = getRequiredCount();
    expect(countEl).not.toBeNull();
    const text = countEl!.textContent?.replace(/\s+/g, " ").trim() ?? "";
    expect(text).toBe("1 / 1 必填项");
  });
});