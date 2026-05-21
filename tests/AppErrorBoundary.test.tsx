// @ts-nocheck — vitest/esbuild handles this file; tsc doesn't need to validate it.
/**
 * Tests for AppErrorBoundary — global renderer error boundary.
 *
 * Verifies:
 * - Children render normally when no error
 * - Child render error triggers fallback UI
 * - Fallback includes reload button
 * - Technical detail toggle does not crash
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { AppErrorBoundary } from "../renderer/components/app/AppErrorBoundary";

// ── Suppress React's expected console.error during error boundary tests ─────
let originalConsoleError: typeof console.error;
let reloadSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  originalConsoleError = console.error;
  console.error = vi.fn();

  // window.location.reload is non-configurable in jsdom; mock it early
  reloadSpy = vi.fn();
  Object.defineProperty(window, "location", {
    value: { reload: reloadSpy },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  console.error = originalConsoleError;
  cleanup();
});

// ── Helper components ────────────────────────────────────────────────────────

/** A component that always renders successfully */
function NormalChild() {
  return <div data-testid="normal-child">Everything is fine</div>;
}

/** A component that throws on every render */
function BrokenChild() {
  throw new Error("TEST_ERROR: Component exploded");
}

/** A component that throws only when `shouldThrow` is true */
function ToggleChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("TEST_ERROR: Toggleable explosion");
  }
  return <div data-testid="toggle-child">Safe here</div>;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function hasText(container: HTMLElement, text: string): boolean {
  return container.textContent?.includes(text) ?? false;
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("AppErrorBoundary", () => {
  it("renders children normally when no error occurs", () => {
    const { container } = render(
      <AppErrorBoundary>
        <NormalChild />
      </AppErrorBoundary>
    );

    const child = container.querySelector('[data-testid="normal-child"]');
    expect(child).not.toBeNull();
    expect(hasText(container, "Everything is fine")).toBe(true);
  });

  it("catches child render error and shows fallback UI", () => {
    const { container } = render(
      <AppErrorBoundary>
        <BrokenChild />
      </AppErrorBoundary>
    );

    expect(hasText(container, "应用遇到错误")).toBe(true);
    expect(hasText(container, "TEST_ERROR: Component exploded")).toBe(true);
    expect(hasText(container, "很抱歉，Woden 渲染界面时遇到了一个意外错误")).toBe(true);
  });

  it("fallback includes a reload button", () => {
    const { container } = render(
      <AppErrorBoundary>
        <BrokenChild />
      </AppErrorBoundary>
    );

    const buttons = container.querySelectorAll<HTMLButtonElement>("button");
    const reloadButton = Array.from(buttons).find(
      (b) => b.textContent?.trim() === "重新加载"
    );
    expect(reloadButton).not.toBeNull();

    // Verify it triggers reload (mock window.location.reload defined in beforeEach)
    fireEvent.click(reloadButton!);
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it("technical detail toggle does not crash and shows/hides details", () => {
    const { container } = render(
      <AppErrorBoundary>
        <BrokenChild />
      </AppErrorBoundary>
    );

    const buttons = container.querySelectorAll<HTMLButtonElement>("button");
    const toggleButton = Array.from(buttons).find(
      (b) => b.textContent?.trim() === "技术详情"
    );
    expect(toggleButton).not.toBeNull();

    // Initially details should be hidden
    expect(hasText(container, "Error Stack")).toBe(false);

    // Click to show details
    fireEvent.click(toggleButton!);
    expect(hasText(container, "Error Stack")).toBe(true);
    expect(hasText(container, "Component Stack")).toBe(true);

    // Click to hide details
    fireEvent.click(toggleButton!);
    expect(hasText(container, "Error Stack")).toBe(false);
  });

  it("renders children normally when sibling does not throw", () => {
    const { container } = render(
      <AppErrorBoundary>
        <NormalChild />
        <NormalChild />
      </AppErrorBoundary>
    );

    const children = container.querySelectorAll('[data-testid="normal-child"]');
    expect(children).toHaveLength(2);
  });

  it("logs error to console.error when catching", () => {
    // spy on console.error to verify logging
    let loggedMessages: string[] = [];
    console.error = vi.fn((...args: unknown[]) => {
      loggedMessages.push(String(args[0]));
    });

    render(
      <AppErrorBoundary>
        <BrokenChild />
      </AppErrorBoundary>
    );

    expect(console.error).toHaveBeenCalled();
    const boundaryLog = loggedMessages.find((m) =>
      m.includes("[AppErrorBoundary] Render error caught:")
    );
    expect(boundaryLog).toBeDefined();
  });

  it("preserves fallback UI even with deeply nested error", () => {
    function DeepBroken() {
      return (
        <div>
          <div>
            <span>
              <BrokenChild />
            </span>
          </div>
        </div>
      );
    }

    const { container } = render(
      <AppErrorBoundary>
        <DeepBroken />
      </AppErrorBoundary>
    );

    expect(hasText(container, "应用遇到错误")).toBe(true);
    expect(hasText(container, "TEST_ERROR: Component exploded")).toBe(true);
  });

  it("does not error when toggleChild flips", () => {
    const { container, rerender } = render(
      <AppErrorBoundary>
        <ToggleChild shouldThrow={false} />
      </AppErrorBoundary>
    );

    expect(hasText(container, "Safe here")).toBe(true);
    expect(hasText(container, "应用遇到错误")).toBe(false);

    // Re-render with error — boundary should catch
    rerender(
      <AppErrorBoundary>
        <ToggleChild shouldThrow={true} />
      </AppErrorBoundary>
    );

    expect(hasText(container, "应用遇到错误")).toBe(true);
  });
});