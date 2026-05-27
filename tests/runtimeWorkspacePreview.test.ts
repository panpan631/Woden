/**
 * Runtime Workspace Preview v0 — Tests
 *
 * Tests for the deterministic RuntimeMappingPlan → RuntimeWorkspacePreview builder.
 *
 * ===== BOUNDARIES =====
 * - Tests verify preview logic only, NO execution
 * - NO IPC calls, NO shell commands, NO file I/O
 * - All test inputs are pure RuntimeMappingPlan objects
 * - NO execution verification (next phase)
 */

import { describe, it, expect } from "vitest";
import type { SkillDraft } from "../shared/skillDraft";
import { mapSkillDraftToRuntimePlan } from "../shared/skillDraftRuntimeMapping";
import {
  buildRuntimeWorkspacePreview,
  validateRuntimeWorkspacePreview,
  type RuntimeWorkspacePreview,
  type PreviewStatus,
} from "../shared/runtimeWorkspacePreview";

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Create a minimal SkillDraft for testing purposes.
 */
function createTestDraft(overrides: Partial<SkillDraft> & {
  sourceIntentUserGoal: string;
}): SkillDraft {
  return {
    id: "sd_test_" + overrides.sourceIntentUserGoal.slice(0, 8).replace(/\s+/g, "_"),
    proposedSkillName: "Test Skill",
    domain: "",
    capabilityCategory: "viewer" as any,
    capabilityType: "viewer",
    riskType: "read_only",
    authorityBoundary: "local_read_only" as any,
    approvalState: "pending_review" as any,
    inputTypes: [],
    outputTypes: [],
    allowedActions: [],
    forbiddenActions: [],
    isReadOnly: true,
    requiresUserConfirmation: false,
    requiresPreview: false,
    missingInfo: [],
    reviewStatus: "draft" as any,
    ...overrides,
  };
}

/**
 * Create a complete preview for testing validation edge cases.
 */
function createTestPreview(overrides: Partial<RuntimeWorkspacePreview> & {
  planId: string;
}): RuntimeWorkspacePreview {
  return {
    workspaceName: "Test Workspace",
    runtimePattern: "inspection",
    requiredUserInputs: [],
    expectedOutputs: ["environment_report"],
    requiredEnvironment: [],
    permissionBoundaries: ["读取环境信息"],
    preExecutionChecklist: ["确认输入文件/内容已就绪", "确认输出路径可用", "确认环境检测不会触发安全警告"],
    previewStatus: "ready_preview",
    ...overrides,
  };
}

// ── 1. new_output plan creates preview ──────────────────────────────────

describe("new_output plan → preview", () => {
  it("creates ready_preview from new_output plan", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("ready_preview");
    expect(preview.workspaceName).toContain("Markdown 转 Word");
    expect(preview.workspaceName).toContain("新输出");
    expect(preview.runtimePattern).toBe("new_output");
    expect(preview.requiredUserInputs).toContain("input_file");
    expect(preview.expectedOutputs).toContain("output_file");
    expect(preview.permissionBoundaries.length).toBeGreaterThan(0);
    expect(preview.preExecutionChecklist.length).toBeGreaterThan(0);
    expect(preview.blockedReason).toBeUndefined();
  });

  it("preview includes 预览 / 不执行 badge indicator pattern", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    // ready_preview is the status that signals "预览 / 不执行"
    expect(preview.previewStatus).toBe("ready_preview");
  });

  it("preview never includes executable fields", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    const previewAny = preview as Record<string, unknown>;
    expect(previewAny.script).toBeUndefined();
    expect(previewAny.code).toBeUndefined();
    expect(previewAny.handler).toBeUndefined();
    expect(previewAny.callback).toBeUndefined();
    expect(previewAny.run).toBeUndefined();
    expect(previewAny.execute).toBeUndefined();
    expect(previewAny.shell).toBeUndefined();
    expect(previewAny.process).toBeUndefined();
  });
});

// ── 2. ai_workflow plan creates preview ────────────────────────────────

describe("ai_workflow plan → preview", () => {
  it("creates needs_more_info preview from ai_workflow plan", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "我想做一个把会议录音整理成销售总结的工具",
      proposedSkillName: "会议录音销售总结",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("needs_more_info");
    expect(preview.workspaceName).toContain("会议录音销售总结");
    expect(preview.workspaceName).toContain("AI 工作流");
    expect(preview.runtimePattern).toBe("ai_workflow");
    expect(preview.requiredUserInputs).toContain("text_or_audio_input");
    expect(preview.expectedOutputs).toContain("summary_document");
    expect(preview.requiredEnvironment).toContain("ai_provider");
    expect(preview.blockedReason).toBeTruthy();
    expect(preview.blockedReason).toContain("需要补充信息");
  });

  it("creates needs_more_info for CSV analysis ai_workflow", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "分析 CSV 表格数据",
      proposedSkillName: "数据分析工具",
      capabilityType: "data_processing",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("needs_more_info");
    expect(preview.runtimePattern).toBe("ai_workflow");
    expect(preview.blockedReason).toBeTruthy();
  });
});

// ── 3. inspection plan creates preview ──────────────────────────────────

describe("inspection plan → preview", () => {
  it("creates ready_preview preview from inspection plan", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测当前电脑上 Python 的版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("ready_preview");
    expect(preview.workspaceName).toContain("Python 版本检测");
    expect(preview.workspaceName).toContain("检测");
    expect(preview.runtimePattern).toBe("inspection");
    expect(preview.requiredUserInputs).toHaveLength(0);
    expect(preview.expectedOutputs).toContain("environment_report");
    expect(preview.permissionBoundaries).toContain("不可安装依赖");
    expect(preview.permissionBoundaries).toContain("不可运行未经审核的脚本");
    expect(preview.blockedReason).toBeUndefined();
  });

  it("creates ready_preview for Node version check", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测 Node.js 版本",
      proposedSkillName: "Node 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("ready_preview");
    expect(preview.runtimePattern).toBe("inspection");
  });

  it("creates ready_preview for FFmpeg check", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检查 FFmpeg 是否安装",
      proposedSkillName: "FFmpeg 检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("ready_preview");
    expect(preview.runtimePattern).toBe("inspection");
  });

  it("preview includes required permission boundaries", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测当前电脑上 Python 的版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.permissionBoundaries).toContain("读取环境信息");
    expect(preview.permissionBoundaries).toContain("不可安装依赖");
    expect(preview.permissionBoundaries).toContain("不可运行未经审核的脚本");
  });

  it("preview includes pre-execution checklist", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测当前电脑上 Python 的版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.preExecutionChecklist).toContain("确认输入文件/内容已就绪");
    expect(preview.preExecutionChecklist).toContain("确认输出路径可用");
    expect(preview.preExecutionChecklist).toContain("确认环境检测不会触发安全警告");
  });
});

// ── 4. unsupported plan creates unsupported preview ─────────────────────

describe("unsupported plan → unsupported preview", () => {
  it("creates unsupported preview from rejected draft", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "some rejected intent",
      proposedSkillName: "Rejected Skill",
      reviewStatus: "rejected" as any,
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("unsupported");
    expect(preview.blockedReason).toBeTruthy();
    expect(preview.blockedReason).toContain("暂不支持");
  });

  it("creates unsupported preview from delete risk type", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "删除一些文件",
      proposedSkillName: "文件删除",
      capabilityType: "file_workflow",
      riskType: "delete",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("unsupported");
    expect(preview.workspaceName).toContain("暂不支持");
  });

  it("creates unsupported preview from vague intent", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "帮我搞一下这个",
      proposedSkillName: "新 Skill 草稿",
      capabilityType: "unknown",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("unsupported");
    expect(preview.blockedReason).toBeTruthy();
  });

  it("unsupported preview has checklist with blocked warning", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "删除一些文件",
      proposedSkillName: "文件删除",
      capabilityType: "file_workflow",
      riskType: "delete",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.preExecutionChecklist).toContain("⛔ 当前版本暂不支持创建该 Runtime 工作区");
  });
});

// ── 5. missingInfo plan creates needs_more_info preview ──────────────────

describe("missingInfo plan → needs_more_info preview", () => {
  it("creates needs_more_info preview from vague conversion plan", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "帮我转换一个文件格式",
      proposedSkillName: "文件格式转换",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.previewStatus).toBe("needs_more_info");
    expect(preview.blockedReason).toBeTruthy();
    expect(preview.blockedReason).toContain("需要补充信息");
  });

  it("needs_more_info preview lists missing info in checklist", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "帮我转换一个文件格式",
      proposedSkillName: "文件格式转换",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    // Should have at least one checklist item with ⚠ prefix
    const warningItems = preview.preExecutionChecklist.filter(item => item.includes("⚠"));
    expect(warningItems.length).toBeGreaterThanOrEqual(1);
  });

  it("needs_more_info preview has blockedReason", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "帮我转换一个文件格式",
      proposedSkillName: "文件格式转换",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(preview.blockedReason).toBeTruthy();
    expect(typeof preview.blockedReason).toBe("string");
  });
});

// ── 6. Preview includes "预览 / 不执行" semantics ──────────────────────

describe("Preview includes 预览 / 不执行 semantics", () => {
  it("ready_preview status signals preview mode", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测当前电脑上 Python 的版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    // ready_preview means "预览 / 不执行" — it's ready to show but not to execute
    expect(preview.previewStatus).toBe("ready_preview");
    expect(preview.canCreateWorkspace).toBeUndefined();
    expect(preview.nextStep).toBeUndefined();
  });

  it("preview has no execution-related fields", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    // Preview should not contain execution fields from the plan
    expect((preview as any).canCreateRuntimeWorkspace).toBeUndefined();
    expect((preview as any).nextStep).toBeUndefined();
    expect((preview as any).script).toBeUndefined();
    expect((preview as any).code).toBeUndefined();
  });
});

// ── 7. Preview never executes anything ──────────────────────────────────

describe("Preview never executes anything", () => {
  it("all previews have zero executable fields", () => {
    const drafts = [
      createTestDraft({
        sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
        proposedSkillName: "Markdown 转 Word",
        capabilityType: "converter",
        riskType: "new_output",
      }),
      createTestDraft({
        sourceIntentUserGoal: "整理会议录音，提取关键信息",
        proposedSkillName: "会议纪要提取",
        capabilityType: "viewer",
        riskType: "read_only",
      }),
      createTestDraft({
        sourceIntentUserGoal: "检测 Python 版本",
        proposedSkillName: "Python 版本检测",
        capabilityType: "viewer",
        riskType: "read_only",
      }),
      createTestDraft({
        sourceIntentUserGoal: "帮我搞一下这个",
        proposedSkillName: "未知",
        capabilityType: "unknown",
        riskType: "read_only",
      }),
      createTestDraft({
        sourceIntentUserGoal: "删除一些文件",
        proposedSkillName: "文件删除",
        capabilityType: "file_workflow",
        riskType: "delete",
      }),
    ];

    for (const draft of drafts) {
      const plan = mapSkillDraftToRuntimePlan(draft);
      const preview = buildRuntimeWorkspacePreview(plan);

      const previewAny = preview as Record<string, unknown>;
      expect(previewAny.script).toBeUndefined();
      expect(previewAny.code).toBeUndefined();
      expect(previewAny.handler).toBeUndefined();
      expect(previewAny.callback).toBeUndefined();
      expect(previewAny.run).toBeUndefined();
      expect(previewAny.execute).toBeUndefined();
      expect(previewAny.shell).toBeUndefined();
      expect(previewAny.process).toBeUndefined();
    }
  });
});

// ── 8. No shell/subprocess/install exists ──────────────────────────────

describe("No shell/subprocess/install in preview", () => {
  it("preview never contains shell-related fields", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测 Python 版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    const str = JSON.stringify(preview);
    expect(str).not.toContain("shell");
    expect(str).not.toContain("subprocess");
    expect(str).not.toContain("child_process");
    expect(str).not.toContain("spawn");
    expect(str).not.toContain("exec");
    expect(str).not.toContain("install_dependency");
    expect(str).not.toContain("npm install");
    expect(str).not.toContain("pip install");
  });

  it("preview never contains install commands", () => {
    const drafts = [
      createTestDraft({
        sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
        proposedSkillName: "Markdown 转 Word",
        capabilityType: "converter",
        riskType: "new_output",
      }),
      createTestDraft({
        sourceIntentUserGoal: "检测 Python 版本",
        proposedSkillName: "Python 版本检测",
        capabilityType: "viewer",
        riskType: "read_only",
      }),
    ];

    for (const draft of drafts) {
      const plan = mapSkillDraftToRuntimePlan(draft);
      const preview = buildRuntimeWorkspacePreview(plan);

      const str = JSON.stringify(preview);
      expect(str).not.toContain("npm install");
      expect(str).not.toContain("pip install");
    }
  });
});

// ── Validation tests ─────────────────────────────────────────────────────

describe("validateRuntimeWorkspacePreview", () => {
  it("validates a correct ready_preview as valid", () => {
    const preview = createTestPreview({
      planId: "test_123",
      previewStatus: "ready_preview",
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("validates a correct needs_more_info preview as valid", () => {
    const preview = createTestPreview({
      planId: "test_456",
      previewStatus: "needs_more_info",
      blockedReason: "需要补充信息：不够明确",
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("validates a correct unsupported preview as valid", () => {
    const preview = createTestPreview({
      planId: "test_789",
      previewStatus: "unsupported",
      blockedReason: "当前版本暂不支持创建该 Runtime 工作区。",
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("rejects preview with missing planId", () => {
    const preview = createTestPreview({
      planId: "",
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("planId"))).toBe(true);
  });

  it("rejects preview with missing workspaceName", () => {
    const preview = createTestPreview({
      planId: "test",
      workspaceName: "",
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("workspaceName"))).toBe(true);
  });

  it("rejects ready_preview without permissionBoundaries", () => {
    const preview = createTestPreview({
      planId: "test",
      previewStatus: "ready_preview",
      permissionBoundaries: [],
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("permissionBoundary"))).toBe(true);
  });

  it("rejects ready_preview without preExecutionChecklist", () => {
    const preview = createTestPreview({
      planId: "test",
      previewStatus: "ready_preview",
      preExecutionChecklist: [],
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("preExecutionChecklist"))).toBe(true);
  });

  it("rejects needs_more_info without blockedReason", () => {
    const preview = createTestPreview({
      planId: "test",
      previewStatus: "needs_more_info",
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("blockedReason"))).toBe(true);
  });

  it("rejects unsupported without blockedReason", () => {
    const preview = createTestPreview({
      planId: "test",
      previewStatus: "unsupported",
    });

    const result = validateRuntimeWorkspacePreview(preview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("blockedReason"))).toBe(true);
  });

  it("rejects preview with executable fields", () => {
    const preview = createTestPreview({
      planId: "test",
      previewStatus: "ready_preview",
    }) as any;

    preview.script = "console.log('evil')";
    preview.code = "malicious";
    preview.execute = true;

    const result = validateRuntimeWorkspacePreview(preview as RuntimeWorkspacePreview);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("script"))).toBe(true);
    expect(result.issues.some((i) => i.includes("code"))).toBe(true);
    expect(result.issues.some((i) => i.includes("execute"))).toBe(true);
  });
});

// ── Determinism ─────────────────────────────────────────────────────────

describe("Determinism: identical input → identical output", () => {
  it("produces identical preview for identical plan", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测电脑上安装的 Python 版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview1 = buildRuntimeWorkspacePreview(plan);
    const preview2 = buildRuntimeWorkspacePreview(plan);

    expect(preview1).toEqual(preview2);
  });

  it("produces different previews for different patterns", () => {
    const draft1 = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const draft2 = createTestDraft({
      sourceIntentUserGoal: "检测电脑上安装的 Python 版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan1 = mapSkillDraftToRuntimePlan(draft1);
    const plan2 = mapSkillDraftToRuntimePlan(draft2);
    const preview1 = buildRuntimeWorkspacePreview(plan1);
    const preview2 = buildRuntimeWorkspacePreview(plan2);

    expect(preview1.previewStatus).not.toBe(preview2.previewStatus);
  });
});

// ── Preview structure completeness ──────────────────────────────────────

describe("Preview structure completeness", () => {
  it("all previews have all required fields", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    expect(typeof preview.planId).toBe("string");
    expect(typeof preview.workspaceName).toBe("string");
    expect(typeof preview.runtimePattern).toBe("string");
    expect(Array.isArray(preview.requiredUserInputs)).toBe(true);
    expect(Array.isArray(preview.expectedOutputs)).toBe(true);
    expect(Array.isArray(preview.requiredEnvironment)).toBe(true);
    expect(Array.isArray(preview.permissionBoundaries)).toBe(true);
    expect(Array.isArray(preview.preExecutionChecklist)).toBe(true);
    expect(preview.blockedReason === undefined || typeof preview.blockedReason === "string").toBe(true);
    expect(["ready_preview", "needs_more_info", "unsupported"]).toContain(preview.previewStatus);
  });

  it("all previews have workspaceName in Chinese", () => {
    const drafts = [
      createTestDraft({
        sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
        proposedSkillName: "Markdown 转 Word",
        capabilityType: "converter",
        riskType: "new_output",
      }),
      createTestDraft({
        sourceIntentUserGoal: "整理会议录音，提取关键信息",
        proposedSkillName: "会议纪要提取",
        capabilityType: "viewer",
        riskType: "read_only",
      }),
      createTestDraft({
        sourceIntentUserGoal: "检测 Python 版本",
        proposedSkillName: "Python 版本检测",
        capabilityType: "viewer",
        riskType: "read_only",
      }),
      createTestDraft({
        sourceIntentUserGoal: "分析 CSV 表格数据",
        proposedSkillName: "数据分析",
        capabilityType: "data_processing",
        riskType: "read_only",
      }),
    ];

    for (const draft of drafts) {
      const plan = mapSkillDraftToRuntimePlan(draft);
      const preview = buildRuntimeWorkspacePreview(plan);
      expect(preview.workspaceName.length).toBeGreaterThan(0);
      expect(preview.workspaceName).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it("all previews have preExecutionChecklist with at least 2 items", () => {
    const drafts = [
      createTestDraft({
        sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
        proposedSkillName: "Markdown 转 Word",
        capabilityType: "converter",
        riskType: "new_output",
      }),
      createTestDraft({
        sourceIntentUserGoal: "检测 Python 版本",
        proposedSkillName: "Python 版本检测",
        capabilityType: "viewer",
        riskType: "read_only",
      }),
      createTestDraft({
        sourceIntentUserGoal: "帮我搞一下这个",
        proposedSkillName: "未知",
        capabilityType: "unknown",
        riskType: "read_only",
      }),
    ];

    for (const draft of drafts) {
      const plan = mapSkillDraftToRuntimePlan(draft);
      const preview = buildRuntimeWorkspacePreview(plan);
      expect(preview.preExecutionChecklist.length).toBeGreaterThanOrEqual(2);
    }
  });
});

// ── never_executes invariant ────────────────────────────────────────────

describe("Never executes: invariant enforcement", () => {
  it("no literal executable key names in preview", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const preview = buildRuntimeWorkspacePreview(plan);

    // Verify that the preview type doesn't accidentally include executable field names
    const executableKeys = ["script", "code", "handler", "callback", "execute", "spawn", "subprocess", "child_process"];
    for (const key of executableKeys) {
      expect(Object.prototype.hasOwnProperty.call(preview, key)).toBe(false);
    }
    // 'run' is too broad (runtimePattern), check exact key match
    expect(Object.prototype.hasOwnProperty.call(preview, "run")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(preview, "shell")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(preview, "process")).toBe(false);
  });

  it("validation rejects previews with execute field", () => {
    const preview = createTestPreview({
      planId: "test",
      previewStatus: "ready_preview",
    }) as any;

    preview.execute = "rm -rf /";
    const result = validateRuntimeWorkspacePreview(preview as RuntimeWorkspacePreview);
    expect(result.valid).toBe(false);
  });
});