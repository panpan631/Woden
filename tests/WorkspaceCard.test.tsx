/**
 * Tests for WorkspaceCard compact high-density layout.
 *
 * Verifies:
 * - Compact rendering (all rows present)
 * - Tool overflow "+N 更多"
 * - Action buttons still work
 * - Dropdown contains export/copy/delete
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WorkspaceCard, type WorkspaceCardProps } from "../renderer/components/WorkspaceCard";
import type { Workspace, WorkspaceTool } from "../shared/types";

// ── Base fixture ──────────────────────────────────────────────────────────────

function makeTool(name: string): WorkspaceTool {
  const now = new Date().toISOString();
  return { id: name, name, type: "app", target: name, createdAt: now };
}

function makeWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  const now = new Date().toISOString();
  return {
    id: 1,
    name: "测试工作空间",
    description: "这是一个用于测试的示例工作空间",
    projectFolder: "C:\\Projects\\TestApp",
    openProjectFolderOnLaunch: true,
    commands: ["npm run dev"],
    urls: ["https://github.com/test/repo"],
    files: ["prd.docx"],
    aiContext: "",
    tools: [],
    createdAt: now,
    updatedAt: now,
    ...overrides
  } as Workspace;
}

function defaultProps(overrides: Partial<WorkspaceCardProps> = {}): WorkspaceCardProps {
  return {
    workspace: makeWorkspace(),
    launching: false,
    runningTool: null,
    onLaunch: vi.fn(),
    onEdit: vi.fn(),
    onExport: vi.fn(),
    onDuplicate: vi.fn(),
    onRunTool: vi.fn(),
    ...overrides
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Helper: click a button by its aria-label attribute within the rendered container */
function clickButtonByLabel(container: HTMLElement, label: string): HTMLButtonElement | null {
  const btn = container.querySelector<HTMLButtonElement>(
    `button[aria-label="${label}"]`
  );
  if (!btn) return null;
  btn.click();
  return btn;
}

function clickButtonByText(container: HTMLElement, text: string): HTMLButtonElement | null {
  const buttons = container.querySelectorAll<HTMLButtonElement>("button");
  for (const btn of buttons) {
    if (btn.textContent?.trim() === text) return btn;
  }
  return null;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("WorkspaceCard (compact layout)", () => {

  it("renders workspace name and description", () => {
    const { container } = render(<WorkspaceCard {...defaultProps()} />);
    expect(container.textContent).toContain("测试工作空间");
    expect(container.textContent).toContain("这是一个用于测试的示例工作空间");
  });

  it("does NOT show AI badge when aiContext is empty", () => {
    const { container } = render(<WorkspaceCard {...defaultProps()} />);
    const spans = container.querySelectorAll("span");
    const aiBadges = Array.from(spans).filter(
      (el) => el.textContent === "AI" && el.classList.contains("rounded-md")
    );
    expect(aiBadges).toHaveLength(0);
  });

  it("does NOT show AI badge even when aiContext is present (badge removed)", () => {
    const props = defaultProps({ workspace: makeWorkspace({ aiContext: "Use strict mode" }) });
    const { container } = render(<WorkspaceCard {...props} />);
    expect(container.textContent).not.toContain("AI");
  });


  it("renders metadata badges for tools and links only (no path/time/commands/files)", () => {
    const ws = makeWorkspace({
      tools: [makeTool("VS Code"), makeTool("Chrome")],
      urls: ["https://example.com"],
      files: ["doc.pdf"]
    });
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws })} />);
    const text = container.textContent ?? "";
    expect(text).toContain("2 工具");
    expect(text).toContain("1 链接");
    // Should NOT show commands, files, or project path
    expect(text).not.toContain("1 命令");
    expect(text).not.toContain("1 文件");
    expect(text).not.toContain("TestApp");
  });

  it("renders More menu button and no header action buttons", () => {
    const { container } = render(<WorkspaceCard {...defaultProps()} />);
    const moreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="更多操作"]');
    expect(moreBtn).not.toBeNull();
    // Header action buttons removed — launch/edit/AI buttons no longer exist
    const launchBtn = container.querySelector<HTMLButtonElement>('button[aria-label="启动"]');
    const editBtn = container.querySelector<HTMLButtonElement>('button[aria-label="编辑"]');
    expect(launchBtn).toBeNull();
    expect(editBtn).toBeNull();
  });

  it("does NOT render AI button in header (removed)", () => {
    const { container } = render(<WorkspaceCard {...defaultProps()} />);
    const aiBtn = container.querySelector<HTMLButtonElement>('button[aria-label="AI 助手"]');
    expect(aiBtn).toBeNull();
  });

  it("calls onLaunch when card is clicked (whole-card launch)", () => {
    const onLaunch = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ onLaunch })} />);
    const card = container.querySelector('[role="button"]');
    expect(card).not.toBeNull();
    fireEvent.click(card!);
    expect(onLaunch).toHaveBeenCalledTimes(1);
  });

  it("does NOT call onLaunch when card is clicked while launching", () => {
    const onLaunch = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ onLaunch, launching: true })} />);
    const card = container.querySelector('[role="button"]');
    expect(card).not.toBeNull();
    fireEvent.click(card!);
    expect(onLaunch).not.toHaveBeenCalled();
  });

  it("calls onEdit from More menu dropdown", () => {
    const onEdit = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ onEdit })} />);
    // Open the More menu
    const moreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="更多操作"]');
    expect(moreBtn).not.toBeNull();
    fireEvent.click(moreBtn!);
    // Click "编辑" in the dropdown
    const allButtons = container.querySelectorAll<HTMLButtonElement>("button");
    const editItem = Array.from(allButtons).find(b => b.textContent?.includes("编辑"));
    expect(editItem).not.toBeNull();
    fireEvent.click(editItem!);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  // ── Tool chips ──────────────────────────────────────────────────────────────

  it("shows all tool chips when <= 4 tools", () => {
    const ws = makeWorkspace({
      tools: [makeTool("VS Code"), makeTool("Chrome"), makeTool("Terminal")]
    });
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws })} />);
    expect(container.textContent).toContain("VS Code");
    expect(container.textContent).toContain("Chrome");
    expect(container.textContent).toContain("Terminal");
    expect(container.textContent).not.toContain("更多");
  });

  it("shows first 3 chips and '+N 更多' button when > 4 tools", () => {
    const ws = makeWorkspace({
      tools: [
        makeTool("VS Code"),
        makeTool("Chrome"),
        makeTool("Terminal"),
        makeTool("Sublime"),
        makeTool("WebStorm"),
        makeTool("IntelliJ")
      ]
    });
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws })} />);
    expect(container.textContent).toContain("VS Code");
    expect(container.textContent).toContain("Chrome");
    expect(container.textContent).toContain("Terminal");
    expect(container.textContent).not.toContain("Sublime");
    expect(container.textContent).not.toContain("WebStorm");
    expect(container.textContent).toContain("+3 更多");
    // "+N 更多" should be a button, not a static span
    const moreBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("+3 更多")
    );
    expect(moreBtn).not.toBeNull();
    expect(moreBtn!.getAttribute("aria-expanded")).toBe("false");
  });

  it("clicking '+N 更多' expands to show all tools", () => {
    const ws = makeWorkspace({
      tools: [
        makeTool("VS Code"),
        makeTool("Chrome"),
        makeTool("Terminal"),
        makeTool("Sublime"),
        makeTool("WebStorm"),
        makeTool("IntelliJ")
      ]
    });
    const onRunTool = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws, onRunTool })} />);
    // Initially hidden
    expect(container.textContent).not.toContain("Sublime");

    // Click "+N 更多"
    const moreBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("+3 更多")
    );
    expect(moreBtn).not.toBeNull();
    fireEvent.click(moreBtn!);

    // Now all tools should be visible
    expect(container.textContent).toContain("Sublime");
    expect(container.textContent).toContain("WebStorm");
    expect(container.textContent).toContain("IntelliJ");
    // "+N 更多" should be gone, "收起" should appear
    expect(container.textContent).toContain("收起");
    const moreBtnsAfter = Array.from(container.querySelectorAll("button")).filter(
      (b) => b.textContent?.includes("+3 更多")
    );
    expect(moreBtnsAfter).toHaveLength(0);
    // onRunTool should NOT have been called
    expect(onRunTool).not.toHaveBeenCalled();
  });

  it("clicking '收起' collapses back to limited tool tags", () => {
    const ws = makeWorkspace({
      tools: [
        makeTool("VS Code"),
        makeTool("Chrome"),
        makeTool("Terminal"),
        makeTool("Sublime"),
        makeTool("WebStorm"),
        makeTool("IntelliJ")
      ]
    });
    const onRunTool = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws, onRunTool })} />);

    // Expand first
    const moreBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("+3 更多")
    );
    fireEvent.click(moreBtn!);
    expect(container.textContent).toContain("Sublime");

    // Now collapse
    const collapseBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("收起")
    );
    expect(collapseBtn).not.toBeNull();
    fireEvent.click(collapseBtn!);

    // Should be collapsed again
    expect(container.textContent).not.toContain("Sublime");
    expect(container.textContent).not.toContain("WebStorm");
    expect(container.textContent).not.toContain("IntelliJ");
    expect(container.textContent).toContain("VS Code");
    expect(container.textContent).toContain("Chrome");
    expect(container.textContent).toContain("Terminal");
    // onRunTool should NOT have been called
    expect(onRunTool).not.toHaveBeenCalled();
  });

  it("tool tags are still clickable when expanded", () => {
    const ws = makeWorkspace({
      tools: [
        makeTool("VS Code"),
        makeTool("Chrome"),
        makeTool("Terminal"),
        makeTool("Sublime"),
        makeTool("WebStorm"),
        makeTool("IntelliJ")
      ]
    });
    const onRunTool = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws, onRunTool })} />);

    // Expand
    const moreBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("+3 更多")
    );
    fireEvent.click(moreBtn!);

    // Click a tool that was previously hidden
    const sublimeBtn = container.querySelector<HTMLButtonElement>('button[title*="Sublime"]');
    expect(sublimeBtn).not.toBeNull();
    fireEvent.click(sublimeBtn!);
    expect(onRunTool).toHaveBeenCalledWith("Sublime");
    expect(onRunTool).toHaveBeenCalledTimes(1);
  });

  it("'收起' button has aria-expanded true", () => {
    const ws = makeWorkspace({
      tools: [
        makeTool("VS Code"),
        makeTool("Chrome"),
        makeTool("Terminal"),
        makeTool("Sublime"),
      ]
    });
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws })} />);

    const moreBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("+1 更多")
    );
    fireEvent.click(moreBtn!);

    const collapseBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("收起")
    );
    expect(collapseBtn).not.toBeNull();
    expect(collapseBtn!.getAttribute("aria-expanded")).toBe("true");
  });

  it("calls onRunTool when a tool chip is clicked", () => {
    const onRunTool = vi.fn();
    const ws = makeWorkspace({ tools: [makeTool("VS Code")] });
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws, onRunTool })} />);
    // Find the tool button by its title attribute (tooltip)
    const toolBtn = container.querySelector<HTMLButtonElement>(
      'button[title*="VS Code"]'
    );
    expect(toolBtn).not.toBeNull();
    toolBtn!.click();
    expect(onRunTool).toHaveBeenCalledWith("VS Code");
  });

  // ── Dropdown ────────────────────────────────────────────────────────────────

  it("shows three-dot dropdown with export/copy (no delete)", () => {
    const { container } = render(<WorkspaceCard {...defaultProps()} />);
    // Use fireEvent.click which goes through React's synthetic event system
    const moreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="更多操作"]');
    expect(moreBtn).not.toBeNull();
    fireEvent.click(moreBtn!);
    // After clicking, dropdown items should be visible
    expect(container.textContent).toContain("导出 JSON");
    expect(container.textContent).toContain("复制");
    expect(container.textContent).not.toContain("删除");
  });

  it("calls onExport from dropdown", () => {
    const onExport = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ onExport })} />);
    const moreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="更多操作"]');
    expect(moreBtn).not.toBeNull();
    fireEvent.click(moreBtn!);
    const allButtons = container.querySelectorAll<HTMLButtonElement>("button");
    const exportItem = Array.from(allButtons).find(b => b.textContent?.includes("导出 JSON"));
    expect(exportItem).not.toBeNull();
    fireEvent.click(exportItem!);
    expect(onExport).toHaveBeenCalledTimes(1);
  });

  it("calls onDuplicate from dropdown", () => {
    const onDuplicate = vi.fn();
    const { container } = render(<WorkspaceCard {...defaultProps({ onDuplicate })} />);
    const moreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="更多操作"]');
    expect(moreBtn).not.toBeNull();
    fireEvent.click(moreBtn!);
    const allButtons = container.querySelectorAll<HTMLButtonElement>("button");
    const copyItem = Array.from(allButtons).find(b => b.textContent?.includes("复制"));
    expect(copyItem).not.toBeNull();
    fireEvent.click(copyItem!);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
  });

  it("does NOT show delete in card dropdown (moved to sidebar)", () => {
    const { container } = render(<WorkspaceCard {...defaultProps()} />);
    const moreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="更多操作"]');
    expect(moreBtn).not.toBeNull();
    fireEvent.click(moreBtn!);
    const allButtons = container.querySelectorAll<HTMLButtonElement>("button");
    const deleteItem = Array.from(allButtons).find(b => b.textContent?.includes("删除"));
    expect(deleteItem).toBeUndefined();
  });

  // ── Loading state ─────────────────────────────────────────────────────────

  it("shows spinner next to workspace name when launching", () => {
    const { container } = render(<WorkspaceCard {...defaultProps({ launching: true })} />);
    // Launch button removed from header — spinner now appears next to name
    const card = container.querySelector('[role="button"]');
    expect(card).not.toBeNull();
    // Card has cursor-not-allowed and opacity-70 when launching
    expect(card!.className).toContain("cursor-not-allowed");
    expect(card!.className).toContain("opacity-70");
    // Spinner should be visible in the header row
    const spinners = container.querySelectorAll(".animate-spin");
    expect(spinners.length).toBeGreaterThan(0);
  });

  // ── Structure ───────────────────────────────────────────────────────────────

  it("card has compact structure (header + desc + meta + tools)", () => {
    const ws = makeWorkspace({
      tools: [makeTool("VS Code"), makeTool("Chrome"), makeTool("Terminal")]
    });
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws })} />);
    const card = container.querySelector('[role="button"]');
    expect(card).toBeTruthy();
    const allText = card?.textContent ?? "";
    expect(allText).toContain("测试工作空间");
    expect(allText).toContain("这是一个用于测试的示例工作空间");
    expect(allText).toContain("3 工具");
    expect(allText).toContain("VS Code");
  });

  it("does not render tool section when tools is empty", () => {
    const ws = makeWorkspace({ tools: [] });
    const { container } = render(<WorkspaceCard {...defaultProps({ workspace: ws })} />);
    expect(container.textContent).not.toContain("更多");
  });
});