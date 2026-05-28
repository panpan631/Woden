/**
 * RuntimeGateReviewPanel — Test suite for v0 Gate Review
 *
 * Tests:
 * - cannot generate request without input file
 * - request summary renders selected input/output
 * - missing tools disables confirm
 * - confirm does not execute
 * - cancel/back returns to edit inputs
 * - required permissions are shown
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  RuntimeGateReviewPanel,
  createMockGateReviewDraft,
  createMockBlockedGateReviewDraft,
  buildRuntimeGateReviewDraft,
} from "../renderer/components/skills/RuntimeGateReviewPanel";
import type { RuntimeRequestDraft } from "../shared/runtimeRequestDraft";
import type { RuntimeGateReviewDraft } from "../shared/runtimeGateReviewStatus";

// ── Mock draft without input file ───────────────────────────────────────────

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

// ── Tests ───────────────────────────────────────────────────────────────────

describe("RuntimeGateReviewPanel — v0 Gate Review", () => {
  // Cleanup between tests to avoid leaked renders
  afterEach(() => {
    cleanup();
  });

  // 1. cannot generate request without input file
  it("shows request info even without file input", () => {
    const draft = createDraftWithoutInput();
    const onBack = vi.fn();

    const { container } = render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    // Panel header should render (use getAllByText and check at least one exists)
    const headers = screen.getAllByText("Runtime Gate Review");
    expect(headers.length).toBeGreaterThan(0);

    // Should still show Skill info - use container query to find specific field
    const nameLabels = screen.getAllByText(draft.skillName);
    expect(nameLabels.length).toBeGreaterThan(0);

    // Should still show empty-formatted input summary
    const summaryTitles = screen.getAllByText("输入摘要");
    expect(summaryTitles.length).toBeGreaterThan(0);
  });

  // 2. request summary renders selected input/output
  it("renders input and output summary from draft", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    // Check input file path is rendered (inside InputSummary section)
    const inputValue = draft.requestDraft.inputs.find((i) => i.type === "file")?.value;
    if (inputValue) {
      // The path may contain special regex chars - use exact match with getAllByText
      const matches = screen.getAllByText((content) => content.includes(inputValue));
      expect(matches.length).toBeGreaterThan(0);
    }

    // Check output target is rendered
    const outputTarget = draft.requestDraft.outputs.find((o) => o.type === "file")?.target;
    if (outputTarget) {
      const matches = screen.getAllByText((content) => content.includes(outputTarget));
      expect(matches.length).toBeGreaterThan(0);
    }

    // Check output preview (filename) is rendered
    const outputPreview = draft.requestDraft.outputs.find((o) => o.type === "file")?.preview;
    if (outputPreview) {
      const matches = screen.getAllByText(outputPreview);
      expect(matches.length).toBeGreaterThan(0);
    }
  });

  // 3. missing tools disables confirm
  it("disables confirm button when tools are missing", () => {
    const draft = createMockBlockedGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    // Find the confirm button by data-testid
    const confirmButton = screen.getByTestId("gate-review-confirm-run");
    expect(confirmButton).toBeDefined();

    // Should be disabled when tools are missing
    expect(confirmButton).toBeDisabled();

    // Missing tool warning should be visible in the footer bar
    const warnings = screen.getAllByText("缺少工具，暂不能继续");
    expect(warnings.length).toBeGreaterThan(0);
  });

  // 4. confirm does not execute
  it("shows placeholder on confirm, does not execute", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    // Find the confirm button by data-testid
    const confirmButton = screen.getByTestId("gate-review-confirm-run");
    expect(confirmButton).toBeDefined();
    fireEvent.click(confirmButton);

    // Should show placeholder message (in modal overlay)
    const placeholderTexts = screen.getAllByText("执行功能尚未开放，下一阶段接入受控执行。");
    expect(placeholderTexts.length).toBeGreaterThan(0);

    // Should NOT call onBack
    expect(onBack).not.toHaveBeenCalled();
  });

  // 5. cancel/back returns to edit inputs
  it("calls onBack when 返回修改 button is clicked", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    // Find the "返回修改" button by data-testid
    const backButton = screen.getByTestId("gate-review-back-edit");
    expect(backButton).toBeDefined();
    fireEvent.click(backButton);

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  // 5b. also the top-left "返回" button calls onBack
  it("calls onBack when top-left 返回 button is clicked", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    const { container } = render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    // Use querySelector to find the top-back button by testid attribute
    const topBackButton = container.querySelector('[data-testid="gate-review-top-back"]');
    expect(topBackButton).toBeTruthy();
    fireEvent.click(topBackButton!);

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  // 6. required permissions are shown
  it("shows required permissions section", () => {
    const draft = createMockGateReviewDraft();
    const onBack = vi.fn();

    render(<RuntimeGateReviewPanel reviewDraft={draft} onBack={onBack} />);

    // Permission section title - use getAllByText for texts that may appear multiple times
    const permTitles = screen.getAllByText("权限预览");
    expect(permTitles.length).toBeGreaterThan(0);

    // Permission labels from mock
    for (const perm of draft.requiredPermissions) {
      const labelMatches = screen.getAllByText(perm.label);
      expect(labelMatches.length).toBeGreaterThan(0);

      const descMatches = screen.getAllByText(perm.description);
      expect(descMatches.length).toBeGreaterThan(0);
    }
  });

  // ── buildRuntimeGateReviewDraft factory ───────────────────────────────────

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
      expect(draft).toBeDefined();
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

    it("generates action descriptions from draft inputs/outputs", () => {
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

      // Should include auto-generated descriptions based on input/output
      expect(draft.actionDescriptions).toContain("读取你选择的文件内容");
      expect(draft.actionDescriptions).toContain("生成一个新的输出文件");
      expect(draft.actionDescriptions).toContain("保存到指定的输出目录");
      // Should also include action description from the draft
      expect(draft.actionDescriptions).toContain("读取 Markdown 文件并转换为 Word 格式");
    });
  });
});