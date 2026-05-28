import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { RuntimeLaunchConfirmation } from "../renderer/components/skills/RuntimeLaunchConfirmation";

afterEach(() => {
  cleanup();
});

describe("RuntimeLaunchConfirmation", () => {
  // ── 1. confirmation renders the placeholder message ──
  it("renders the skill name and placeholder message", () => {
    render(
      <RuntimeLaunchConfirmation skillName="测试 Skill" onDismiss={() => {}} />,
    );

    expect(screen.getByText("测试 Skill")).toBeInTheDocument();
    expect(screen.getByText("执行功能尚未开放，下一阶段接入 Runtime。")).toBeInTheDocument();
  });

  // ── 2. dismiss button hides the toast ──
  it("calls onDismiss when dismiss button is clicked", () => {
    const onDismiss = vi.fn();
    render(
      <RuntimeLaunchConfirmation skillName="测试 Skill" onDismiss={onDismiss} />,
    );

    fireEvent.click(screen.getByTestId("runtime-launch-confirmation-dismiss"));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  // ── 3. auto-dismisses after 4 seconds ──
  it("auto-dismisses after 4 seconds", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(
      <RuntimeLaunchConfirmation skillName="测试 Skill" onDismiss={onDismiss} />,
    );

    expect(onDismiss).not.toHaveBeenCalled();

    // Advance time by 4 seconds
    act(() => {
      vi.advanceTimersByTime(4000);
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  // ── 4. confirmation toast has test id ──
  it("has the correct test id", () => {
    render(
      <RuntimeLaunchConfirmation skillName="测试 Skill" onDismiss={() => {}} />,
    );

    expect(screen.getByTestId("runtime-launch-confirmation")).toBeInTheDocument();
  });

  // ── 5. confirm does not execute (v0 placeholder) ──
  it("shows placeholder message without execution authority", () => {
    // This test verifies that the confirmation message explicitly says
    // "执行功能尚未开放" — confirming no execution happens in v0.
    render(
      <RuntimeLaunchConfirmation skillName="任何 Skill" onDismiss={() => {}} />,
    );

    const message = screen.getByText("执行功能尚未开放，下一阶段接入 Runtime。");
    expect(message).toBeInTheDocument();
    expect(message.textContent).toContain("尚未开放");
  });
});