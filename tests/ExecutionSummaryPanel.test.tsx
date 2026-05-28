/**
 * ExecutionSummaryPanel — Phase v0
 *
 * Tests:
 * 1. confirm from Gate Review shows summary panel
 * 2. summary status is "尚未执行"
 * 3. summary says no script executed
 * 4. summary says no files written
 * 5. back returns to input/edit
 * 6. no IPC calls are made
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ExecutionSummaryPanel } from "../renderer/components/skills/ExecutionSummaryPanel";
import { createPlaceholderExecutionSummaryDraft } from "../shared/executionSummary";
import type { ExecutionSummaryDraft } from "../shared/executionSummary";

// ── Helpers ─────────────────────────────────────────────────────────────────

function createTestDraft(): ExecutionSummaryDraft {
  return createPlaceholderExecutionSummaryDraft(
    "skill-001",
    "Test Skill",
    "文件处理",
    {
      inputFile: "/path/to/input.txt",
      outputDirectory: "/path/to/output",
      outputFileName: "result.log",
      extraRequirements: "处理完成后保存日志",
    },
  );
}

// ── Tests ───────────────────────────────────────────────────────────────────

describe("ExecutionSummaryPanel — v0 placeholder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. confirm from Gate Review shows summary panel
  it("renders the summary panel with skill info from draft", () => {
    const draft = createTestDraft();
    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={vi.fn()}
        onReturnToSkill={vi.fn()}
      />,
    );

    expect(container.textContent).toContain("Test Skill");
    expect(container.textContent).toContain("skill-001");
    expect(container.textContent).toContain("文件处理");
  });

  // 2. summary status is "尚未执行"
  it("displays execution status as 尚未执行", () => {
    const draft = createTestDraft();
    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={vi.fn()}
        onReturnToSkill={vi.fn()}
      />,
    );

    expect(container.textContent).toContain("尚未执行");
    expect(container.textContent).toContain("下一阶段接入受控执行");
  });

  // 3. summary says no script executed
  it("shows safety confirmation: no script executed", () => {
    const draft = createTestDraft();
    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={vi.fn()}
        onReturnToSkill={vi.fn()}
      />,
    );

    expect(container.textContent).toContain("当前没有执行任何脚本");
  });

  // 4. summary says no files written
  it("shows safety confirmation: no files written", () => {
    const draft = createTestDraft();
    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={vi.fn()}
        onReturnToSkill={vi.fn()}
      />,
    );

    expect(container.textContent).toContain("当前没有写入任何文件");
  });

  // 5. back returns to input/edit
  it("calls onBack when '返回修改' button is clicked", () => {
    const onBack = vi.fn();
    const onReturnToSkill = vi.fn();
    const draft = createTestDraft();

    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={onBack}
        onReturnToSkill={onReturnToSkill}
      />,
    );

    // Use querySelector to find the back button
    const backButton = container.querySelector('[data-testid="exec-summary-back"]');
    expect(backButton).toBeTruthy();
    fireEvent.click(backButton!);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onReturnToSkill).not.toHaveBeenCalled();
  });

  // 5b. return to skill calls onReturnToSkill
  it("calls onReturnToSkill when '回到 Skill' button is clicked", () => {
    const onBack = vi.fn();
    const onReturnToSkill = vi.fn();
    const draft = createTestDraft();

    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={onBack}
        onReturnToSkill={onReturnToSkill}
      />,
    );

    const returnButton = container.querySelector('[data-testid="exec-summary-return-skill"]');
    expect(returnButton).toBeTruthy();
    fireEvent.click(returnButton!);
    expect(onReturnToSkill).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
  });

  // 6. no IPC calls are made
  it("does not make any IPC calls on mount", () => {
    // Store original
    const origDescriptor = Object.getOwnPropertyDescriptor(window, "electronAPI");
    
    // Spy on electronAPI access
    let accessed = false;
    Object.defineProperty(window, "electronAPI", {
      get: () => {
        accessed = true;
        return undefined;
      },
      configurable: true,
    });

    try {
      const draft = createTestDraft();
      render(
        <ExecutionSummaryPanel
          draft={draft}
          onBack={vi.fn()}
          onReturnToSkill={vi.fn()}
        />,
      );

      expect(accessed).toBe(false);
    } finally {
      // Restore original
      if (origDescriptor) {
        Object.defineProperty(window, "electronAPI", origDescriptor);
      } else {
        delete (window as any).electronAPI;
      }
    }
  });

  // ── Additional: input summary shows provided values ───────────────────

  it("displays input summary with file and directory info", () => {
    const draft = createTestDraft();
    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={vi.fn()}
        onReturnToSkill={vi.fn()}
      />,
    );

    expect(container.textContent).toContain("/path/to/input.txt");
    expect(container.textContent).toContain("/path/to/output");
    expect(container.textContent).toContain("result.log");
    expect(container.textContent).toContain("处理完成后保存日志");
  });

  // ── Additional: safety section shows gate reviewed ────────────────────

  it("shows safety gate reviewed status", () => {
    const draft = createTestDraft();
    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={vi.fn()}
        onReturnToSkill={vi.fn()}
      />,
    );

    expect(container.textContent).toContain("已经过 Runtime Gate");
  });

  // ── Additional: placeholder result areas ──────────────────────────────

  it("shows placeholder result areas with correct text", () => {
    const draft = createTestDraft();
    const { container } = render(
      <ExecutionSummaryPanel
        draft={draft}
        onBack={vi.fn()}
        onReturnToSkill={vi.fn()}
      />,
    );

    expect(container.textContent).toContain("输出文件");
    expect(container.textContent).toContain("等待生成");
    expect(container.textContent).toContain("等待执行");
    // Note: the rendered component uses "错　误" (with ideographic space) not "错误"
    expect(container.textContent).toContain("错　误");
  });
});