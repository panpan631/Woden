/**
 * Integration tests for FilePipelineSkeleton — Gate Review integration flow.
 *
 * Verifies the full Skill Detail page flow:
 * 1. Initial state: disabled button + hint shown
 * 2. Validation: missing output dir shows error
 * 3. Valid input → Gate Review panel
 * 4. Gate Review → "返回修改" → edit form
 * 5. Gate Review → "确认运行" → placeholder
 * 6. Top header "返回" → edit form
 *
 * Renderer-only — no IPC, no execution.
 *
 * Uses vi.useFakeTimers() because FilePipelineSkeleton has a 600ms
 * setTimeout before transitioning to "gate" mode.
 *
 * NOTE: RuntimeGateReviewPanel intentionally duplicates some buttons
 * (top nav + footer). Tests use getAllBy* / within() to handle this.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { SkillPatternRenderer } from "../renderer/components/skills/SkillPatternRenderer";
import type { HubSkillDefinition } from "../shared/skills/types";
import type { SkillRuntimePattern } from "../shared/skillRuntimePattern";

// ── Mock window.workspace ───────────────────────────────────────────────

const mockPickFiles = vi.fn();
const mockPickFolder = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mockPickFiles.mockResolvedValue(["C:/input/test.md"]);
  mockPickFolder.mockResolvedValue("C:/output");

  Object.defineProperty(window, "workspace", {
    value: {
      pickFiles: mockPickFiles,
      pickFolder: mockPickFolder,
      skills: {
        getHubDefinition: vi.fn(),
      },
    },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

// ── Helpers ─────────────────────────────────────────────────────────────

function createSkill(overrides: Partial<HubSkillDefinition> = {}): HubSkillDefinition {
  return {
    id: "test-skill",
    name: "测试技能",
    description: "这是一个测试技能",
    category: "文档处理",
    version: "1.0.0",
    kind: "built-in",
    icon: "file-text",
    ...overrides,
  };
}

const FILE_PIPELINE_PATTERN: SkillRuntimePattern = "file_pipeline";

function renderFilePipelineSkill(skillOverrides: Partial<HubSkillDefinition> = {}) {
  const skill = createSkill(skillOverrides);
  return render(
    <SkillPatternRenderer skill={skill} pattern={FILE_PIPELINE_PATTERN} />
  );
}

/** Find a button by its text content (uses getAllByRole to handle duplicates) */
function findButtonByText(text: string): HTMLButtonElement | null {
  const btns = screen.getAllByRole("button");
  return btns.find((b) => b.textContent?.trim() === text) ?? null;
}

/** Select a file via the "选择文件" button */
async function pickFile() {
  const btn = findButtonByText("选择文件");
  expect(btn).not.toBeNull();
  await act(async () => {
    fireEvent.click(btn!);
  });
}

/** Select a folder via the "选择文件夹" button */
async function pickFolder() {
  const btn = findButtonByText("选择文件夹");
  expect(btn).not.toBeNull();
  await act(async () => {
    fireEvent.click(btn!);
  });
}

/** Click the "生成 Runtime 请求" button */
async function clickGenerate() {
  const btn = findButtonByText("生成 Runtime 请求");
  expect(btn).not.toBeNull("生成 Runtime 请求 button not found");
  await act(async () => {
    fireEvent.click(btn!);
  });
}

/**
 * Advance fake timers by 600ms to trigger gate transition,
 * then flush any pending React updates.
 */
async function advanceGateTimer() {
  await act(async () => {
    vi.advanceTimersByTime(600);
  });
}

// ── Test helpers for Gate Review visibility ─────────────────────────────

/**
 * Assert that the Gate Review panel is present in the DOM.
 * "Runtime Gate Review" text appears in the header span.
 * Uses queryAllByText to handle potential duplicate rendering.
 */
function expectGateReviewVisible() {
  const headers = screen.queryAllByText("Runtime Gate Review");
  expect(headers.length).toBeGreaterThan(0);
}

/**
 * Assert that the Gate Review panel is NOT in the DOM.
 */
function expectGateReviewHidden() {
  const headers = screen.queryAllByText("Runtime Gate Review");
  expect(headers.length).toBe(0);
}

/**
 * Safely assert a text element exists, even if it appears multiple times.
 */
function expectTextExists(text: string): void {
  const elements = screen.queryAllByText(text);
  expect(elements.length).toBeGreaterThan(0);
}

/**
 * Safely assert a text element does NOT exist.
 */
function expectTextMissing(text: string): void {
  const elements = screen.queryAllByText(text);
  expect(elements.length).toBe(0);
}

// ── Tests ────────────────────────────────────────────────────────────────

describe("FilePipelineSkeleton — Gate Review integration", () => {
  // ── 1. Initial state ──────────────────────────────────────────────
  it("renders with disabled generate button and hint text when no file selected", () => {
    renderFilePipelineSkill();

    const generateBtn = findButtonByText("生成 Runtime 请求");
    expect(generateBtn).not.toBeNull();
    expect(generateBtn!.hasAttribute("disabled")).toBe(true);

    // RuntimeRequestForm card header
    expectTextExists("Runtime 请求");

    // Hint text
    expectTextExists("请先选择输入文件以启用按钮");
  });

  // ── 2. Validation: missing output dir ─────────────────────────────
  it("shows validation error when output directory is required but empty", async () => {
    renderFilePipelineSkill();

    // Pick input file only — leave output dir empty
    await pickFile();

    // Click generate
    await clickGenerate();

    // Should show validation error banner
    expectTextExists("请选择输出目录");
  });

  // ── 3. Valid input → Gate Review panel ───────────────────────────
  it("shows Gate Review panel when generating with valid inputs", async () => {
    renderFilePipelineSkill();

    // Fill both file and folder
    await pickFile();
    await pickFolder();

    // Generate
    await clickGenerate();

    // Advance timer to trigger gate transition
    await advanceGateTimer();

    // Gate Review panel should now be visible
    expectGateReviewVisible();

    // Key Gate Review sections should render
    // Some section titles may appear in multiple places (sidebar + main)
    expectTextExists("Skill 信息");
    expectTextExists("输入摘要");
    expectTextExists("将要做什么");
    expectTextExists("安全边界");
    expectTextExists("需要的工具");
    expectTextExists("权限预览");

    // Confirm button should be enabled (default tools are "available")
    const confirmBtns = screen.getAllByTestId("gate-review-confirm-run");
    expect(confirmBtns.length).toBeGreaterThan(0);
    // The footer confirm is the LAST one in DOM order (or only one)
    const footerConfirm = confirmBtns[confirmBtns.length - 1];
    expect(footerConfirm.hasAttribute("disabled")).toBe(false);
  });

  // ── 4. "返回修改" from Gate Review → back to edit form ─────────
  it("returns to input form when clicking 返回修改 from Gate Review", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    // Verify Gate Review is shown
    expectGateReviewVisible();

    // Find ALL "gate-review-back-edit" buttons (may be duplicated in nav+footer)
    const backBtns = screen.getAllByTestId("gate-review-back-edit");
    expect(backBtns.length).toBeGreaterThan(0);
    // Click the LAST one — this is the footer "返回修改" button
    await act(async () => {
      fireEvent.click(backBtns[backBtns.length - 1]);
    });

    // Should be back to edit mode: RuntimeRequestForm shown, Gate Review hidden
    expectTextExists("Runtime 请求");
    expectGateReviewHidden();
  });

  // ── 5. "确认运行" → placeholder ─────────────────────────────────
  it("shows placeholder after clicking 确认运行 in Gate Review", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    // Verify Gate Review is shown
    expectGateReviewVisible();

    // Click "确认运行" using testId (may be duplicate, take last)
    const confirmBtns = screen.getAllByTestId("gate-review-confirm-run");
    expect(confirmBtns.length).toBeGreaterThan(0);
    await act(async () => {
      fireEvent.click(confirmBtns[confirmBtns.length - 1]);
    });

    // Placeholder message should appear
    expectTextExists("执行功能尚未开放，下一阶段接入受控执行。");
  });

  // ── 6. Top header "返回" exits Gate Review ──────────────────────
  it("returns to edit form via top header 返回 button in Gate Review", async () => {
    renderFilePipelineSkill();

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    // Verify Gate Review is shown
    expectGateReviewVisible();

    // Find ALL "gate-review-top-back" buttons (should be unique but use getAllBy*)
    const topBackBtns = screen.getAllByTestId("gate-review-top-back");
    expect(topBackBtns.length).toBeGreaterThan(0);
    // The header 返回 button is the first/only one
    await act(async () => {
      fireEvent.click(topBackBtns[0]);
    });

    // Should return to edit mode
    expectTextExists("Runtime 请求");
    expectGateReviewHidden();
  });

  // ── 7. Missing tools — renders with status ──────────────────────
  it("renders tools with unknown status when skill has requiredTools", async () => {
    renderFilePipelineSkill({
      requiredTools: ["python", "custom-tool"],
    });

    await pickFile();
    await pickFolder();
    await clickGenerate();
    await advanceGateTimer();

    // Gate Review should be shown
    expectGateReviewVisible();

    // Tools section should render (may appear in nav + section)
    expectTextExists("需要的工具");

    // Both tools should be listed
    expectTextExists("Python");
    expectTextExists("Custom-tool");

    // With status "unknown" (not "missing"), confirm button should be enabled
    const confirmBtns = screen.getAllByTestId("gate-review-confirm-run");
    expect(confirmBtns.length).toBeGreaterThan(0);
    expect(confirmBtns[confirmBtns.length - 1].hasAttribute("disabled")).toBe(false);

    // The "缺少工具" message should NOT appear since nothing is "missing"
    expectTextMissing("缺少工具，暂不能运行");
  });
});