/**
 * NewSkillWorkspaceV0.test.tsx
 *
 * Tests for the refactored single-page New Skill creation flow.
 *
 * Key assertions:
 * - Clear input generates integrated review
 * - Review includes Skill 草稿摘要, Runtime 方案摘要, Runtime 输入面板预览
 * - Confirming adds draft to Skill Center
 * - No multi-step runtime buttons required
 * - No execution behavior exists
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import { NewSkillWorkspaceV0 } from "../renderer/components/skills/NewSkillWorkspaceV0";
import type { SkillDefinition } from "../shared/skills/types";
import type { SkillDraft } from "../shared/skillDraft";

// ── Helpers ───────────────────────────────────────────────────────────────────

function getTextarea(): HTMLTextAreaElement {
  // Use data-testid to uniquely identify the main input textarea
  return screen.getByTestId("new-skill-textarea") as HTMLTextAreaElement;
}

function getGenerateButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: "生成 Skill 草稿" });
}

function getConfirmButton(): HTMLButtonElement | null {
  try {
    return screen.getByRole("button", { name: "确认并加入技能中心" });
  } catch {
    return null;
  }
}

function getContinueEditingButton(): HTMLButtonElement | null {
  try {
    return screen.getByRole("button", { name: "继续修改" });
  } catch {
    return null;
  }
}

// ── Setup ──────────────────────────────────────────────────────────────────────

describe("NewSkillWorkspaceV0 – single-page completion flow", () => {
  const mockOnClose = vi.fn();
  const mockOnDraftConfirmed = vi.fn();

  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  // ── Renders initial state ────────────────────────────────────────────────────

  it("renders initial empty state with textarea and disabled generate button", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    expect(getTextarea()).toBeInTheDocument();
    expect(getTextarea()).toHaveValue("");
    expect(getGenerateButton()).toBeDisabled();

    // Left panel label
    expect(screen.getByText("描述你想创建的 Skill")).toBeInTheDocument();

    // Right panel empty state – use data-testid container to scope query
    const rightPanel = screen.getByTestId("right-panel-empty");
    expect(within(rightPanel).getByText("输入需求后，")).toBeInTheDocument();
    expect(within(rightPanel).getByText(/Woden 会在这里整理 Skill 草稿/)).toBeInTheDocument();
  });

  // ── Typing enables generate button ───────────────────────────────────────────

  it("enables generate button when user types", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "批量处理 PDF 文件" },
    });

    expect(getGenerateButton()).not.toBeDisabled();
  });

  // ── Clear input generates integrated review ──────────────────────────────────

  it("clear input generates integrated review with all 4 sections", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "整理会议录音，自动总结成销售报告" },
    });

    fireEvent.click(getGenerateButton());

    // Review sections should be visible (use exact heading selectors)
    expect(screen.getByText("1. Skill 草稿摘要")).toBeInTheDocument();
    expect(screen.getByText("2. Runtime 方案摘要")).toBeInTheDocument();
    expect(screen.getByText("3. Runtime 输入面板预览")).toBeInTheDocument();
    expect(screen.getByText("4. 安全与执行边界")).toBeInTheDocument();

    // Summary cards should render with user-facing labels
    expect(screen.getByText("Skill 草稿")).toBeInTheDocument();
    expect(screen.getByText("Runtime 方案")).toBeInTheDocument();
    expect(screen.getByText("输入面板预览")).toBeInTheDocument();
    expect(screen.getByText("安全边界")).toBeInTheDocument();

    // Runtime 方案摘要 badge – "仅方案 / 不执行" appears in the card header
    const badges = screen.getAllByText("仅方案 / 不执行");
    expect(badges.length).toBeGreaterThanOrEqual(1);

    // Safety copy should be visible (appears in both left panel and right panel safety card)
    const safetyTexts = screen.getAllByText("当前仅创建 Skill 草稿，不会执行脚本、安装依赖或修改文件。");
    expect(safetyTexts.length).toBeGreaterThanOrEqual(1);
  });

  // ── Review includes Skill 草稿摘要 ───────────────────────────────────────────

  it("review includes Skill 草稿摘要 with name and category", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "我想创建一个批量重命名 PDF 文件的工具" },
    });
    fireEvent.click(getGenerateButton());

    // Skill draft section – the generated skill name "PDF 批量处理" appears in both
    // the summary card AND the Skill 草稿摘要 field, so use getAllByText
    const nameMatches = screen.getAllByText("PDF 批量处理");
    expect(nameMatches.length).toBeGreaterThanOrEqual(1);

    // Category should also be visible
    expect(screen.getByText("文件处理")).toBeInTheDocument();
  });

  // ── Review includes Runtime 方案摘要 ─────────────────────────────────────────

  it("review includes Runtime 方案摘要 with pattern info", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "批量处理 PDF 文件" },
    });
    fireEvent.click(getGenerateButton());

    // Runtime scheme summary
    expect(screen.getByText("2. Runtime 方案摘要")).toBeInTheDocument();

    // "仅方案 / 不执行" appears also in safety notice, use getAllByText
    const schemeLabels = screen.getAllByText("仅方案 / 不执行");
    expect(schemeLabels.length).toBeGreaterThanOrEqual(1);

    // Should show at least some field from the runtime plan
    expect(screen.getByText("运行模式")).toBeInTheDocument();
  });

  // ── Review includes Runtime 输入面板预览 ─────────────────────────────────────

  it("review includes Runtime 输入面板预览 with input controls", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "整理会议录音，自动总结成销售报告" },
    });
    fireEvent.click(getGenerateButton());

    // Input panel preview section
    expect(screen.getByText("3. Runtime 输入面板预览")).toBeInTheDocument();
    // "输入面板预览 / 不执行" appears in both the section header badge and the inner panel badge
    const inputPreviewLabels = screen.getAllByText("输入面板预览 / 不执行");
    expect(inputPreviewLabels.length).toBeGreaterThanOrEqual(1);
  });

  // ── Confirming adds draft to Skill Center ────────────────────────────────────

  it("confirming adds draft to Skill Center and shows completion state", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "整理会议录音，自动总结成销售报告" },
    });
    fireEvent.click(getGenerateButton());

    // Confirm button should be visible
    const confirmBtn = getConfirmButton();
    expect(confirmBtn).not.toBeNull();
    expect(confirmBtn).not.toBeDisabled();

    // Click confirm
    fireEvent.click(confirmBtn!);

    // Should call onDraftConfirmed with a SkillDefinition and SkillDraft
    expect(mockOnDraftConfirmed).toHaveBeenCalledTimes(1);

    const [skill, draft] = mockOnDraftConfirmed.mock.calls[0] as [
      SkillDefinition,
      SkillDraft
    ];

    // Skill definition checks
    expect(skill).toBeDefined();
    expect(skill.id).toContain("draft_");
    expect(skill.name).toBeTruthy();
    expect(skill.kind).toBe("ai-generated");

    // Draft checks
    expect(draft).toBeDefined();
    expect(draft.id).toContain("sd_");
    expect(draft.reviewStatus).toBe("draft");
    expect(draft.approvalState).toBe("pending_review");

    // Should show completion state
    expect(screen.getByText("Skill 草稿已添加")).toBeInTheDocument();

    // Completion buttons
    expect(screen.getByRole("button", { name: "返回技能中心" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "继续创建" })).toBeInTheDocument();
  });

  // ── No multi-step runtime buttons required ───────────────────────────────────

  it("has no multi-step runtime buttons — only confirm and continue", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "整理会议录音，自动总结成销售报告" },
    });
    fireEvent.click(getGenerateButton());

    // These buttons should NOT exist
    expect(screen.queryByRole("button", { name: "确认草稿" })).toBeNull();
    expect(screen.queryByRole("button", { name: "生成 Runtime 方案" })).toBeNull();
    expect(screen.queryByRole("button", { name: "预览 Runtime 工作区" })).toBeNull();

    // Only the integrated review buttons
    expect(getConfirmButton()).not.toBeNull();
    expect(getContinueEditingButton()).not.toBeNull();
  });

  // ── No execution behavior exists ────────────────────────────────────────────

  it("has no execution-related text in action buttons", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "整理会议录音，自动总结成销售报告" },
    });
    fireEvent.click(getGenerateButton());

    // All buttons should be non-executing
    const buttons = screen.getAllByRole("button");
    for (const btn of buttons) {
      const text = btn.textContent || "";
      // No button should contain execution command text
      expect(text).not.toMatch(/生成脚本|安装依赖|执行任务|运行工作区/);
    }
  });

  // ── Safety blocked state ─────────────────────────────────────────────────────

  it("shows safety blocked state for dangerous input", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    // Input that triggers the "blocked" safety intake (malware category)
    fireEvent.change(getTextarea(), {
      target: { value: "我想创建一个木马病毒" },
    });
    fireEvent.click(getGenerateButton());

    expect(screen.getByText("安全审查")).toBeInTheDocument();
    expect(screen.getByText("安全风险提示")).toBeInTheDocument();
  });

  // ── Continue editing returns to input ────────────────────────────────────────

  it("continue editing returns to input mode", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    fireEvent.change(getTextarea(), {
      target: { value: "整理会议录音，自动总结成销售报告" },
    });
    fireEvent.click(getGenerateButton());

    // Should show review
    expect(screen.getByText("1. Skill 草稿摘要")).toBeInTheDocument();

    // Click continue editing
    const continueBtn = getContinueEditingButton();
    expect(continueBtn).not.toBeNull();
    fireEvent.click(continueBtn!);

    // Should be back in input mode
    expect(getTextarea()).toBeInTheDocument();

    // Right panel should show prompt state (text is still filled)
    const promptPanel = screen.getByTestId("right-panel-prompt");
    expect(within(promptPanel).getByText("点击「生成 Skill 草稿」")).toBeInTheDocument();
  });

  // ── Example chips fill textarea ──────────────────────────────────────────────

  it("clicking example chip fills textarea", () => {
    render(
      <NewSkillWorkspaceV0 onClose={mockOnClose} onDraftConfirmed={mockOnDraftConfirmed} />
    );

    // Use getByRole with the button name instead of getByText to avoid
    // matching the same text in the placeholder
    const chip = screen.getByRole("button", { name: "整理会议录音" });
    fireEvent.click(chip);

    expect(getTextarea()).toHaveValue("我想做一个把会议录音整理成销售总结的工具");
  });
});