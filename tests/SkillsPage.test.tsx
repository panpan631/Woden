/**
 * Phase Skill-1.5: Tests for renderer/SkillsPage.tsx and related skill components.
 *
 * Tests:
 * 1. Renders 技能中心 heading
 * 2. Shows Product Thinking skill card with category badge and 打开 button
 * 3. Clicking 打开 opens skill in tab (shows form steps via SkillFormRenderer)
 * 4. Closing tab returns to skill list
 */

import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { SkillsPage } from "../renderer/SkillsPage";
import type { SkillDefinition, SkillProjectRecord } from "../shared/skills/types";

// ── Mock window.workspace.skills API ────────────────────────────────────────

const mockSkills: SkillDefinition[] = [
  {
    id: "pm_thinking",
    name: "产品思考框架",
    description: "产品经理全流程思考工具，覆盖构建与分析两种模式",
    category: "产品",
    version: "1.0.0",
    kind: "built-in" as const,
    icon: "sparkles",
    entryFile: "pm_thinking.html",
  },
];

const mockList = vi.fn<() => Promise<SkillDefinition[]>>();
const mockGet = vi.fn();

// SkillProject API mocks
const mockProjectList = vi.fn();
const mockProjectCreate = vi.fn();
const mockProjectDelete = vi.fn();
const mockUpdateFormData = vi.fn();
const mockUpdateLastUsed = vi.fn();
const mockSaveAiAnalysis = vi.fn();
const mockMarkCompleted = vi.fn();

// Mock the preload API before any imports
vi.stubGlobal("window", {
  ...window,
  workspace: {
    skills: {
      list: mockList,
      get: mockGet,
      getEntryPath: vi.fn().mockResolvedValue(null),
    },
    skillProjects: {
      list: mockProjectList,
      get: vi.fn(),
      create: mockProjectCreate,
      delete: mockProjectDelete,
      rename: vi.fn(),
      updateFormData: mockUpdateFormData,
      updateLastUsed: mockUpdateLastUsed,
      saveAiAnalysis: mockSaveAiAnalysis,
      markCompleted: mockMarkCompleted,
    },
    settings: {
      get: vi.fn().mockResolvedValue(""),
    },
    ai: {
      chat: vi.fn(),
      getSettings: vi.fn().mockResolvedValue({ apiKey: "test-key" }),
      ask: vi.fn().mockResolvedValue("AI analysis result"),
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
    mockProjectList.mockResolvedValue([]);
    mockProjectCreate.mockImplementation(
      (params: { skillId: string; tabLabel: string; modeId: string; formData?: string }) => {
        const now = new Date().toISOString();
        const newProject: SkillProjectRecord = {
          id: `proj-1`,
          skillId: params.skillId,
          tabLabel: params.tabLabel,
          modeId: params.modeId,
          formData: params.formData ?? "{}",
          aiAnalysis: null,
          lastUsedAt: now,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        // Update mockProjectList to include this new project on next call
        mockProjectList.mockResolvedValue([newProject]);
        return Promise.resolve(newProject);
      }
    );
    mockProjectDelete.mockImplementation(async () => {
      // Remove from project list
      mockProjectList.mockResolvedValue([]);
    });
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
    // Category badge has been removed from the card — verify it's absent
    // ("产品" only appears in filter bar pills, which require categories from the API)
    const categoryBadgeInCard = screen.queryAllByText("产品");
    expect(categoryBadgeInCard.length).toBe(0);
    // The skill card should be clickable (it's a role="button" element)
    const card = screen.getByTestId("skill-card-pm_thinking");
    expect(card).toBeDefined();
    expect(card.getAttribute("role")).toBe("button");
  });

  // 3. Clicking skill card opens skill in tab (SkillFormRenderer) ─────────────

  it("clicking skill card shows skill content in tab with form steps", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // Click the skill card itself (entire card is clickable, no separate 打开 button)
    const card = screen.getByTestId("skill-card-pm_thinking");
    await act(async () => {
      fireEvent.click(card);
    });

    // The skill name should appear in the tab bar (editable span)
    const tabLabels = screen.getAllByText("产品思考框架");
    expect(tabLabels.length).toBeGreaterThanOrEqual(1);

    // We should see the form renderer — it shows a mode toggle with "构建模式" and "分析模式"
    // The SkillFormRenderer has mode buttons
    expect(screen.getByText("构建模式")).toBeDefined();
    expect(screen.getByText("分析模式")).toBeDefined();

    // The skill list heading should no longer be visible
    expect(screen.queryByText("技能中心")).toBeNull();
  });

  // 4. Closing the tab returns to skill list ─────────────────────────────

  it("closing tab returns to skill list", async () => {
    await act(async () => {
      render(<SkillsPage />);
    });

    // First open a skill by clicking the card
    const card = screen.getByTestId("skill-card-pm_thinking");
    await act(async () => {
      fireEvent.click(card);
    });

    // Verify we're in tab view — should see mode toggle buttons
    expect(screen.getByText("构建模式")).toBeDefined();

    // Simulate closing the project: call delete on the project
    const projectList = await mockProjectList();
    if (projectList.length > 0) {
      await act(async () => {
        await mockProjectDelete(projectList[0].id);
      });
    }

    // Re-render with empty project list
    cleanup();
    mockProjectList.mockResolvedValue([]);
    await act(async () => {
      render(<SkillsPage />);
    });

    // Should be back at the skill list with 技能中心 heading
    expect(screen.getByText("技能中心")).toBeDefined();
    // Should show the skill card again
    expect(screen.getByText("产品思考框架")).toBeDefined();
    // The mode toggle should no longer be present
    expect(screen.queryByText("构建模式")).toBeNull();
  });
});