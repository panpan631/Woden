/**
 * Phase Skill-0: Tests for renderer/SkillsPage.tsx and related skill components.
 *
 * Tests:
 * 1. Renders 技能中心 heading
 * 2. Shows Product Thinking skill card
 * 3. Clicking 打开 shows skill viewer
 * 4. Clicking 返回技能列表 returns to skill list
 */

import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { SkillsPage } from "../renderer/SkillsPage";
import type { SkillDefinition } from "../shared/skills/types";

// ── Mock window.workspace.skills API ────────────────────────────────────────

const mockSkills: SkillDefinition[] = [
  {
    id: "product-thinking",
    name: "产品思考框架",
    description: "产品经理全流程思考工具，覆盖构建与分析两种模式",
    category: "产品",
    version: "1.0.0",
    kind: "built-in" as const,
    icon: "🧠",
    entryFile: "pm_thinking.html",
  },
];

const mockList = vi.fn<() => Promise<SkillDefinition[]>>();
const mockGet = vi.fn();
const mockGetEntryPath = vi.fn();

// Mock the preload API before any imports
vi.stubGlobal("window", {
  ...window,
  workspace: {
    skills: {
      list: mockList,
      get: mockGet,
      getEntryPath: mockGetEntryPath,
    },
  },
});

// ── Cleanup ─────────────────────────────────────────────────────────────────

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// ── Tests ───────────────────────────────────────────────────────────────────

describe("SkillsPage", () => {
  beforeEach(() => {
    mockList.mockResolvedValue(mockSkills);
    mockGet.mockResolvedValue(mockSkills[0]);
    mockGetEntryPath.mockResolvedValue("file:///path/to/renderer/assets/pm_thinking.html");
  });

  // 1. Renders 技能中心 heading ──────────────────────────────────────────

  it("renders 技能中心 heading", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    expect(screen.getByText("技能中心")).toBeDefined();
  });

  // 2. Shows Product Thinking skill card ─────────────────────────────────

  it("shows Product Thinking skill card", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Skill name should be visible
    expect(screen.getByText("产品思考框架")).toBeDefined();
    // Description should be visible
    expect(
      screen.getByText("产品经理全流程思考工具，覆盖构建与分析两种模式")
    ).toBeDefined();
    // Category badge should be visible
    expect(screen.getByText("产品")).toBeDefined();
    // At least one 打开 button should exist
    const openButtons = screen.getAllByText("打开");
    expect(openButtons.length).toBeGreaterThanOrEqual(1);
  });

  // 3. Clicking 打开 shows skill viewer ──────────────────────────────────

  it("clicking 打开 shows skill viewer", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Click the 打开 button
    const openButton = screen.getByText("打开");
    await act(async () => {
      fireEvent.click(openButton);
    });

    // Should show the skill viewer (返回技能列表 button appears)
    expect(screen.getByText("返回技能列表")).toBeDefined();
    // The skill name should still be visible in the viewer
    expect(screen.getByText("产品思考框架")).toBeDefined();
  });

  // 4. Clicking 返回技能列表 returns to skill list ──────────────────────

  it("clicking 返回技能列表 returns to skill list", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // First open a skill
    const openButton = screen.getByText("打开");
    await act(async () => {
      fireEvent.click(openButton);
    });

    // Verify we're in the viewer
    expect(screen.getByText("返回技能列表")).toBeDefined();

    // Click 返回技能列表
    const backButton = screen.getByText("返回技能列表");
    await act(async () => {
      fireEvent.click(backButton);
    });

    // Should be back at the skill list with 技能中心 heading
    expect(screen.getByText("技能中心")).toBeDefined();
    // Should show the skill card again
    expect(screen.getByText("产品思考框架")).toBeDefined();
    // Should NOT show 返回技能列表 anymore
    expect(screen.queryByText("返回技能列表")).toBeNull();
  });
});
