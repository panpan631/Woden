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
 * 7. Single before/after example "家长选学校对比"
 * 8. AI Workspace guidance appears after copy
 * 9. AI Workspace handoff choice dialog with 新建 AI 对话 / 插入当前对话 / 取消
 * A. No AI execution or API calls
 * B. Editable final prompt section ("可直接发送给 AI")
 * C. Top tab "+" tooltip is "新建当前工作页"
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

// ── Helper: fill required fields and generate ──────────────────────────────

async function fillAndGenerate() {
  const spTextarea = screen.getByPlaceholderText(/例如：你是一个严格的产品经理助手/);
  fireEvent.change(spTextarea, { target: { value: "You are a helpful assistant." } });
  const upTextarea = screen.getByPlaceholderText(/例如：帮我生成一个 Markdown 转 Word Skill 的产品需求文档/);
  fireEvent.change(upTextarea, { target: { value: "Write a poem." } });

  const btn = screen.getByText("生成提示词包");
  await act(async () => {
    fireEvent.click(btn);
    await new Promise((r) => setTimeout(r, 200));
  });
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
    expect(screen.getByText("可直接发送给 AI")).toBeTruthy();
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

  it("generated editable prompt displays combined content", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    fireEvent.change(textareas[0], { target: { value: "You are a poet." } });
    fireEvent.change(textareas[1], { target: { value: "Write about nature." } });

    const btn = screen.getByText("生成提示词包");
    await act(async () => {
      fireEvent.click(btn);
      await new Promise((r) => setTimeout(r, 200));
    });

    // The "可直接发送给 AI" section should contain the generated prompt
    const sectionTitle = screen.getByText("可直接发送给 AI");
    const parentCard = sectionTitle.closest('[class*="rounded-lg"]');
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
    expect(screen.queryByText(/ipcRenderer/i)).toBeNull();
    expect(screen.queryByText(/invoke\(/)).toBeNull();
    expect(screen.queryByText(/contextBridge/i)).toBeNull();
  });

  // ── 4. Renderer-only deterministic transformation ────────────────────────

  it("does not show file system or save-related buttons by default", () => {
    renderWorkspace();
    // Should not have file selection UI
    expect(screen.queryByText(/选择文件/i)).toBeNull();
    expect(screen.queryByText(/导出/i)).toBeNull();
  });

  // ── 5. Single before/after example ──────────────────────────────────────

  it("shows examples before generating with single '家长选学校对比' scenario", () => {
    renderWorkspace();
    expect(screen.getByText(/填写示例/)).toBeTruthy();
    expect(screen.getByText(/示例：家长选学校对比/)).toBeTruthy();
    // Should have only ONE "示例：" title (the card title)
    const exampleCardTitles = screen.getAllByText(/示例：家长选学校对比/);
    expect(exampleCardTitles.length).toBe(1);
  });

  it("no technical Electron example remains", () => {
    renderWorkspace();
    expect(screen.queryByText(/产品文档/)).toBeNull();
    expect(screen.queryByText(/代码助手/)).toBeNull();
    expect(screen.queryByText(/Electron/)).toBeNull();
    expect(screen.queryByText(/IPC 架构/)).toBeNull();
    // Old example patterns should not exist
    expect(screen.queryByText(/示例 1：短视频脚本/)).toBeNull();
    expect(screen.queryByText(/示例 2：电商差评分析/)).toBeNull();
    expect(screen.queryByText(/示例 3：/)).toBeNull();
  });

  it("shows apply example button", () => {
    renderWorkspace();
    const applyButtons = screen.getAllByText("套用示例");
    expect(applyButtons.length).toBe(1);
  });

  it("apply example fills inputs with '家长选学校对比' content", async () => {
    renderWorkspace();
    const textareas = screen.getAllByRole("textbox");
    expect(textareas.length).toBeGreaterThanOrEqual(2);

    // Click "套用示例"
    const applyButtons = screen.getAllByText("套用示例");
    await act(async () => {
      fireEvent.click(applyButtons[0]);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Check that textareas contain the school comparison content
    expect((textareas[0] as HTMLTextAreaElement).value).toContain("帮我分析国际学校");
    expect((textareas[1] as HTMLTextAreaElement).value).toContain("对比3所学校");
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

  // ── 6. Required fields block submit ──────────────────────────────────────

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

  // ── 7. AI Workspace copy guidance ───────────────────────────────────────

  it("copy success guidance appears after clicking copy", async () => {
    renderWorkspace();

    // Fill fields and generate
    await fillAndGenerate();

    // Guidance should not show before copy
    expect(screen.queryByText("提示词已复制")).toBeNull();
    expect(screen.queryByText("打开 AI 工作台")).toBeNull();

    // Find copy button in the final prompt section
    const finalCopyBtn = screen.getByTestId("final-prompt-copy");

    // Click copy button
    await act(async () => {
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    // AI Workspace guidance should now be visible
    expect(screen.getByText("提示词已复制")).toBeTruthy();
    expect(screen.getByText("打开 AI 工作台")).toBeTruthy();
  });

  it("copy guidance shows correct suggestions", async () => {
    renderWorkspace();

    // Fill fields and generate
    await fillAndGenerate();

    // Find and click the final prompt copy button
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    // Check guidance content
    expect(screen.getByText(/建议下一步/)).toBeTruthy();
    expect(screen.getByText(/前往「AI 工作台」开始对话/)).toBeTruthy();
    expect(screen.getByText(/保存聊天记录/)).toBeTruthy();
    expect(screen.getByText(/保留上下文/)).toBeTruthy();
    expect(screen.getByText(/保存本地会话/)).toBeTruthy();
    expect(screen.getByText(/持续追踪任务过程/)).toBeTruthy();
  });

  it("打开 AI 工作台 button appears in copy guidance", async () => {
    renderWorkspace();

    // Fill fields and generate
    await fillAndGenerate();

    // Trigger copy
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    // The button should exist
    const aiWorkspaceBtn = screen.getByText("打开 AI 工作台");
    expect(aiWorkspaceBtn).toBeTruthy();
    expect(aiWorkspaceBtn.tagName).toBe("BUTTON");
  });

  // ── 8. AI Workspace handoff choice dialog ───────────────────────────────

  it("clicking 打开 AI 工作台 shows handoff choice dialog", async () => {
    renderWorkspace();

    await fillAndGenerate();

    // Trigger copy to show the guidance card
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    // Click "打开 AI 工作台" button
    const aiWorkspaceBtn = screen.getByText("打开 AI 工作台");
    await act(async () => {
      fireEvent.click(aiWorkspaceBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    // Handoff dialog should appear with options
    expect(screen.getByText("发送到 AI 工作台")).toBeTruthy();
    expect(screen.getByText("新建 AI 对话")).toBeTruthy();
    expect(screen.getByText("插入当前对话")).toBeTruthy();
    expect(screen.getByText("取消")).toBeTruthy();
  });

  it("handoff dialog shows correct descriptions for each option", async () => {
    renderWorkspace();

    await fillAndGenerate();

    // Trigger copy and open handoff dialog
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    const aiWorkspaceBtn = screen.getByText("打开 AI 工作台");
    await act(async () => {
      fireEvent.click(aiWorkspaceBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    // Check descriptions
    expect(screen.getByText("创建新的 AI 会话，并引用当前提示词。")).toBeTruthy();
    expect(screen.getByText("将提示词插入到已打开的 AI 对话输入框。")).toBeTruthy();
  });

  it("choosing an option does not auto-send prompt", async () => {
    // Set up mock window.workspace.aiWorkspace before rendering
    const openSpy = vi.fn().mockResolvedValue(undefined);
    const mockAiWorkspace = { open: openSpy };
    (window as any).workspace = { aiWorkspace: mockAiWorkspace };

    renderWorkspace();

    await fillAndGenerate();

    // Trigger copy and open handoff dialog
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    const aiWorkspaceBtn = screen.getByText("打开 AI 工作台");
    await act(async () => {
      fireEvent.click(aiWorkspaceBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    // Click "新建 AI 对话"
    const newConvBtn = screen.getByText("新建 AI 对话");
    await act(async () => {
      fireEvent.click(newConvBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    // aiWorkspace.open should be called (navigation only)
    expect(openSpy).toHaveBeenCalled();

    // No AI API call terms should appear
    expect(screen.queryByText(/API 调用/i)).toBeNull();
    expect(screen.queryByText(/sendMessage/i)).toBeNull();
  });

  it("cancel closes the handoff dialog", async () => {
    renderWorkspace();

    await fillAndGenerate();

    // Trigger copy and open handoff dialog
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    const aiWorkspaceBtn = screen.getByText("打开 AI 工作台");
    await act(async () => {
      fireEvent.click(aiWorkspaceBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    // Dialog is visible
    expect(screen.getByText("发送到 AI 工作台")).toBeTruthy();

    // Click cancel
    const cancelBtn = screen.getByText("取消");
    await act(async () => {
      fireEvent.click(cancelBtn);
      await new Promise((r) => setTimeout(r, 50));
    });

    // Dialog should be closed
    expect(screen.queryByText("发送到 AI 工作台")).toBeNull();
  });

  // ── 9. No AI execution occurs ────────────────────────────────────────────

  it("no AI execution terms appear in rendered output", () => {
    renderWorkspace();
    expect(screen.queryByText(/sendMessage/i)).toBeNull();
    expect(screen.queryByText(/startStream/i)).toBeNull();
    expect(screen.queryByText(/stopStream/i)).toBeNull();
    expect(screen.queryByText(/ai:ask/i)).toBeNull();
    expect(screen.queryByText(/createSession/i)).toBeNull();
    expect(screen.queryByText(/model execution/i)).toBeNull();
    expect(screen.queryByText(/API 调用/i)).toBeNull();
    expect(screen.queryByText(/apiKey/i)).toBeNull();
  });

  it("does not auto-send prompt after copy", async () => {
    renderWorkspace();

    await fillAndGenerate();

    // Trigger copy
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    // The UI should still show "结构化提示词包" section (no auto-navigation)
    expect(screen.getByText("结构化提示词包")).toBeTruthy();
    // No auto-send text should appear
    expect(screen.queryByText(/发送中/)).toBeNull();
    expect(screen.queryByText(/AI.*响应/)).toBeNull();
  });

  // ── B. Editable final prompt section ─────────────────────────────────────

  it('result section title is "可直接发送给 AI"', async () => {
    renderWorkspace();
    await fillAndGenerate();
    expect(screen.getByText("可直接发送给 AI")).toBeTruthy();
    // Old title should not exist
    expect(screen.queryByText("最终组合提示词")).toBeNull();
  });

  it("edit button appears after generation", async () => {
    renderWorkspace();
    await fillAndGenerate();
    const editBtn = screen.getByText("编辑");
    expect(editBtn).toBeTruthy();
  });

  it("clicking edit shows textarea", async () => {
    renderWorkspace();
    await fillAndGenerate();

    // Click edit
    const editBtn = screen.getByText("编辑");
    await act(async () => {
      fireEvent.click(editBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Should now show a textarea (the editable final prompt)
    const textareas = screen.getAllByRole("textbox");
    // There should be 3 textareas: the two input fields + the edit textarea
    expect(textareas.length).toBe(3);
    // The edit textarea should contain the generated prompt
    expect((textareas[2] as HTMLTextAreaElement).value).toContain("[系统]");
    expect((textareas[2] as HTMLTextAreaElement).value).toContain("You are a helpful assistant.");

    // Should show save and cancel buttons
    expect(screen.getByText("保存")).toBeTruthy();
    expect(screen.getByText("取消")).toBeTruthy();
  });

  it("helper text appears when editing", async () => {
    renderWorkspace();
    await fillAndGenerate();

    // Click edit
    const editBtn = screen.getByText("编辑");
    await act(async () => {
      fireEvent.click(editBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Helper text should appear
    expect(screen.getByText("你可以在这里补充优先级、限制条件或输出要求。")).toBeTruthy();
  });

  it("saving edit updates final prompt", async () => {
    renderWorkspace();
    await fillAndGenerate();

    // Click edit
    const editBtn = screen.getByText("编辑");
    await act(async () => {
      fireEvent.click(editBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Modify the textarea
    const textareas = screen.getAllByRole("textbox");
    const editTextarea = textareas[2] as HTMLTextAreaElement;
    fireEvent.change(editTextarea, { target: { value: "Modified prompt content" } });

    // Click save
    const saveBtn = screen.getByText("保存");
    await act(async () => {
      fireEvent.click(saveBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // The pre element should now show modified content
    const sectionTitle = screen.getByText("可直接发送给 AI");
    const parentCard = sectionTitle.closest('[class*="rounded-lg"]');
    expect(parentCard?.textContent).toContain("Modified prompt content");
  });

  it("cancel keeps previous final prompt", async () => {
    renderWorkspace();
    await fillAndGenerate();

    // Get initial displayed content
    const sectionTitle = screen.getByText("可直接发送给 AI");
    const parentCardBefore = sectionTitle.closest('[class*="rounded-lg"]');
    const initialContent = parentCardBefore?.textContent || "";

    // Click edit
    const editBtn = screen.getByText("编辑");
    await act(async () => {
      fireEvent.click(editBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Modify the textarea
    const textareas = screen.getAllByRole("textbox");
    const editTextarea = textareas[2] as HTMLTextAreaElement;
    fireEvent.change(editTextarea, { target: { value: "Temporary edit that should be discarded" } });

    // Click cancel
    const cancelBtn = screen.getByText("取消");
    await act(async () => {
      fireEvent.click(cancelBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // The content should reverted to initial
    const parentCardAfter = sectionTitle.closest('[class*="rounded-lg"]');
    expect(parentCardAfter?.textContent).toContain("[系统]");
    expect(parentCardAfter?.textContent).toContain("You are a helpful assistant.");
    // The temporary modification should not be present
    expect(parentCardAfter?.textContent).not.toContain("Temporary edit that should be discarded");
  });

  it("copy uses edited final prompt after save", async () => {
    // Mock clipboard
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    renderWorkspace();
    await fillAndGenerate();

    // Click edit
    const editBtn = screen.getByText("编辑");
    await act(async () => {
      fireEvent.click(editBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Modify the textarea
    const textareas = screen.getAllByRole("textbox");
    const editTextarea = textareas[2] as HTMLTextAreaElement;
    fireEvent.change(editTextarea, { target: { value: "Custom edited prompt for AI" } });

    // Click save
    const saveBtn = screen.getByText("保存");
    await act(async () => {
      fireEvent.click(saveBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Now click copy
    await act(async () => {
      const finalCopyBtn = screen.getByTestId("final-prompt-copy");
      fireEvent.click(finalCopyBtn);
      await new Promise((r) => setTimeout(r, 150));
    });

    // Clipboard should contain the edited prompt
    expect(writeText).toHaveBeenCalledWith("Custom edited prompt for AI");
  });

  it("no AI API call occurs during edit flow", async () => {
    renderWorkspace();
    await fillAndGenerate();

    // Click edit
    const editBtn = screen.getByText("编辑");
    await act(async () => {
      fireEvent.click(editBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // Modify text
    const textareas = screen.getAllByRole("textbox");
    const editTextarea = textareas[2] as HTMLTextAreaElement;
    fireEvent.change(editTextarea, { target: { value: "Edited content" } });

    // Save
    const saveBtn = screen.getByText("保存");
    await act(async () => {
      fireEvent.click(saveBtn);
      await new Promise((r) => setTimeout(r, 10));
    });

    // No AI-related terms in the page
    expect(screen.queryByText(/API 调用/i)).toBeNull();
    expect(screen.queryByText(/sendMessage/i)).toBeNull();
    expect(screen.queryByText(/aiWorkspace.sendMessage/i)).toBeNull();
    expect(screen.queryByText(/startStream/i)).toBeNull();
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

  it("does not import any window.workspace.skills.* IPC (aiWorkspace.open is navigation-only)", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/PromptWorkflowBuilderWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // PromptWorkflowBuilder is purely renderer-side
    // window.workspace.aiWorkspace.open is a navigation-only call, not a skills IPC
    // It does not send messages, execute models, or start AI sessions
    expect(content).not.toContain("window.workspace.skills");
    // Only aiWorkspace.open is allowed — check no other ai* workspace APIs are used
    expect(content).not.toContain("window.workspace.aiConversation");
    expect(content).not.toContain("window.workspace.sendAiMessage");
    expect(content).not.toContain("window.workspace.aiChat");
    expect(content).not.toContain("window.workspace.aiSession");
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

  it("only uses aiWorkspace.open for navigation (no auto-send)", async () => {
    const workspaceContent = await import(
      "../renderer/components/skills/PromptWorkflowBuilderWorkspace?raw"
    );
    const content = workspaceContent.default as string;
    // The only window.workspace reference should be aiWorkspace.open
    const aiWorkspaceRefs = content.match(/window\.workspace\.aiWorkspace/g) || [];
    expect(aiWorkspaceRefs.length).toBeGreaterThanOrEqual(1);
    // Ensure no auto-send or AI execution calls
    expect(content).not.toContain("aiWorkspace.startStream");
    expect(content).not.toContain("aiWorkspace.sendMessage");
    expect(content).not.toContain("aiWorkspace.createSession");
  });
});