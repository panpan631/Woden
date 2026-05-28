/**
 * SkillPatternRenderer.integration — Integration tests for SkillPatternRenderer
 *
 * Tests focus on:
 * - Rendering all 4 pattern skeletons (interactive, file_pipeline, hybrid, launcher)
 * - Handling duplicated UI elements with getAllBy* / within() / scoped queries
 * - Flow step transitions within each pattern
 * - No real execution — renderer-only protocol verification
 *
 * Duplicate element strategy:
 * - Text like "输入工作区", "Runtime 流程", skill names may appear in
 *   identity header AND in panel sections. Use getAllByText + assertion on
 *   length > 0 or within() scope when targeting specific panels.
 */
import { describe, it, expect, afterEach, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, within, act } from "@testing-library/react";
import { SkillPatternRenderer } from "../renderer/components/skills/SkillPatternRenderer";
import type { HubSkillDefinition } from "../shared/skills/types";
import type { SkillRuntimePattern } from "../shared/skillRuntimePattern";

// ── Helpers ─────────────────────────────────────────────────────────────────

function createMockSkill(name = "测试技能"): HubSkillDefinition {
  return {
    id: `skill-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name,
    description: "这是一个测试技能描述",
    category: "文档处理",
    inputDescription: "输入文件路径",
    outputDescription: "输出文件路径",
    tags: ["test"],
    version: "1.0.0",
    author: "test",
    isBuiltin: false,
    prompt: "",
  } as HubSkillDefinition;
}

const patterns: SkillRuntimePattern[] = ["interactive", "file_pipeline", "hybrid", "launcher"];

// ── Auto-cleanup ────────────────────────────────────────────────────────────

afterEach(() => {
  cleanup();
});

// ── Shared layout tests (all patterns) ──────────────────────────────────────

describe("SkillPatternRenderer — shared layout", () => {
  for (const pattern of patterns) {
    it(`renders identity header for pattern: ${pattern}`, () => {
      const skill = createMockSkill();
      render(<SkillPatternRenderer skill={skill} pattern={pattern} />);

      // Skill name may appear in header + panels, so use getAllByText
      const nameMatches = screen.getAllByText(skill.name);
      expect(nameMatches.length).toBeGreaterThan(0);
    });
  }

  // DetailLayout patterns ("interactive", "hybrid", "launcher") show "输入工作区"
  // FilePipelineSkeleton renders its own layout with "输入配置"
  for (const pattern of ["interactive", "hybrid", "launcher"] as SkillRuntimePattern[]) {
    it(`renders 输入工作区 section label for detail-layout pattern: ${pattern}`, () => {
      const skill = createMockSkill();
      render(<SkillPatternRenderer skill={skill} pattern={pattern} />);

      const labels = screen.getAllByText("输入工作区");
      expect(labels.length).toBeGreaterThan(0);
    });
  }

  // FilePipelineSkeleton uses "输入配置" for its left column label
  it(`renders 输入配置 section label for file_pipeline`, () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="file_pipeline" />);

    const labels = screen.getAllByText("输入配置");
    expect(labels.length).toBeGreaterThan(0);
  });
});

// ── Interactive skeleton ────────────────────────────────────────────────────

describe("SkillPatternRenderer — interactive skeleton", () => {
  // InteractiveSkeleton uses setTimeout(..., 800) for async transitions
  // Use fake timers + act() advancement to control them in tests
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders empty right panel initially", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="interactive" />);

    // Placeholder text — may appear in other contexts, use getAllByText
    const placeholders = screen.getAllByText("填写输入后点击「预览操作」");
    expect(placeholders.length).toBeGreaterThan(0);
  });

  it("shows result after submit and allows back navigation", () => {
    const skill = createMockSkill();
    const onSave = vi.fn();
    render(<SkillPatternRenderer skill={skill} pattern="interactive" onSaveResult={onSave} />);

    // GenericSkillForm renders submit button — find by role with the default label
    const submitBtn = screen.getByRole("button", { name: /预览操作/ });
    expect(submitBtn).toBeDefined();
    fireEvent.click(submitBtn);

    // Advance timers to resolve the 800ms setTimeout inside InteractiveSkeleton.handleSubmit
    act(() => { vi.advanceTimersByTime(1000); });

    // After submit, result panel should appear with "结果预览" title
    const resultLabels = screen.getAllByText("结果预览");
    expect(resultLabels.length).toBeGreaterThan(0);

    // BackButton component renders "返回修改" text
    const backBtns = screen.getAllByText("返回修改");
    expect(backBtns.length).toBeGreaterThan(0);
  });

  it("calls onSaveResult when save is clicked", () => {
    const skill = createMockSkill();
    const onSave = vi.fn();
    render(<SkillPatternRenderer skill={skill} pattern="interactive" onSaveResult={onSave} />);

    // Submit to get result — use role-based button selection
    const submitBtn = screen.getByRole("button", { name: /预览操作/ });
    fireEvent.click(submitBtn);

    // Advance timers to resolve the 800ms setTimeout and reach "result" step
    act(() => { vi.advanceTimersByTime(1000); });

    // SkillResultRenderer has a save button — find by role with "保存" text
    const saveBtn = screen.getByRole("button", { name: /保存/ });
    expect(saveBtn).toBeDefined();
    fireEvent.click(saveBtn);
    expect(onSave).toHaveBeenCalled();
  });
});

// ── File Pipeline skeleton ──────────────────────────────────────────────────

describe("SkillPatternRenderer — file_pipeline skeleton", () => {
  it("renders input configuration section", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="file_pipeline" />);

    const configLabels = screen.getAllByText("输入配置");
    expect(configLabels.length).toBeGreaterThan(0);
  });

  it("renders runtime status and pipeline panels on right", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="file_pipeline" />);

    // Right panel title
    const runtimeLabels = screen.getAllByText("Runtime 准备");
    expect(runtimeLabels.length).toBeGreaterThan(0);
  });

  it("renders Runtime 请求 form in left column", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="file_pipeline" />);

    // RuntimeRequestForm header text
    const formHeaders = screen.getAllByText("Runtime 请求");
    expect(formHeaders.length).toBeGreaterThan(0);
  });
});

// ── Hybrid skeleton ─────────────────────────────────────────────────────────

describe("SkillPatternRenderer — hybrid skeleton", () => {
  it("renders initial empty state with placeholder", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="hybrid" />);

    const placeholders = screen.getAllByText("填写输入后点击「预览操作」");
    expect(placeholders.length).toBeGreaterThan(0);
  });

  it("proceeds through hybrid flow steps on confirm", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="hybrid" />);

    // Submit opens preview — GenericSkillForm button is "预览操作"
    fireEvent.click(screen.getAllByText("预览操作")[0]);

    // After submit, preview panels should render — panel header "Runtime 流程"
    const runtimeLabels = screen.getAllByText("Runtime 流程");
    expect(runtimeLabels.length).toBeGreaterThan(0);
  });
});

// ── Launcher skeleton ───────────────────────────────────────────────────────

describe("SkillPatternRenderer — launcher skeleton", () => {
  it("renders initial empty state", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="launcher" />);

    const placeholders = screen.getAllByText("填写输入后点击「预览操作」");
    expect(placeholders.length).toBeGreaterThan(0);
  });

  it("renders Runtime 流程 as right title", () => {
    const skill = createMockSkill();
    render(<SkillPatternRenderer skill={skill} pattern="launcher" />);

    const titles = screen.getAllByText("Runtime 流程");
    expect(titles.length).toBeGreaterThan(0);
  });
});

// ── Default fallback ────────────────────────────────────────────────────────

describe("SkillPatternRenderer — default fallback", () => {
  it("renders interactive skeleton for unknown pattern", () => {
    const skill = createMockSkill();
    // @ts-expect-error testing invalid pattern fallback
    render(<SkillPatternRenderer skill={skill} pattern="unknown" />);

    // Should fallback to interactive — "结果预览" is the right title
    const resultLabels = screen.getAllByText("结果预览");
    expect(resultLabels.length).toBeGreaterThan(0);
  });
});

// ── Protocol-only verification ──────────────────────────────────────────────

describe("SkillPatternRenderer — protocol-only", () => {
  for (const pattern of patterns) {
    it(`contains no direct execution text for pattern: ${pattern}`, () => {
      const skill = createMockSkill();
      const { container } = render(<SkillPatternRenderer skill={skill} pattern={pattern} />);
      const text = container.textContent ?? "";

      // "IPC" should not appear as it indicates direct IPC calls
      expect(text).not.toContain("IPC");
    });
  }
});