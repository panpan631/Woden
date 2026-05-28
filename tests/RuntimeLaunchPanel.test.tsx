import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { RuntimeLaunchPanel } from "../renderer/components/skills/RuntimeLaunchPanel";
import type { LaunchPanelData } from "../shared/skills/launchTypes";

afterEach(() => {
  cleanup();
});

function makePanelData(overrides?: Partial<LaunchPanelData>): LaunchPanelData {
  return {
    name: "测试 Skill",
    description: "这是一项测试用的 Skill。",
    requiredTools: ["python", "git"],
    requiredPermissions: ["读取文件", "写入文件"],
    forbiddenActions: ["不会删除文件"],
    inputFields: [
      { label: "输入文件路径", type: "text", required: true },
    ],
    outputInfo: {
      description: "生成一份格式化的 Markdown 报告",
      format: "markdown",
    },
    ...overrides,
  };
}

describe("RuntimeLaunchPanel", () => {
  // ── 1. ready skill opens Launch Panel ──
  it("renders the launch panel when data is provided", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("测试 Skill")).toBeInTheDocument();
    expect(screen.getAllByText("这是一项测试用的 Skill。").length).toBeGreaterThanOrEqual(1);
  });

  // ── 2. Launch Panel shows required tools ──
  it("displays required tools section", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    expect(screen.getByText("python")).toBeInTheDocument();
    expect(screen.getByText("git")).toBeInTheDocument();
  });

  // ── 3. Launch Panel shows required permissions ──
  it("displays required permissions", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    expect(screen.getByText("读取文件")).toBeInTheDocument();
    expect(screen.getByText("写入文件")).toBeInTheDocument();
  });

  // ── 4. Launch Panel shows forbidden actions ──
  it("displays forbidden actions", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    expect(screen.getByText("不会删除文件")).toBeInTheDocument();
  });

  // ── 5. Launch Panel shows input preview ──
  it("displays input preview fields", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    expect(screen.getByText("输入文件路径")).toBeInTheDocument();
  });

  // ── 6. Launch Panel shows output behavior ──
  it("displays output behavior", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    expect(screen.getByText("生成一份格式化的 Markdown 报告")).toBeInTheDocument();
  });

  // ── 7. Launch Panel shows safety notice ──
  it("displays safety notice", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    // Safety notice header
    expect(screen.getByText("安全提示")).toBeInTheDocument();
  });

  // ── 8. Launch Panel shows Gate confirmation section ──
  it("displays the runtime gate preview section", () => {
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={() => {}} />,
    );

    // The "运行前请确认" header is in the Gate section
    expect(screen.getByText("运行前请确认")).toBeInTheDocument();
  });

  // ── 9. cancel button closes panel ──
  it("calls onCancel when cancel button is clicked", () => {
    const onCancel = vi.fn();
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={onCancel} onConfirm={() => {}} />,
    );

    // There are two "取消" texts — one in header close button, one in footer.
    // Click the cancel button in the footer (last button).
    const cancelButtons = screen.getAllByRole("button", { name: /取消/i });
    // Filter to find the actual "取消" text button
    const cancelBtn = screen.getAllByText("取消").find(
      (el) => el.tagName === "BUTTON" || el.closest("button"),
    );
    fireEvent.click(cancelBtn || cancelButtons[1]);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  // ── 10. confirm button calls onConfirm ──
  it("calls onConfirm when confirm button is clicked", () => {
    const onConfirm = vi.fn();
    const data = makePanelData();
    render(
      <RuntimeLaunchPanel data={data} onCancel={() => {}} onConfirm={onConfirm} />,
    );

    const confirmBtn = screen.getByRole("button", { name: /确认运行/i });
    fireEvent.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  // ── 11. confirm does not trigger execution side-effect ──
  it("confirm does not trigger cancellation (v0 placeholder)", () => {
    // In v0, confirm just calls onConfirm. No execution happens.
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <RuntimeLaunchPanel data={makePanelData()} onCancel={onCancel} onConfirm={onConfirm} />,
    );

    const confirmBtn = screen.getByRole("button", { name: /确认运行/i });
    fireEvent.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled(); // not cancelled — confirmed
  });

  // ── 12. renders both cancel and confirm footer buttons ──
  it("renders footer buttons", () => {
    render(
      <RuntimeLaunchPanel data={makePanelData()} onCancel={() => {}} onConfirm={() => {}} />,
    );

    // Footer "取消" button (the second button with cancel text)
    const cancelTexts = screen.getAllByText("取消");
    expect(cancelTexts.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: /确认运行/i })).toBeInTheDocument();
  });

  // ── 13. escape/overlay click also cancels ──
  it("calls onCancel when overlay is clicked", () => {
    const onCancel = vi.fn();
    const data = makePanelData();
    const { container } = render(
      <RuntimeLaunchPanel data={data} onCancel={onCancel} onConfirm={() => {}} />,
    );

    // Click the overlay (the fixed container)
    const overlay = container.firstElementChild as HTMLElement;
    fireEvent.click(overlay);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});