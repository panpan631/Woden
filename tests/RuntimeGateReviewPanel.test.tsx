import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  RuntimeGateReviewPanel,
  buildRuntimeGateReviewDraft,
  createMockBlockedGateReviewDraft,
  createMockGateReviewDraft,
} from "../renderer/components/skills/RuntimeGateReviewPanel";
import type { RuntimeGateReviewDraft } from "../shared/runtimeGateReviewStatus";
import type { RuntimeRequestDraft } from "../shared/runtimeRequestDraft";

function createDraftWithoutInput(): RuntimeGateReviewDraft {
  const baseMock = createMockGateReviewDraft();
  return {
    ...baseMock,
    requestDraft: {
      ...baseMock.requestDraft,
      inputs: [
        {
          id: "in-text",
          label: "文本输入",
          type: "text",
          value: "",
          required: true,
        },
      ],
    },
  };
}

describe("RuntimeGateReviewPanel", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows request info even without file input", () => {
    const draft = createDraftWithoutInput();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    expect(screen.getAllByText("Runtime Gate Review").length).toBeGreaterThan(0);
    expect(screen.getAllByText(draft.skillName).length).toBeGreaterThan(0);
    expect(screen.getAllByText("输入摘要").length).toBeGreaterThan(0);
  });

  it("renders input and output summary from draft", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    const inputValue = draft.requestDraft.inputs.find((i) => i.type === "file")?.value;
    if (inputValue) {
      expect(screen.getAllByText((content) => content.includes(inputValue)).length).toBeGreaterThan(0);
    }

    const outputTarget = draft.requestDraft.outputs.find((o) => o.type === "file")?.target;
    if (outputTarget) {
      expect(screen.getAllByText((content) => content.includes(outputTarget)).length).toBeGreaterThan(0);
    }

    const outputPreview = draft.requestDraft.outputs.find((o) => o.type === "file")?.preview;
    if (outputPreview) {
      expect(screen.getAllByText(outputPreview).length).toBeGreaterThan(0);
    }
  });

  it("disables confirm button when tools are missing", () => {
    const draft = createMockBlockedGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    expect(screen.getByTestId("gate-review-confirm-run")).toBeDisabled();
    expect(screen.getAllByText("缺少工具，暂不能继续").length).toBeGreaterThan(0);
  });

  it("shows placeholder on confirm, does not execute", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    fireEvent.click(screen.getByTestId("gate-review-confirm-run"));

    expect(screen.getAllByText("执行功能尚未开放，下一阶段接入受控执行。").length).toBeGreaterThan(0);
    expect(onBack).not.toHaveBeenCalled();
  });

  it("calls onBack when footer back button is clicked", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    fireEvent.click(screen.getByTestId("gate-review-back-edit"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("calls onBack when top back button is clicked", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    fireEvent.click(screen.getByTestId("gate-review-top-back"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("shows required permissions section", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    expect(screen.getAllByText("权限预览").length).toBeGreaterThan(0);

    for (const perm of draft.requiredPermissions) {
      expect(screen.getAllByText(perm.label).length).toBeGreaterThan(0);
      expect(screen.getAllByText(perm.description).length).toBeGreaterThan(0);
    }
  });

  describe("buildRuntimeGateReviewDraft", () => {
    it("creates a valid review draft from a RuntimeRequestDraft", () => {
      const requestDraft: RuntimeRequestDraft = {
        id: "test-draft-001",
        skillId: "skill-test",
        skillName: "测试技能",
        pattern: "file_pipeline",
        state: "draft",
        riskLevel: "safe",
        summary: "测试请求",
        inputs: [
          {
            id: "in-file",
            label: "输入文件",
            type: "file",
            value: "/test/file.md",
            required: true,
          },
        ],
        outputs: [
          {
            id: "out-file",
            label: "输出文件",
            type: "file",
            target: "/test/output/",
            preview: "result.docx",
          },
        ],
        actions: [
          {
            id: "act-gen",
            label: "生成文件",
            category: "generate",
            description: "测试生成文件",
            riskLevel: "safe",
            enabled: true,
          },
        ],
        requiresConfirmation: false,
        readOnly: false,
        confirmationCompleted: false,
        environmentValidated: false,
        generatedAt: new Date().toISOString(),
      };

      const draft = buildRuntimeGateReviewDraft(requestDraft, "测试技能", "文档处理");
      expect(draft.skillName).toBe("测试技能");
      expect(draft.skillCategory).toBe("文档处理");
      expect(draft.runtimePattern).toBe("file_pipeline");
      expect(draft.requestDraft.id).toBe("test-draft-001");
      expect(draft.status).toBe("draft_generated");
      expect(draft.actionDescriptions.length).toBeGreaterThan(0);
      expect(draft.requiredTools.length).toBe(3);
      expect(draft.requiredPermissions.length).toBe(2);
    });

    it("allows overriding tools and permissions via options", () => {
      const requestDraft: RuntimeRequestDraft = {
        id: "test-draft-002",
        skillId: "skill-test",
        skillName: "测试技能",
        pattern: "file_pipeline",
        state: "draft",
        riskLevel: "safe",
        summary: "测试请求",
        inputs: [
          {
            id: "in-file",
            label: "输入文件",
            type: "file",
            value: "/test/file.md",
            required: true,
          },
        ],
        outputs: [
          {
            id: "out-file",
            label: "输出文件",
            type: "file",
            target: "/test/output/",
            preview: "result.docx",
          },
        ],
        actions: [],
        requiresConfirmation: false,
        readOnly: false,
        confirmationCompleted: false,
        environmentValidated: false,
        generatedAt: new Date().toISOString(),
      };

      const customTools = [
        { name: "python", label: "Python", status: "missing" as const },
        { name: "docker", label: "Docker", status: "available" as const },
      ];
      const customPermissions = [
        {
          id: "read_input_file",
          label: "读取输入文件",
          description: "读取文件内容",
        },
      ];

      const draft = buildRuntimeGateReviewDraft(requestDraft, "测试技能", "文档处理", {
        tools: customTools,
        permissions: customPermissions,
      });

      expect(draft.requiredTools).toEqual(customTools);
      expect(draft.requiredPermissions).toEqual(customPermissions);
    });

    it("generates action descriptions from draft inputs and outputs", () => {
      const requestDraft: RuntimeRequestDraft = {
        id: "test-draft-003",
        skillId: "skill-test",
        skillName: "Markdown 转 Word",
        pattern: "file_pipeline",
        state: "draft",
        riskLevel: "safe",
        summary: "转换 Markdown 到 Word",
        inputs: [
          {
            id: "in-file",
            label: "输入文件",
            type: "file",
            value: "/docs/readme.md",
            required: true,
          },
        ],
        outputs: [
          {
            id: "out-file",
            label: "输出文件",
            type: "file",
            target: "/docs/output/",
            preview: "readme.docx",
          },
        ],
        actions: [
          {
            id: "act-convert",
            label: "转换文档",
            category: "generate",
            description: "读取 Markdown 文件并转换为 Word 格式",
            riskLevel: "safe",
            enabled: true,
          },
        ],
        requiresConfirmation: false,
        readOnly: false,
        confirmationCompleted: false,
        environmentValidated: false,
        generatedAt: new Date().toISOString(),
      };

      const draft = buildRuntimeGateReviewDraft(requestDraft, "Markdown 转 Word", "文档处理");

      expect(draft.actionDescriptions).toContain("读取你选择的文件内容");
      expect(draft.actionDescriptions).toContain("生成一个新的输出文件");
      expect(draft.actionDescriptions).toContain("保存到指定的输出目录");
      expect(draft.actionDescriptions).toContain("读取 Markdown 文件并转换为 Word 格式");
    });
  });
});
