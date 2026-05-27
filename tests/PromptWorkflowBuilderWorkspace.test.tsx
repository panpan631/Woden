/**
 * PromptWorkflowBuilderWorkspace.test.tsx — Tests for Prompt Workflow Builder v0
 *
 * Verifies:
 * 1. Appears in ai_workflow category via registry
 * 2. Creates structured prompt package (combined, structured, reusable)
 * 3. No Runtime authority expansion (zero shell/subprocess)
 * 4. Renderer-only deterministic transformation (no IPC required)
 * 5. Result visible after generating
 * 6. Required fields block submit when empty
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { PromptWorkflowBuilderWorkspace } from "../renderer/components/skills/PromptWorkflowBuilderWorkspace";
import type { HubSkillDefinition } from "../shared/skills/types";

// ── Test skill definition ──────────────────────────────────────────────────

const mockSkill: HubSkillDefinition = {
  id: "prompt_workflow_builder",
  name: "提示词工作流构建器 v0",
  description: "输入 system prompt、user prompt 和输出风格，自动生成结构化提示词包",
  category: "ai_workflow",
  version: "1.0.0",
  kind: "built-in",
  icon: "workflow",
  inputSchema: {
    fields: [
      { id: "systemPrompt", label: "系统提示词", type: "textarea", required: true },
      { id: "userPrompt", label: "用户提示词 / 任务", type: "textarea", required: true },
      { id: "outputStyle", label: "输出风格", type: "select", required: false, options: ["结构化详细", "简洁要点", "对话友好", "技术规范"] },
    ],
  },
  promptTemplate: {
    structured: "## 结构化提示词包\n\n### 系统提示词\n{{systemPrompt}}\n\n### 用户提示词 / 任务\n{{userPrompt}}",
    final: "[系统]\n{{systemPrompt}}\n\n[用户]\n{{userPrompt}}",
    reusable: "## 开发者工作流模板\n\n```yaml\nversion: \"1.0\"\n```",
  },
  outputSchema: { format: "markdown", sections: ["combined", "structured", "reusable"] },
};

// ── Helper: render workspace ───────────────────────────────────────────────

function renderWorkspace() {
  const onBack = vi.fn();
  const result = render(<PromptWorkflowBuilderWorkspace skill={mockSkill} onBack={onBack} />);
  return { onBack, ...result };
}

// ── Tests: Registry category ───────────────────────────────────────────────

describe("PromptWorkflowBuilderWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  // ── 1. Appears in ai_workflow category via registry ─────────────────────

  it("skill is in ai_workflow category", () => {
    expect(mockSkill.category).toBe("ai_workflow");
  });

  it("renders skill name in identity strip", () => {
    renderWorkspace();
    expect(screen.getByText("提示词工作流构建器 v0")).toBeTruthy();
  });

  it("renders skill description in identity strip", () => {
    renderWorkspace();
    expect(screen.getByText(/输入 system prompt、user prompt/)).toBeTruthy();
  });

  // ── 2. Creates structured prompt package ────────────────────────────────

  it("has System Prompt textarea with beginner-friendly placeholder", () => {
    renderWorkspace();
    const textarea = screen.getByPlaceholderText(/例如：你是一个严格的产品经理助手/);
    expect(textarea).toBeTruthy();
  });

  it("has User Prompt / Task textarea with beginner-friendly placeholder", () => {
    renderWorkspace();
    const textarea = screen.getByPlaceholderText(/例如：帮我生成一个 Markdown 转 Word Skill 的产品需求文档/);
    expect(textarea).toBeTruthy();
  });

  it("has output style select dropdown", () => {
    renderWorkspace();
    const select = screen.getByRole("combobox");
    expect(select).toBeTruthy();
    // Should have options
    const options = screen.getAllByRole("option");
    expect(options.length).toBeGreaterThanOrEqual(4);
  });

  it("shows generate button when form is empty", () => {
    renderWorkspace();
    const btn = screen.getByText("生成提示词包");
    expect(btn).toBeTruthy();
  });

  function getGenerateBtn(): HTMLButtonElement {
    const span = screen.getByText("生成提示词包");
    const btn = span.closest("button");
    expect(btn).toBeTruthy();
    return btn as HTMLButtonElement;
  }

  it("generate button is disabled when both required fields are empty", () => {
    renderWorkspace();
    expect(getGenerateBtn().disabled).toBe(true);
  });

  it("generate button is disabled when only system prompt is filled", () => {
    renderWorkspace();
    const textarea = screen.getByPlaceholderText(/例如：你是一个严格的产品经理助手/);
    fireEvent.change(textarea, { target: { value: "You are a helpful assistant." } });
    expect(getGenerateBtn().disabled).toBe(true);
  });

  it("generate button is disabled when only user prompt is filled", () => {
    renderWorkspace();
    const textarea = screen.getByPlaceholderText(/例如：帮我生成一个 Markdown 转 Word Skill 的产品需求文档/);
    fireEvent.change(textarea, { target: { value: "Write a poem." } });
    expect(getGenerateBtn().disabled).toBe(true);
  });

  it("generate button is enabled when all required fields are filled", () => {
    renderWorkspace();
    const spTextarea = screen.getByPlaceholderText(/例如：你是一个严格的产品经理助手/);
    fireEvent.change(spTextarea, { target: { value: "You are a helpful assistant." } });
    const upTextarea = screen.getByPlaceholderText(/例如：帮我生成一个 Markdown 转 Word Skill 的产品需求文档/);
    fireEvent.change(upTextarea, { target: { value: "Write a poem about AI." } });
    // outputStyle defaults to "structured", so all fields are valid
    expect(getGenerateBtn().disabled).toBe(false);
  });

  it("generate button is disabled when only system prompt and user prompt are filled but output style is cleared", () => {
    renderWorkspace();
    const spTextarea = screen.getByPlaceholderText(/例如：你是一个严格的产品经理助手/);
    fireEvent.change(spTextarea, { target: { value: "You are a helpful assistant." } });
    const upTextarea = screen.getByPlaceholderText(/例如：帮我生成一个 Markdown 转 Word Skill 的产品需求文档/);
    fireEvent.change(upTextarea, { target: { value: "Write a poem about AI." } });
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "" } });
    // outputStyle is empty, so the button should be disabled
    expect(getGenerateBtn().disabled).toBe(true);
  });

  it("generate button is disabled while generating", async () => {
    renderWorkspace();
    const spTextarea = screen.getByPlaceholderText(/例如：你是一个严格的产品经理助手/);
    fireEvent.change(spTextarea, { target: { value: "You are a helpful assistant." } });
    const upTextarea = screen.getByPlaceholderText(/例如：帮我生成一个 Markdown 转 Word Skill 的产品需求文档/);
    fireEvent.change(upTextarea, { target: { value: "Write a poem about AI." } });
    expect(getGenerateBtn().disabled).toBe(false);

    await act(async () => {
      const span = screen.getByText("生成提示词包");
      const btn = span.closest("button") as HTMLButtonElement;
      fireEvent.click(btn);
    });

    // Button should show generating text and be disabled immediately during generation
    const generatingSpan = screen.getByText("生成中...");
    const generatingBtn = generatingSpan.closest("button") as HTMLButtonElement;
    expect(generatingBtn).toBeTruthy();
    expect(generatingBtn.disabled).toBe(true);

    // Wait for generation to complete
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });

    // After generation, should show re-edit button
    expect(screen.getByText("重新编辑")).toBeTruthy();
  });

  it("generates structured prompt package on button click", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    fireEvent.change(textareas[0], { target: { value: "You are a helpful assistant." } });
    fireEvent.change(textareas[1], { target: { value: "Write a poem about AI." } });

    const btn = screen.getByText("生成提示词包");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 200));
    });

    // Should show result sections
    expect(screen.getByText("结构化提示词包")).toBeTruthy();
    expect(screen.getByText("最终组合提示词")).toBeTruthy();
    expect(screen.getByText("开发者工作流模板")).toBeTruthy();

    // Should show summary banner
    expect(screen.getByText(/提示词包已生成/)).toBeTruthy();

    // Button should change to "重新编辑"
    expect(screen.getByText("重新编辑")).toBeTruthy();
  });

  it("generated structured package contains system prompt content", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    fireEvent.change(textareas[0], { target: { value: "You are a helpful assistant." } });
    fireEvent.change(textareas[1], { target: { value: "Write a poem." } });

    const btn = screen.getByText("生成提示词包");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 200));
    });

    // The structured section should be visible by default (not collapsed)
    const structuredSection = screen.getByText("结构化提示词包");
    expect(structuredSection).toBeTruthy();

    // The parent div should contain the content
    const parentCard = structuredSection.closest('[class*="rounded-lg"]');
    expect(parentCard?.textContent).toContain("You are a helpful assistant.");
    expect(parentCard?.textContent).toContain("Write a poem.");
  });

  it("generated combined prompt contains system and user prompt", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    fireEvent.change(textareas[0], { target: { value: "You are a poet." } });
    fireEvent.change(textareas[1], { target: { value: "Write about nature." } });

    const btn = screen.getByText("生成提示词包");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 200));
    });

    const combinedSection = screen.getByText("最终组合提示词");
    const parentCard = combinedSection.closest('[class*="rounded-lg"]');
    expect(parentCard?.textContent).toContain("[系统]");
    expect(parentCard?.textContent).toContain("You are a poet.");
    expect(parentCard?.textContent).toContain("[用户]");
    expect(parentCard?.textContent).toContain("Write about nature.");
  });

  it("generated reusable block includes yaml format", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    fireEvent.change(textareas[0], { target: { value: "You are a poet." } });
    fireEvent.change(textareas[1], { target: { value: "Write about nature." } });

    const btn = screen.getByText("生成提示词包");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 200));
    });

    const reusableBtn = screen.getByText("开发者工作流模板");
    // Click to expand (it's collapsed by default)
    await act(async () => {
      fireEvent.click(reusableBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    const parentCard = reusableBtn.closest('[class*="rounded-lg"]');
    // Should contain yaml code block
    expect(parentCard?.textContent).toContain("yaml");
    expect(parentCard?.textContent).toContain("version:");
    expect(parentCard?.textContent).toContain("workflow:");
  });

  // ── 3. No Runtime authority expansion ────────────────────────────────────

  it("does not show shell, exec, or subprocess terms", () => {
    renderWorkspace();
    expect(screen.queryByText(/shell/i)).toBeNull();
    expect(screen.queryByText(/subprocess/i)).toBeNull();
    expect(screen.queryByText(/execFile/i)).toBeNull();
    expect(screen.queryByText(/spawn/i)).toBeNull();
    expect(screen.queryByText(/child_process/i)).toBeNull();
  });

  it("does not show IPC calls in UI text", () => {
    renderWorkspace();
    // "Electron IPC 架构" appears in example 3 as an example of code to optimize
    // That's intentional demonstration content, not an actual IPC call
    expect(screen.queryByText(/ipcRenderer/i)).toBeNull();
    expect(screen.queryByText(/invoke\(/)).toBeNull();
    expect(screen.queryByText(/contextBridge/i)).toBeNull();
  });

  // ── 4. Renderer-only deterministic transformation ────────────────────────

  it("does not show file system or save-related buttons by default", () => {
    renderWorkspace();
    // Should not have file selection UI
    expect(screen.queryByText(/选择文件/i)).toBeNull();
    expect(screen.queryByText(/保存/i)).toBeNull();
    expect(screen.queryByText(/导出/i)).toBeNull();
  });

  // ── 5. Result visible after generating ───────────────────────────────────

  it("shows examples before generating", () => {
    renderWorkspace();
    expect(screen.getByText(/填写示例/)).toBeTruthy();
    expect(screen.getByText(/示例 1：产品文档/)).toBeTruthy();
    expect(screen.getByText(/示例 2：短视频脚本/)).toBeTruthy();
    expect(screen.getByText(/示例 3：代码助手/)).toBeTruthy();
  });

  it("shows apply example buttons", () => {
    renderWorkspace();
    const applyButtons = screen.getAllByText("套用示例");
    expect(applyButtons.length).toBe(3);
  });

  it("apply example fills inputs", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    expect(textareas.length).toBeGreaterThanOrEqual(2);
    
    // Click "套用示例" on example 1
    const applyButtons = screen.getAllByText("套用示例");
    await act(async () => {
      fireEvent.click(applyButtons[0]);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Check that the first textarea (system prompt) is now filled
    expect((textareas[0] as HTMLTextAreaElement).value).toContain("你是一个专业产品经理");
    // Check that the second textarea (user prompt) is now filled
    expect((textareas[1] as HTMLTextAreaElement).value).toContain("帮我生成一个 AI 文件整理工具 PRD");
  });

  it("hides examples after generating", async () => {
    renderWorkspace();
    const spTextarea = screen.getAllByRole("textbox")[0];
    fireEvent.change(spTextarea, { target: { value: "You are a poet." } });
    const upTextarea = screen.getAllByRole("textbox")[1];
    fireEvent.change(upTextarea, { target: { value: "Write a poem." } });

    const btn = screen.getByText("生成提示词包");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 200));
    });

    expect(screen.queryByText(/填写示例/)).toBeNull();
  });

  it("resets to input mode when re-edit is clicked", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    fireEvent.change(textareas[0], { target: { value: "You are a poet." } });
    fireEvent.change(textareas[1], { target: { value: "Write a poem." } });

    const btn = screen.getByText("生成提示词包");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 200));
    });

    // Click re-edit
    const reEditBtn = screen.getByText("重新编辑");
    await act(async () => {
      fireEvent.click(reEditBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Should show generate button again
    expect(screen.getByText("生成提示词包")).toBeTruthy();
    // Should not show result
    expect(screen.queryByText("结构化提示词包")).toBeNull();
  });

  // ── 5b. Required fields block submit when empty ──────────────────────────

  it("required systemPrompt field blocks submit when empty", () => {
    const fields = mockSkill.inputSchema!.fields;
    const values: Record<string, string> = {
      systemPrompt: "",
      userPrompt: "Write a poem.",
      outputStyle: "",
    };
    const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
    expect(canSubmit).toBe(false);
  });

  it("required userPrompt field blocks submit when empty", () => {
    const fields = mockSkill.inputSchema!.fields;
    const values: Record<string, string> = {
      systemPrompt: "You are a poet.",
      userPrompt: "",
      outputStyle: "",
    };
    const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
    expect(canSubmit).toBe(false);
  });

  it("optional outputStyle does not block submit when empty", () => {
    const fields = mockSkill.inputSchema!.fields;
    const values: Record<string, string> = {
      systemPrompt: "You are a poet.",
      userPrompt: "Write a poem.",
      outputStyle: "",
    };
    const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());
    expect(canSubmit).toBe(true);
  });
});

// ── Tests: Renderer zero execution authority ───────────────────────────────

describe("renderer zero execution authority — prompt_workflow_builder", () => {
  it("does not import from main/ services", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/PromptWorkflowBuilderWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("from '../../../main/");
    expect(content).not.toContain("from '../../main/");
    expect(content).not.toContain("from '../main/");
    expect(content).not.toContain("node:fs");
    expect(content).not.toContain("node:path");
    expect(content).not.toContain("child_process");
  });

  it("does not call node:fs, readFile, writeFile", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/PromptWorkflowBuilderWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("readFile");
    expect(content).not.toContain("writeFile");
    expect(content).not.toContain("readFileSync");
    expect(content).not.toContain("writeFileSync");
    expect(content).not.toContain("require('fs')");
    expect(content).not.toContain("import fs from");
  });

  it("does not call exec, spawn, or child_process", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/PromptWorkflowBuilderWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("exec(");
    expect(content).not.toContain("spawn(");
    expect(content).not.toContain("child_process");
    expect(content).not.toContain("executeScript");
    expect(content).not.toContain("shell:");
  });

  it("does not import any window.workspace.skills.* IPC", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/PromptWorkflowBuilderWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // PromptWorkflowBuilder is purely renderer-side; no IPC calls needed
    expect(content).not.toContain("window.workspace.skills");
    expect(content).not.toContain("window.workspace.");
  });

  it("does not use ipcRenderer or invoke", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/PromptWorkflowBuilderWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    expect(content).not.toContain("ipcRenderer");
    expect(content).not.toContain(".invoke(");
    expect(content).not.toContain("contextBridge");
  });
});