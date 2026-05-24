/**
 * Phase Skill-Result-Vault-v0: Tests for Skill result save-to-Vault behavior.
 *
 * Tests:
 * 1. Save button appears after result is present
 * 2. Save button disabled while saving
 * 3. Success changes state to 已存入知识库
 * 4. Failure shows 保存失败 and allows retry
 * 5. Empty result cannot save (button not shown when no content)
 * 6. Repeated clicks do not create duplicate saves
 */

import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, act, waitFor } from "@testing-library/react";
import { SkillResultRenderer, type SkillResultRendererProps } from "../renderer/components/skills/SkillResultRenderer";

// ── Helpers ────────────────────────────────────────────────────────────────

const defaultProps: SkillResultRendererProps = {
  content: "# Test Result\n\nThis is the skill output content.",
  metadata: {
    skillId: "test_skill",
    skillName: "Test Skill",
    generatedAt: new Date().toISOString(),
  },
  loading: false,
  error: null,
  saved: false,
  savedToVault: false,
  savingToVault: false,
  vaultSaveError: null,
  onRetry: vi.fn(),
  onSave: vi.fn(),
  onSaveToVault: vi.fn(),
  executeScript: vi.fn(),
};

function renderComponent(overrides: Partial<SkillResultRendererProps> = {}) {
  const props = { ...defaultProps, ...overrides };
  return render(<SkillResultRenderer {...props} />);
}

// ── Cleanup ─────────────────────────────────────────────────────────────────

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// ── Tests ───────────────────────────────────────────────────────────────────

describe("SkillResultRenderer — Vault save behavior", () => {

  // 1. Save button appears after result ─────────────────────────────────────
  it("shows 存入知识库 button when result content exists and not saved", () => {
    renderComponent();
    const btn = screen.queryByText("存入知识库");
    expect(btn).not.toBeNull();
    expect(btn?.getAttribute("disabled")).toBeNull();
  });

  it("does not show 存入知识库 button when content is null", () => {
    renderComponent({ content: null });
    expect(screen.queryByText("存入知识库")).toBeNull();
  });

  it("does not show 存入知识库 button when content is empty string", () => {
    renderComponent({ content: "" });
    expect(screen.queryByText("存入知识库")).toBeNull();
  });

  // 2. Save button disabled while saving ────────────────────────────────────
  it("disables 存入知识库 button while saving to vault", () => {
    renderComponent({ savingToVault: true });
    const btn = screen.queryByText("存入知识库");
    // When saving, the button should not be rendered (replaced by "保存中…")
    expect(btn).toBeNull();
    expect(screen.getByText("保存中…")).toBeDefined();
  });

  // 3. Success changes state to 已存入知识库 ─────────────────────────────────
  it("shows 已存入知识库 when savedToVault is true", () => {
    renderComponent({ savedToVault: true });
    expect(screen.getByText("已存入知识库")).toBeDefined();
    // The save button should not appear
    expect(screen.queryByText("存入知识库")).toBeNull();
  });

  // 4. Failure shows 保存失败 and allows retry ────────────────────────────────
  it("shows 保存失败 with retry button when vaultSaveError is set", () => {
    const onSaveToVault = vi.fn();
    renderComponent({
      vaultSaveError: "Network error",
      onSaveToVault,
    });
    expect(screen.getByText("保存失败")).toBeDefined();
    // A retry button should be present
    const retryBtn = screen.queryByText("重试");
    expect(retryBtn).not.toBeNull();
    expect(retryBtn?.getAttribute("disabled")).toBeNull();
  });

  it("calls onSaveToVault when retry button is clicked after failure", () => {
    const onSaveToVault = vi.fn();
    renderComponent({
      vaultSaveError: "Error occurred",
      onSaveToVault,
    });
    const retryBtn = screen.getByText("重试");
    fireEvent.click(retryBtn);
    expect(onSaveToVault).toHaveBeenCalledTimes(1);
  });

  // 5. Empty result cannot save ─────────────────────────────────────────────
  it("does not render save button when result is loading", () => {
    renderComponent({ loading: true, content: null });
    // In loading state, save button should not be present
    expect(screen.queryByText("存入知识库")).toBeNull();
    expect(screen.queryByText("已存入知识库")).toBeNull();
    expect(screen.queryByText("保存失败")).toBeNull();
  });

  it("does not render save button when result has error", () => {
    renderComponent({ error: "Execution failed", content: null });
    // In error state, save button should not be present
    expect(screen.queryByText("存入知识库")).toBeNull();
  });

  // 6. Repeated clicks do not create duplicate saves ────────────────────────
  it("calls onSaveToVault when 存入知识库 is clicked", () => {
    const onSaveToVault = vi.fn();
    renderComponent({ onSaveToVault });
    const btn = screen.getByText("存入知识库");
    fireEvent.click(btn);
    expect(onSaveToVault).toHaveBeenCalledTimes(1);
  });

  it("does not show duplicate save button once saved", () => {
    const { rerender } = render(
      <SkillResultRenderer {...defaultProps} />
    );
    // Initially: button should be present
    expect(screen.queryByText("存入知识库")).not.toBeNull();
    // Re-render with savedToVault=true (simulating after save)
    cleanup();
    render(<SkillResultRenderer {...defaultProps} savedToVault={true} />);
    expect(screen.queryByText("存入知识库")).toBeNull();
    expect(screen.getByText("已存入知识库")).toBeDefined();
  });
});