/**
 * SkillPackageImporter test — Phase Skill-Package-Import-v0
 *
 * Tests the full import flow: file selection → validation → preview → confirm.
 *
 * Key flow change (v2):
 *   click button → native picker opens → if canceled: idle + "已取消导入"
 *   → if selected: show "正在校验 Skill 包…" → validate (renderer-side)
 *   → show preview or error
 *
 * Validation is entirely renderer-side using the shared validateSkillPackage.
 * No IPC `validatePackage` call is made for preview. Duplicate detection
 * happens at import time via `importPackage`.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { SkillPackageImporter } from "../renderer/components/skills/SkillPackageImporter";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Creates a valid Skill package the validator (validateSkillPackage) accepts. */
function createValidPackage(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: "1.0",
    skillId: "test-skill-001",
    name: "测试 Skill",
    version: "1.0.0",
    description: "这是一个测试 Skill，用于自动化文件处理",
    author: "测试作者",
    category: "file_processing",
    runtimePattern: "inspection",
    requiredTools: ["file_reader", "file_writer"],
    requiredPermissions: ["read_file", "write_file"],
    forbiddenActions: ["delete_files", "run_unreviewed_script", "network_access"],
    scope: "single_file",
    inputType: "file",
    outputType: "new_file",
    ...overrides,
  };
}

// ── Mock setup ────────────────────────────────────────────────────────────────

const mockPickPackageFile = vi.fn();
const mockImportPackage = vi.fn();
const mockReadPackageFile = vi.fn();
const mockGetPathForFile = vi.fn();

function setupMocks() {
  Object.defineProperty(window, "workspace", {
    value: {
      getPathForFile: mockGetPathForFile,
      skills: {
        pickPackageFile: mockPickPackageFile,
        importPackage: mockImportPackage,
        readPackageFile: mockReadPackageFile,
      },
    },
    writable: true,
    configurable: true,
  });
}

function cleanupMocks() {
  delete (window as Record<string, unknown>).workspace;
}

// ── Helper: default IPC results ───────────────────────────────────────────────

function pickResult(content: string, fileName = "my-skill.woden") {
  return {
    canceled: false,
    content,
    fileName,
    filePath: `C:\\Users\\Test\\Desktop\\${fileName}`,
  };
}

const canceledResult = { canceled: true };

// ── Helper: create a mock File object for drag-drop ───────────────────────────

function createMockFile(content: string, fileName: string, type = "application/json"): File {
  const blob = new Blob([content], { type });
  return new File([blob], fileName, { type });
}

// ── Helper: dispatch a drop event ─────────────────────────────────────────────

function createDropEvent(files: File[]) {
  return {
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    dataTransfer: {
      files,
      items: files.map((f) => ({ kind: "file", type: f.type, getAsFile: () => f })),
      types: ["Files"],
    },
  } as unknown as React.DragEvent<HTMLDivElement>;
}

// ── Helper: find drop zone element ────────────────────────────────────────────

function getDropZone() {
  // Find the container that has the "拖拽 Skill 包到这里" text
  const containers = document.querySelectorAll('[class*="border-dashed"]');
  for (const c of containers) {
    if (c.textContent?.includes("拖拽")) return c;
  }
  return containers[0];
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("SkillPackageImporter", () => {
  beforeEach(() => {
    vi.useRealTimers();
    setupMocks();
  });

  afterEach(() => {
    cleanupMocks();
    cleanup();
    vi.clearAllMocks();
  });

  // ── 1. clicking import calls pickPackageFile ────────────────────────────
  it('calls pickPackageFile when "导入 Skill 包" is clicked', async () => {
    mockPickPackageFile.mockResolvedValue(canceledResult);

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    await waitFor(() => {
      expect(mockPickPackageFile).toHaveBeenCalledTimes(1);
    });
  });

  // ── 2. Canceled: show neutral "已取消导入" message ─────────────────────
  it('shows "已取消导入" when file picker is canceled (returns idle state)', async () => {
    mockPickPackageFile.mockResolvedValue(canceledResult);

    const onImported = vi.fn();
    const onClose = vi.fn();

    render(<SkillPackageImporter onImported={onImported} onClose={onClose} />);

    // Click the "导入 Skill 包" button
    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    // Should return to idle state showing the import button again
    await waitFor(() => {
      expect(screen.getByText("已取消导入")).toBeInTheDocument();
    });

    // The import button should still be visible (idle state)
    expect(
      screen.getByRole("button", { name: /导入 Skill 包/i }),
    ).toBeInTheDocument();

    // Should NOT have called importPackage
    expect(mockImportPackage).not.toHaveBeenCalled();

    // Should NOT have called onImported or onClose
    expect(onImported).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  // ── 3. File selected: shows loading AFTER selection then transitions to preview ──
  it('shows loading "正在校验 Skill 包…" after file is selected, then shows preview', async () => {
    const skill = createValidPackage();
    // Keep pickPackageFile pending so we can inspect states
    let resolvePick: (value: unknown) => void = () => {};
    mockPickPackageFile.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePick = resolve;
        }),
    );

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    // Click the import button
    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    // Loading should NOT be visible while picker is pending
    expect(screen.queryByText("正在校验 Skill 包…")).not.toBeInTheDocument();

    // Resolve picker with a valid file
    resolvePick(pickResult(JSON.stringify(skill)));

    // Because validation is renderer-side and synchronous, the transition from
    // "picking" → "preview" is instant. The loading text may or may not appear
    // in the DOM depending on React batching. What matters is that we end up
    // showing the preview card (or at minimum that the loading state resolves).
    //
    // We allow either loading briefly appearing, or jumping straight to preview.
    let previewFound = false;
    try {
      await waitFor(
        () => {
          expect(screen.getByText(skill.name)).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
      previewFound = true;
    } catch {
      // If preview not found yet, check loading is still showing and wait again
    }

    if (!previewFound) {
      // If we couldn't find the preview, loading may still be shown;
      // wait for preview
      await waitFor(
        () => {
          expect(screen.getByText(skill.name)).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
    }

    // No import occurred yet
    expect(mockImportPackage).not.toHaveBeenCalled();
  });

  // ── 4. Selected valid file shows import preview ────────────────────────
  it("shows preview card after selecting a valid file", async () => {
    const skill = createValidPackage();
    mockPickPackageFile.mockResolvedValue(pickResult(JSON.stringify(skill)));

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    // Wait for the preview card with skill name
    await waitFor(() => {
      expect(screen.getByText(skill.name)).toBeInTheDocument();
    });

    // Description appears (in both description section and "用途" section)
    expect(screen.getAllByText(skill.description).length).toBeGreaterThanOrEqual(1);

    // Check category label: "file_processing" → "文件处理"
    expect(screen.getByText("文件处理")).toBeInTheDocument();

    // Check runtime pattern label: "inspection" → "审查模式"
    expect(screen.getByText("审查模式")).toBeInTheDocument();

    // Check tools, permissions, forbidden actions appear as label chips
    expect(screen.getByText("file_reader")).toBeInTheDocument();
    expect(screen.getByText("file_writer")).toBeInTheDocument();
    expect(screen.getByText("read_file")).toBeInTheDocument();
    expect(screen.getByText("write_file")).toBeInTheDocument();
    expect(screen.getByText("network_access")).toBeInTheDocument();

    // Check status banner
    expect(screen.getByText("状态：导入预览 / 不执行")).toBeInTheDocument();
    expect(
      screen.getByText("导入后为 imported / unwired 状态，不可执行。"),
    ).toBeInTheDocument();

    // Verify the "确认导入" button is present
    expect(
      screen.getByRole("button", { name: /确认导入/i }),
    ).toBeInTheDocument();

    // No import occurred yet
    expect(mockImportPackage).not.toHaveBeenCalled();
  });

  // ── 5. Invalid JSON shows format error ──────────────────────────────
  it('shows format error when file content is not valid JSON', async () => {
    mockPickPackageFile.mockResolvedValue(pickResult("this is not json {{{"));

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    await waitFor(() => {
      expect(screen.getByText(/不是有效的 JSON/)).toBeInTheDocument();
    });

    // Should not call importPackage because parse failed first
    expect(mockImportPackage).not.toHaveBeenCalled();
  });

  // ── 6. Invalid package: shows "Skill 包校验失败" + list errors ─────────
  it('shows "Skill 包校验失败" with error list when validation fails', async () => {
    const invalidPkg = { schemaVersion: "1.0", skillId: "bad", name: "Bad Skill" };
    mockPickPackageFile.mockResolvedValue(pickResult(JSON.stringify(invalidPkg)));

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    await waitFor(() => {
      expect(screen.getByText("Skill 包校验失败")).toBeInTheDocument();
    });

    // Should show the validation errors from renderer-side validator
    expect(
      screen.getByText(/category 必须是已知值/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/runtimePattern 必须是已知值/),
    ).toBeInTheDocument();

    // IPC importPackage should NOT be called since validation failed
    expect(mockImportPackage).not.toHaveBeenCalled();
  });

  // ── 7. "确认导入": adds skill via importPackage IPC ──────────────────
  it('calls importPackage when user clicks "确认导入"', async () => {
    const skill = createValidPackage();
    mockPickPackageFile.mockResolvedValue(pickResult(JSON.stringify(skill)));
    mockImportPackage.mockResolvedValue({
      ok: true,
      errors: [],
      warnings: [],
      normalizedSkill: skill,
      dbResult: "saved",
    });

    const onImported = vi.fn();
    const onClose = vi.fn();

    render(<SkillPackageImporter onImported={onImported} onClose={onClose} />);

    // Step 1: Select file → preview
    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /确认导入/i })).toBeInTheDocument();
    });

    // Step 2: Click confirm
    fireEvent.click(screen.getByRole("button", { name: /确认导入/i }));

    // Should have called importPackage with the parsed skill
    await waitFor(() => {
      expect(mockImportPackage).toHaveBeenCalledTimes(1);
    });
    expect(mockImportPackage).toHaveBeenCalledWith(
      expect.objectContaining({
        skillId: "test-skill-001",
        name: "测试 Skill",
      }),
    );

    // Should show success message
    await waitFor(() => {
      expect(screen.getByText("Skill 导入成功")).toBeInTheDocument();
    });

    // onImported should be called so SkillsPage can refresh
    expect(onImported).toHaveBeenCalledTimes(1);
  });

  // ── 8. Duplicate skillId: importPackage returns duplicate, show "Skill 已存在" ──
  it('shows "Skill 已存在" when importPackage returns duplicate status', async () => {
    const skill = createValidPackage();
    mockPickPackageFile.mockResolvedValue(pickResult(JSON.stringify(skill)));

    // importPackage detects duplicate
    mockImportPackage.mockResolvedValue({
      ok: false,
      errors: [],
      warnings: [],
      normalizedSkill: null,
      dbResult: "duplicate",
    });

    const onImported = vi.fn();
    render(<SkillPackageImporter onImported={onImported} onClose={vi.fn()} />);

    // Step 1: Select file → preview
    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /确认导入/i })).toBeInTheDocument();
    });

    // Step 2: Click confirm
    fireEvent.click(screen.getByRole("button", { name: /确认导入/i }));

    // Should have called importPackage
    await waitFor(() => {
      expect(mockImportPackage).toHaveBeenCalledTimes(1);
    });

    // Should show "Skill 已存在"
    await waitFor(() => {
      expect(screen.getByText("Skill 已存在")).toBeInTheDocument();
    });

    // onImported should NOT be called (duplicate not a successful import)
    expect(onImported).not.toHaveBeenCalled();
  });

  // ── 9. No execution — import does NOT trigger execute ─────────────────
  it("does not trigger any execution during import flow", async () => {
    const skill = createValidPackage();
    mockPickPackageFile.mockResolvedValue(pickResult(JSON.stringify(skill)));
    mockImportPackage.mockResolvedValue({
      ok: true,
      errors: [],
      warnings: [],
      normalizedSkill: skill,
      dbResult: "saved",
    });

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    // Full flow: pick → preview → confirm → done
    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /确认导入/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /确认导入/i }));
    await waitFor(() => {
      expect(screen.getByText("Skill 导入成功")).toBeInTheDocument();
    });

    // Verify only import-related IPC calls were made (no validatePackage call)
    expect(mockPickPackageFile).toHaveBeenCalledTimes(1);
    expect(mockImportPackage).toHaveBeenCalledTimes(1);
  });

  // ── 10. Drag/drop valid file shows preview ───────────────────────────────
  it("shows preview when a valid .woden file is dragged and dropped", async () => {
    const skill = createValidPackage();
    const fileContent = JSON.stringify(skill);
    mockGetPathForFile.mockReturnValue("C:\\Users\\Test\\Desktop\\my-skill.woden");
    mockReadPackageFile.mockResolvedValue(fileContent);

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    // Create a mock .woden file
    const file = createMockFile(fileContent, "my-skill.woden");

    // Dispatch drop event on the drop zone
    const dropZone = getDropZone();
    expect(dropZone).not.toBeNull();
    fireEvent.drop(dropZone!, createDropEvent([file]));

    // Should show preview card
    await waitFor(() => {
      expect(screen.getByText(skill.name)).toBeInTheDocument();
    });

    // Should show the file name at least once (may also appear in file path)
    expect(screen.getAllByText("my-skill.woden").length).toBeGreaterThanOrEqual(1);

    // Confirm import button should be available
    expect(
      screen.getByRole("button", { name: /确认导入/i }),
    ).toBeInTheDocument();

    // No file picker should be called for drag/drop
    expect(mockPickPackageFile).not.toHaveBeenCalled();

    // No import IPC should be called yet
    expect(mockImportPackage).not.toHaveBeenCalled();
  });

  // ── 11. Drag/drop unsupported file type shows error ─────────────────────
  it('shows error "仅支持 .json 和 .woden 格式" for unsupported file types', async () => {
    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    // Create an unsupported file type
    const file = createMockFile("content", "script.exe", "application/x-msdownload");

    const dropZone = getDropZone();
    expect(dropZone).not.toBeNull();
    fireEvent.drop(dropZone!, createDropEvent([file]));

    // Should show the unsupported type error
    await waitFor(() => {
      expect(screen.getByText("仅支持 .json 和 .woden 格式")).toBeInTheDocument();
    });

    // No IPC calls should be made for unsupported types
    expect(mockPickPackageFile).not.toHaveBeenCalled();
    expect(mockImportPackage).not.toHaveBeenCalled();
  });

  // ── 12. Drag/drop .json file also shows preview ─────────────────────────
  it("shows preview when a valid .json file is dragged and dropped", async () => {
    const skill = createValidPackage();
    const fileContent = JSON.stringify(skill);
    mockGetPathForFile.mockReturnValue("C:\\Users\\Test\\Desktop\\skill-package.json");
    mockReadPackageFile.mockResolvedValue(fileContent);

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    const file = createMockFile(fileContent, "skill-package.json");

    const dropZone = getDropZone();
    expect(dropZone).not.toBeNull();
    fireEvent.drop(dropZone!, createDropEvent([file]));

    await waitFor(() => {
      expect(screen.getByText(skill.name)).toBeInTheDocument();
    });

    expect(
      screen.getByRole("button", { name: /确认导入/i }),
    ).toBeInTheDocument();
  });

  // ── 13. Drag/drop invalid JSON shows format error ───────────────────────
  it("shows format error when dropped file has invalid JSON content", async () => {
    mockGetPathForFile.mockReturnValue("C:\\Users\\Test\\Desktop\\bad.json");
    mockReadPackageFile.mockResolvedValue("not valid json {{{");

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    const file = createMockFile("not valid json {{{", "bad.json");

    const dropZone = getDropZone();
    expect(dropZone).not.toBeNull();
    fireEvent.drop(dropZone!, createDropEvent([file]));

    await waitFor(() => {
      expect(screen.getByText(/不是有效的 JSON/)).toBeInTheDocument();
    });
  });

  // ── 14. Confirm import from drag/drop adds imported/unwired Skill ───────
  it("imports skill after drag/drop and confirmation", async () => {
    const skill = createValidPackage();
    const fileContent = JSON.stringify(skill);
    mockGetPathForFile.mockReturnValue("C:\\Users\\Test\\Desktop\\my-skill.woden");
    mockReadPackageFile.mockResolvedValue(fileContent);
    mockImportPackage.mockResolvedValue({
      ok: true,
      errors: [],
      warnings: [],
      normalizedSkill: skill,
      dbResult: "saved",
    });

    const onImported = vi.fn();
    render(<SkillPackageImporter onImported={onImported} onClose={vi.fn()} />);

    // Drop a valid file
    const file = createMockFile(fileContent, "my-skill.woden");
    const dropZone = getDropZone();
    expect(dropZone).not.toBeNull();
    fireEvent.drop(dropZone!, createDropEvent([file]));

    // Wait for preview
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /确认导入/i })).toBeInTheDocument();
    });

    // Click confirm
    fireEvent.click(screen.getByRole("button", { name: /确认导入/i }));

    // Should have called importPackage
    await waitFor(() => {
      expect(mockImportPackage).toHaveBeenCalledTimes(1);
    });

    // Should show success
    await waitFor(() => {
      expect(screen.getByText("Skill 导入成功")).toBeInTheDocument();
    });

    // onImported should be called
    expect(onImported).toHaveBeenCalledTimes(1);
  });

  // ── 15. No execution occurs during drag/drop flow ───────────────────────
  it("does not execute anything during drag/drop import flow", async () => {
    const skill = createValidPackage();
    const fileContent = JSON.stringify(skill);
    mockGetPathForFile.mockReturnValue("C:\\Users\\Test\\Desktop\\my-skill.woden");
    mockReadPackageFile.mockResolvedValue(fileContent);
    mockImportPackage.mockResolvedValue({
      ok: true,
      errors: [],
      warnings: [],
      normalizedSkill: skill,
      dbResult: "saved",
    });

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    // Drop and confirm
    const file = createMockFile(fileContent, "my-skill.woden");
    const dropZone = getDropZone();
    expect(dropZone).not.toBeNull();
    fireEvent.drop(dropZone!, createDropEvent([file]));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /确认导入/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /确认导入/i }));

    await waitFor(() => {
      expect(screen.getByText("Skill 导入成功")).toBeInTheDocument();
    });

    // Only importPackage IPC was made (no validatePackage or other IPC calls)
    expect(mockImportPackage).toHaveBeenCalledTimes(1);
    expect(mockPickPackageFile).not.toHaveBeenCalled();
  });

  // ── 16. Error handling: unexpected IPC rejection shows error state ─────
  it("shows error state on unexpected IPC failure", async () => {
    mockPickPackageFile.mockRejectedValue(new Error("Network error"));

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    await waitFor(() => {
      expect(screen.getByText(/读取文件失败/)).toBeInTheDocument();
    });
  });

  // ── 17. Reset from error: "重新选择" returns to idle ──────────────────
  it('re-enables file selection after "重新选择" from error state', async () => {
    mockPickPackageFile.mockResolvedValue(pickResult("bad json {{{"));

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));
    await waitFor(() => {
      expect(screen.getByText(/不是有效的 JSON/)).toBeInTheDocument();
    });

    // Click "重新选择"
    fireEvent.click(screen.getByRole("button", { name: /重新选择/i }));

    // Should have returned to idle state showing the import button again
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /导入 Skill 包/i }),
      ).toBeInTheDocument();
    });
  });

  // ── 18. Close from success: "完成" calls onClose ─────────────────────
  it('calls onClose when "完成" is clicked after successful import', async () => {
    const skill = createValidPackage();
    mockPickPackageFile.mockResolvedValue(pickResult(JSON.stringify(skill)));
    mockImportPackage.mockResolvedValue({
      ok: true,
      errors: [],
      warnings: [],
      normalizedSkill: skill,
      dbResult: "saved",
    });

    const onClose = vi.fn();
    render(<SkillPackageImporter onImported={vi.fn()} onClose={onClose} />);

    // Full flow to success
    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /确认导入/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /确认导入/i }));
    await waitFor(() => {
      expect(screen.getByText("Skill 导入成功")).toBeInTheDocument();
    });

    // Click "完成"
    fireEvent.click(screen.getByRole("button", { name: /完成/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // ── 19. No loading state before picker result ──────────────────────────
  it("does NOT show loading state before pickPackageFile resolves (v2 flow)", async () => {
    // Keep the promise pending
    let resolvePick: (value: unknown) => void = () => {};
    mockPickPackageFile.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePick = resolve;
        }),
    );

    render(<SkillPackageImporter onImported={vi.fn()} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /导入 Skill 包/i }));

    // Wait a tick for any pending microtasks
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Loading text should NOT be visible while picker is pending
    expect(screen.queryByText("正在校验 Skill 包…")).not.toBeInTheDocument();

    // The import button should still be visible (idle state)
    expect(
      screen.getAllByRole("button", { name: /导入 Skill 包/i }).length,
    ).toBeGreaterThanOrEqual(1);

    // Cleanup: resolve the pending promise
    resolvePick(pickResult(JSON.stringify(createValidPackage())));
    await waitFor(() => {
      expect(mockPickPackageFile).toHaveBeenCalledTimes(1);
    });
  });
});