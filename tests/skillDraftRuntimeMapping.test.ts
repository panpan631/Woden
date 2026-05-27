/**
 * SkillDraft → Runtime Mapping v0.1 — Tests
 *
 * Tests for the deterministic SkillDraft → RuntimeMappingPlan mapper.
 *
 * ===== BOUNDARIES =====
 * - Tests verify mapping logic only, NO execution
 * - NO IPC calls, NO shell commands, NO file I/O
 * - All test inputs are pure SkillDraft objects
 * - No runtime creation verification (next phase)
 */

import { describe, it, expect } from "vitest";
import type { SkillDraft } from "../shared/skillDraft";
import {
  mapSkillDraftToRuntimePlan,
  validateRuntimeMappingPlan,
  type RuntimeMappingPlan,
} from "../shared/skillDraftRuntimeMapping";

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Create a minimal SkillDraft for testing purposes.
 * All fields are set explicitly to avoid accidental defaults.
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

// ── 1. Markdown / Word / PDF conversion → new_output ──────────────────────

describe("Rule 1: File format conversion → new_output", () => {
  it("maps markdown to word conversion draft to new_output", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("new_output");
    expect(plan.requiredInputs).toContain("input_file");
    expect(plan.expectedOutputs).toContain("output_file");
    expect(plan.requiredPermissions).toContain("read_input_file");
    expect(plan.requiredPermissions).toContain("write_new_output_file");
    expect(plan.forbiddenActions).toContain("overwrite_original");
    expect(plan.forbiddenActions).toContain("delete_files");
    expect(plan.canCreateRuntimeWorkspace).toBe(true);
    expect(plan.nextStep).toBe("ready_for_workspace");
  });

  it("maps PDF conversion draft to new_output", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "批量处理并转换 PDF 文件",
      proposedSkillName: "PDF 批量处理",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("new_output");
    expect(plan.requiredInputs).toContain("input_file");
    expect(plan.expectedOutputs).toContain("output_file");
    expect(plan.requiredPermissions).toContain("read_input_file");
    expect(plan.requiredPermissions).toContain("write_new_output_file");
    expect(plan.forbiddenActions).toContain("overwrite_original");
    expect(plan.forbiddenActions).toContain("run_unreviewed_script");
    expect(plan.canCreateRuntimeWorkspace).toBe(true);
    expect(plan.nextStep).toBe("ready_for_workspace");
  });

  it("maps conversion draft with explicit filetype to ready_for_workspace", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 转成 Word 格式",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("new_output");
    expect(plan.canCreateRuntimeWorkspace).toBe(true);
    expect(plan.nextStep).toBe("ready_for_workspace");
  });

  it("maps vague conversion draft (no filetype) to needs_more_info", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "帮我转换一个文件格式",
      proposedSkillName: "文件格式转换",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("new_output");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("needs_more_info");
    expect(plan.missingInfo.length).toBeGreaterThanOrEqual(1);
  });
});

// ── 2. Summary / Meeting / Sales → ai_workflow ──────────────────────────

describe("Rule 2: Document/Sales summary → ai_workflow", () => {
  it("maps meeting summary draft to ai_workflow", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "我想做一个把会议录音整理成销售总结的工具",
      proposedSkillName: "会议录音销售总结",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("ai_workflow");
    expect(plan.requiredInputs).toContain("text_or_audio_input");
    expect(plan.expectedOutputs).toContain("summary_document");
    expect(plan.requiredEnvironment).toContain("ai_provider");
    expect(plan.requiredPermissions).toContain("read_input_content");
    expect(plan.requiredPermissions).toContain("create_new_output");
    expect(plan.forbiddenActions).toContain("modify_original");
    expect(plan.forbiddenActions).toContain("auto_send_external_messages");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("needs_more_info");
    expect(plan.missingInfo).toContain("需要配置 AI 提供方");
  });

  it("maps sales summary draft to ai_workflow", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "整理销售会议总结",
      proposedSkillName: "销售总结工具",
      capabilityType: "data_processing",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("ai_workflow");
    expect(plan.requiredInputs).toContain("text_or_audio_input");
    expect(plan.expectedOutputs).toContain("summary_document");
    expect(plan.requiredEnvironment).toContain("ai_provider");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("needs_more_info");
  });

  it("maps meeting minutes extraction draft to ai_workflow", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "整理会议纪要，提取关键信息",
      proposedSkillName: "会议纪要提取",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("ai_workflow");
    expect(plan.nextStep).toBe("needs_more_info");
  });
});

// ── 3. Environment detection → inspection ───────────────────────────────

describe("Rule 3: Environment detection → inspection", () => {
  it("maps Python version check draft to inspection", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测当前电脑上 Python 的版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("inspection");
    expect(plan.requiredInputs).toEqual([]);
    expect(plan.expectedOutputs).toContain("environment_report");
    expect(plan.requiredPermissions).toContain("read_environment_info");
    expect(plan.forbiddenActions).toContain("install_dependencies");
    expect(plan.forbiddenActions).toContain("modify_system_path");
    expect(plan.forbiddenActions).toContain("run_unrestricted_shell");
    expect(plan.canCreateRuntimeWorkspace).toBe(true);
    expect(plan.nextStep).toBe("ready_for_workspace");
  });

  it("maps Node version check draft to inspection", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测 Node.js 版本",
      proposedSkillName: "Node 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("inspection");
    expect(plan.canCreateRuntimeWorkspace).toBe(true);
    expect(plan.nextStep).toBe("ready_for_workspace");
  });

  it("maps FFmpeg installed check draft to inspection", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检查 FFmpeg 是否安装",
      proposedSkillName: "FFmpeg 检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("inspection");
    expect(plan.canCreateRuntimeWorkspace).toBe(true);
    expect(plan.nextStep).toBe("ready_for_workspace");
  });
});

// ── 4. Data / Table analysis → ai_workflow ──────────────────────────────

describe("Rule 4: Data/Table analysis → ai_workflow", () => {
  it("maps CSV data analysis draft to ai_workflow", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "分析 CSV 表格数据",
      proposedSkillName: "数据分析工具",
      capabilityType: "data_processing",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("ai_workflow");
    expect(plan.requiredInputs).toContain("table_or_csv_input");
    expect(plan.expectedOutputs).toContain("analysis_report");
    expect(plan.requiredEnvironment).toContain("ai_provider");
    expect(plan.requiredPermissions).toContain("read_input_content");
    expect(plan.requiredPermissions).toContain("create_new_output");
    expect(plan.forbiddenActions).toContain("modify_original");
    expect(plan.forbiddenActions).toContain("delete_rows_without_confirmation");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("needs_more_info");
  });

  it("maps Excel data analysis draft to ai_workflow", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "分析 Excel 表格数据",
      proposedSkillName: "数据分析工具",
      capabilityType: "data_processing",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("ai_workflow");
    expect(plan.requiredInputs).toContain("table_or_csv_input");
    expect(plan.nextStep).toBe("needs_more_info");
  });
});

// ── 5. Unsupported drafts ───────────────────────────────────────────────

describe("Rule 5: Unsupported drafts → unsupported", () => {
  it("maps rejected drafts to unsupported", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "some rejected intent",
      proposedSkillName: "Rejected Skill",
      reviewStatus: "rejected" as any,
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("unsupported");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("unsupported");
    expect(plan.userFacingSummary).toContain("暂不支持");
  });

  it("maps delete risk type drafts to unsupported", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "删除一些文件",
      proposedSkillName: "文件删除",
      capabilityType: "file_workflow",
      riskType: "delete",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("unsupported");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("unsupported");
  });

  it("maps vague intent drafts to unsupported", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "帮我搞一下这个",
      proposedSkillName: "新 Skill 草稿",
      capabilityType: "unknown",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("unsupported");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("unsupported");
    expect(plan.missingInfo.length).toBeGreaterThanOrEqual(1);
  });

  it("maps unknown capability type drafts to unsupported", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "帮我写一个随机的东西",
      proposedSkillName: "未知能力",
      capabilityType: "unknown",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    expect(plan.runtimePattern).toBe("unsupported");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
    expect(plan.nextStep).toBe("unsupported");
  });
});

// ── Safety invariants ────────────────────────────────────────────────────

describe("Safety invariants: no execution authority", () => {
  it("never includes generated code in mapping plan", () => {
    const plan = mapSkillDraftToRuntimePlan(
      createTestDraft({
        sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
        proposedSkillName: "Markdown 转 Word",
        capabilityType: "converter",
        riskType: "new_output",
      })
    );
    const planAny = plan as Record<string, unknown>;
    expect(planAny.script).toBeUndefined();
    expect(planAny.code).toBeUndefined();
    expect(planAny.handler).toBeUndefined();
    expect(planAny.callback).toBeUndefined();
    expect(planAny.run).toBeUndefined();
    expect(planAny.execute).toBeUndefined();
    expect(planAny.shell).toBeUndefined();
    expect(planAny.process).toBeUndefined();
  });

  it("never includes install actions in allowedActions", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "转换文件成 PDF",
      proposedSkillName: "PDF 转换",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    for (const action of plan.allowedActions) {
      expect(action.toLowerCase()).not.toContain("install");
    }
  });

  it("never includes unrestricted shell in allowedActions", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测 Python 版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    for (const action of plan.allowedActions) {
      expect(action.toLowerCase()).not.toContain("unrestricted_shell");
      expect(action.toLowerCase()).not.toContain("run_script");
      expect(action.toLowerCase()).not.toContain("shell_exec");
    }
  });

  it("always includes run_unreviewed_script in forbiddenActions", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测 Node 版本",
      proposedSkillName: "Node 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.forbiddenActions).toContain("run_unreviewed_script");
  });

  it("always includes install_dependency in forbiddenActions", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "转换 Markdown 到 Word",
      proposedSkillName: "格式转换",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.forbiddenActions).toContain("install_dependency");
  });
});

// ── Validation tests ─────────────────────────────────────────────────────

describe("validateRuntimeMappingPlan", () => {
  it("validates a correct plan as valid", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测 Python 版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    const result = validateRuntimeMappingPlan(plan);

    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it("rejects plan with missing draftId", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "",
      skillName: "Test",
      runtimePattern: "inspection" as any,
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: ["environment_report"],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: true,
      nextStep: "ready_for_workspace",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(1);
  });

  it("rejects plan with invalid runtimePattern", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "invalid_pattern" as any,
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "unsupported",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("runtimePattern"))).toBe(true);
  });

  it("rejects ready_for_workspace with canCreateRuntimeWorkspace=false", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "inspection" as any,
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "ready_for_workspace",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("ready_for_workspace"))).toBe(true);
  });

  it("rejects unsupported with canCreateRuntimeWorkspace=true", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "unsupported" as any,
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: true,
      nextStep: "unsupported",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("unsupported"))).toBe(true);
  });

  it("rejects needs_more_info with empty missingInfo", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "ai_workflow" as any,
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "needs_more_info",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("needs_more_info"))).toBe(true);
  });

  it("detects install actions in allowedActions", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "inspection" as any,
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: ["install_dependency", "read_file"],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: true,
      nextStep: "ready_for_workspace",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("install"))).toBe(true);
  });
});

// ── Consistency invariants: unsupported ↔ unsupported nextStep ────────

describe("Consistency: unsupported runtimePattern ↔ unsupported nextStep", () => {
  it("enforces unsupported runtimePattern → unsupported nextStep", () => {
    // RuntimePattern is unsupported, but nextStep is different
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "unsupported",
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "ready_for_workspace",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("unsupported runtimePattern requires unsupported nextStep"))).toBe(true);
  });

  it("enforces unsupported nextStep → unsupported runtimePattern", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "ai_workflow",
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: ["text_or_audio_input"],
      expectedOutputs: ["summary_document"],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: ["read_content"],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "unsupported",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("unsupported nextStep requires unsupported runtimePattern"))).toBe(true);
  });

  it("buildMappingPlan enforces unsupported consistency automatically", () => {
    // A draft that hits the unsupported fallback must produce consistent plan
    const draft = createTestDraft({
      sourceIntentUserGoal: "some unrecognized intent that falls through all rules",
      proposedSkillName: "Fallback Skill",
      capabilityType: "file_workflow",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("unsupported");
    expect(plan.nextStep).toBe("unsupported");
    expect(plan.canCreateRuntimeWorkspace).toBe(false);
  });
});

// ── Consistency invariants: ai_workflow field completeness ──────────────

describe("Consistency: ai_workflow field completeness", () => {
  it("ai_workflow must NOT have unsupported nextStep", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "ai_workflow",
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: ["text_or_audio_input"],
      expectedOutputs: ["summary_document"],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: ["read_content"],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "unsupported",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("ai_workflow runtimePattern must not have unsupported nextStep"))).toBe(true);
  });

  it("validation rejects ai_workflow with empty requiredInputs", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "ai_workflow",
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: [],
      expectedOutputs: ["summary_document"],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: ["read_content"],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "needs_more_info",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("ai_workflow runtimePattern requires at least one requiredInput"))).toBe(true);
  });

  it("validation rejects ai_workflow with empty expectedOutputs", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "ai_workflow",
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: ["text_or_audio_input"],
      expectedOutputs: [],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: ["read_content"],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "needs_more_info",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("ai_workflow runtimePattern requires at least one expectedOutput"))).toBe(true);
  });

  it("validation rejects ai_workflow with empty allowedActions", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "ai_workflow",
      capabilityType: "viewer",
      riskType: "read_only",
      requiredInputs: ["text_or_audio_input"],
      expectedOutputs: ["summary_document"],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: [],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: false,
      nextStep: "needs_more_info",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("ai_workflow runtimePattern requires at least one allowedAction"))).toBe(true);
  });

  it("buildMappingPlan fills in missing ai_workflow fields automatically", () => {
    // If requiredInputs/expectedOutputs/allowedActions are empty at buildMappingPlan,
    // the invariants in buildMappingPlan should fill them with defaults
    const draft = createTestDraft({
      sourceIntentUserGoal: "整理会议录音做销售总结",
      proposedSkillName: "销售总结工具",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("ai_workflow");
    expect(plan.requiredInputs.length).toBeGreaterThan(0);
    expect(plan.expectedOutputs.length).toBeGreaterThan(0);
    expect(plan.allowedActions.length).toBeGreaterThan(0);
    expect(plan.nextStep).not.toBe("unsupported");
  });
});

// ── Consistency invariants: new_output field completeness ──────────────

describe("Consistency: new_output field completeness", () => {
  it("validation rejects new_output without input_file in requiredInputs", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "new_output",
      capabilityType: "converter",
      riskType: "new_output",
      requiredInputs: ["text_input"],
      expectedOutputs: ["output_file"],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: ["read_file", "create_file"],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: true,
      nextStep: "ready_for_workspace",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("new_output runtimePattern requires input_file in requiredInputs"))).toBe(true);
  });

  it("validation rejects new_output without output_file in expectedOutputs", () => {
    const invalidPlan: RuntimeMappingPlan = {
      draftId: "test_id",
      skillName: "Test",
      runtimePattern: "new_output",
      capabilityType: "converter",
      riskType: "new_output",
      requiredInputs: ["input_file"],
      expectedOutputs: ["summary_document"],
      requiredEnvironment: [],
      requiredPermissions: [],
      allowedActions: ["read_file", "create_file"],
      forbiddenActions: [],
      missingInfo: [],
      canCreateRuntimeWorkspace: true,
      nextStep: "ready_for_workspace",
      userFacingSummary: "Test",
    };

    const result = validateRuntimeMappingPlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("new_output runtimePattern requires output_file in expectedOutputs"))).toBe(true);
  });

  it("buildMappingPlan enforces new_output fields automatically", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);
    expect(plan.runtimePattern).toBe("new_output");
    expect(plan.requiredInputs).toContain("input_file");
    expect(plan.expectedOutputs).toContain("output_file");
    expect(plan.requiredPermissions).toContain("read_input_file");
    expect(plan.requiredPermissions).toContain("write_new_output_file");
  });
});

// ── Determinism ─────────────────────────────────────────────────────────

describe("Determinism: identical input → identical output", () => {
  it("produces identical plan for identical draft", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "检测电脑上安装的 Python 版本",
      proposedSkillName: "Python 版本检测",
      capabilityType: "viewer",
      riskType: "read_only",
    });

    const plan1 = mapSkillDraftToRuntimePlan(draft);
    const plan2 = mapSkillDraftToRuntimePlan(draft);

    expect(plan1).toEqual(plan2);
  });

  it("produces different plans for different drafts", () => {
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

    expect(plan1.runtimePattern).not.toBe(plan2.runtimePattern);
  });
});

// ── Plan structure completeness ─────────────────────────────────────────

describe("Plan structure completeness", () => {
  it("all plans have all required fields", () => {
    const draft = createTestDraft({
      sourceIntentUserGoal: "把 Markdown 文件转换成 Word 文档",
      proposedSkillName: "Markdown 转 Word",
      capabilityType: "converter",
      riskType: "new_output",
    });

    const plan = mapSkillDraftToRuntimePlan(draft);

    // Verify all required fields exist and have correct types
    expect(typeof plan.draftId).toBe("string");
    expect(typeof plan.skillName).toBe("string");
    expect(typeof plan.runtimePattern).toBe("string");
    expect(typeof plan.capabilityType).toBe("string");
    expect(typeof plan.riskType).toBe("string");
    expect(Array.isArray(plan.requiredInputs)).toBe(true);
    expect(Array.isArray(plan.expectedOutputs)).toBe(true);
    expect(Array.isArray(plan.requiredEnvironment)).toBe(true);
    expect(Array.isArray(plan.requiredPermissions)).toBe(true);
    expect(Array.isArray(plan.allowedActions)).toBe(true);
    expect(Array.isArray(plan.forbiddenActions)).toBe(true);
    expect(Array.isArray(plan.missingInfo)).toBe(true);
    expect(typeof plan.canCreateRuntimeWorkspace).toBe("boolean");
    expect(typeof plan.nextStep).toBe("string");
    expect(typeof plan.userFacingSummary).toBe("string");
  });

  it("all plans have userFacingSummary in Chinese", () => {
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
      createTestDraft({
        sourceIntentUserGoal: "帮我搞一下这个",
        proposedSkillName: "未知",
        capabilityType: "unknown",
        riskType: "read_only",
      }),
    ];

    for (const draft of drafts) {
      const plan = mapSkillDraftToRuntimePlan(draft);
      expect(plan.userFacingSummary.length).toBeGreaterThan(0);
      // Should contain Chinese characters
      expect(plan.userFacingSummary).toMatch(/[\u4e00-\u9fff]/);
    }
  });
});