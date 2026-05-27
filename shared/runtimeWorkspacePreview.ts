/**
 * Runtime Workspace Preview v0
 *
 * Preview-only workspace model derived from RuntimeMappingPlan.
 *
 * This is a NON-executing module:
 * - NO script generation
 * - NO subprocess creation
 * - NO dependency installation
 * - NO file modification
 * - NO IPC calls
 *
 * Purpose:
 * Let user see what the future Runtime Workspace would require
 * before any real execution exists.
 *
 * Ownership: shared/
 * No execution, no IPC to runtime, no script generation.
 */

import type { RuntimeMappingPlan, RuntimePattern, NextStep } from "./skillDraftRuntimeMapping";

// ── Types ────────────────────────────────────────────────────────────────────

export type PreviewStatus = "ready_preview" | "needs_more_info" | "unsupported";

export interface RuntimeWorkspacePreview {
  /** ID of the source RuntimeMappingPlan. */
  planId: string;
  /** Human-readable workspace name derived from the skill name. */
  workspaceName: string;
  /** Runtime execution pattern. */
  runtimePattern: RuntimePattern;
  /** What inputs the user needs to provide. */
  requiredUserInputs: string[];
  /** What outputs the workspace is expected to produce. */
  expectedOutputs: string[];
  /** External environment/services needed. */
  requiredEnvironment: string[];
  /** Permission boundaries for the workspace. */
  permissionBoundaries: string[];
  /** Checklist items to confirm before execution would proceed. */
  preExecutionChecklist: string[];
  /** If blocked, the reason why. */
  blockedReason?: string;
  /** Whether the preview is ready, needs more info, or is unsupported. */
  previewStatus: PreviewStatus;
}

// ── Preview builder ──────────────────────────────────────────────────────────

/**
 * Build a RuntimeWorkspacePreview from a RuntimeMappingPlan.
 *
 * This is a pure deterministic function:
 * - Same input → same output
 * - No side effects
 * - No execution authority
 *
 * @param plan - A valid RuntimeMappingPlan from mapSkillDraftToRuntimePlan
 * @returns A RuntimeWorkspacePreview describing what the workspace would require
 */
export function buildRuntimeWorkspacePreview(plan: RuntimeMappingPlan): RuntimeWorkspacePreview {
  // ── Derive preview status ──────────────────────────────────────────
  const previewStatus = derivePreviewStatus(plan);

  // ── Derive workspace name ──────────────────────────────────────────
  const workspaceName = deriveWorkspaceName(plan);

  // ── Derive permission boundaries ───────────────────────────────────
  const permissionBoundaries = derivePermissionBoundaries(plan);

  // ── Derive pre-execution checklist ─────────────────────────────────
  const preExecutionChecklist = derivePreExecutionChecklist(plan, previewStatus);

  // ── Derive blocked reason ──────────────────────────────────────────
  const blockedReason = deriveBlockedReason(plan, previewStatus);

  return {
    planId: plan.draftId,
    workspaceName,
    runtimePattern: plan.runtimePattern,
    requiredUserInputs: [...plan.requiredInputs],
    expectedOutputs: [...plan.expectedOutputs],
    requiredEnvironment: [...plan.requiredEnvironment],
    permissionBoundaries,
    preExecutionChecklist,
    blockedReason,
    previewStatus,
  };
}

// ── Preview status derivation ────────────────────────────────────────────────

function derivePreviewStatus(plan: RuntimeMappingPlan): PreviewStatus {
  if (plan.runtimePattern === "unsupported" || plan.nextStep === "unsupported") {
    return "unsupported";
  }
  if (plan.nextStep === "needs_more_info" || plan.missingInfo.length > 0) {
    return "needs_more_info";
  }
  if (plan.nextStep === "ready_for_workspace" && plan.canCreateRuntimeWorkspace) {
    return "ready_preview";
  }
  // Fallback: if ready_for_workspace but canCreateRuntimeWorkspace is false,
  // treat as needs_more_info since something is blocking
  if (plan.nextStep === "ready_for_workspace" && !plan.canCreateRuntimeWorkspace) {
    return "needs_more_info";
  }
  return "unsupported";
}

// ── Workspace name derivation ────────────────────────────────────────────────

function deriveWorkspaceName(plan: RuntimeMappingPlan): string {
  const patternLabel = getRuntimePatternLabel(plan.runtimePattern);
  return `${plan.skillName} (${patternLabel})`;
}

function getRuntimePatternLabel(pattern: RuntimePattern): string {
  switch (pattern) {
    case "read_only":
      return "只读";
    case "new_output":
      return "新输出";
    case "interactive":
      return "交互式";
    case "inspection":
      return "检测";
    case "ai_workflow":
      return "AI 工作流";
    case "unsupported":
      return "暂不支持";
    default:
      return pattern;
  }
}

// ── Permission boundaries derivation ─────────────────────────────────────────

function derivePermissionBoundaries(plan: RuntimeMappingPlan): string[] {
  const boundaries: string[] = [];

  // Build from requiredPermissions
  for (const perm of plan.requiredPermissions) {
    boundaries.push(perm);
  }

  // Build from allowedActions (as permissions)
  for (const action of plan.allowedActions) {
    const perm = actionToPermission(action);
    if (perm && !boundaries.includes(perm)) {
      boundaries.push(perm);
    }
  }

  // If nothing specific, add a default read-only boundary
  if (boundaries.length === 0 && plan.runtimePattern === "read_only") {
    boundaries.push("仅读取文件，不修改任何内容");
  }
  if (boundaries.length === 0 && plan.runtimePattern === "inspection") {
    boundaries.push("仅读取环境信息，不修改系统");
  }

  // Add safety boundaries based on forbiddenActions
  if (plan.forbiddenActions.includes("install_dependency")) {
    boundaries.push("不可安装依赖");
  }
  if (plan.forbiddenActions.includes("run_unreviewed_script")) {
    boundaries.push("不可运行未经审核的脚本");
  }
  if (plan.forbiddenActions.includes("modify_system") || plan.forbiddenActions.some(a => a.includes("modify_system"))) {
    boundaries.push("不可修改系统设置");
  }

  return boundaries;
}

function actionToPermission(action: string): string | null {
  switch (action) {
    case "read_file":
    case "read_input_file":
    case "read_content":
    case "read_input_content":
      return "读取输入文件";
    case "create_file":
    case "create_new_output":
    case "write_new_output_file":
    case "write_file":
    case "generate_summary":
    case "generate_analysis":
    case "generate_preview":
      return "生成输出文件";
    case "read_environment_info":
      return "读取环境信息";
    case "convert":
      return "格式转换";
    case "delete_file":
      return "删除文件（v0 暂不支持）";
    default:
      return null;
  }
}

// ── Pre-execution checklist derivation ───────────────────────────────────────

function derivePreExecutionChecklist(
  plan: RuntimeMappingPlan,
  previewStatus: PreviewStatus
): string[] {
  const checklist: string[] = [];

  // Generic checks
  checklist.push("确认输入文件/内容已就绪");
  checklist.push("确认输出路径可用");

  // Pattern-specific checks
  switch (plan.runtimePattern) {
    case "new_output":
      checklist.push("确认不会覆盖原始文件");
      break;
    case "ai_workflow":
      checklist.push("确认 AI 提供方已配置");
      checklist.push("确认 AI API 密钥有效");
      break;
    case "inspection":
      checklist.push("确认环境检测不会触发安全警告");
      break;
    case "read_only":
      checklist.push("确认仅读取操作，无需修改权限");
      break;
    case "interactive":
      checklist.push("确认交互流程已定义");
      break;
  }

  // Add blocked reasons to checklist when preview is not ready
  if (previewStatus === "needs_more_info") {
    for (const info of plan.missingInfo) {
      checklist.push(`⚠ 需要补充：${info}`);
    }
  }
  if (previewStatus === "unsupported") {
    checklist.push("⛔ 当前版本暂不支持创建该 Runtime 工作区");
  }

  return checklist;
}

// ── Blocked reason derivation ────────────────────────────────────────────────

function deriveBlockedReason(
  plan: RuntimeMappingPlan,
  previewStatus: PreviewStatus
): string | undefined {
  if (previewStatus === "unsupported") {
    return "当前版本暂不支持创建该 Runtime 工作区。";
  }
  if (previewStatus === "needs_more_info") {
    if (plan.missingInfo.length > 0) {
      return `需要补充信息：${plan.missingInfo.join("、")}`;
    }
    return "缺少必要信息，无法创建 Runtime 工作区。";
  }
  return undefined;
}

// ── Validation ───────────────────────────────────────────────────────────────

export interface RuntimeWorkspacePreviewValidationResult {
  valid: boolean;
  issues: string[];
}

/**
 * Validate a RuntimeWorkspacePreview for structural correctness.
 */
export function validateRuntimeWorkspacePreview(
  preview: RuntimeWorkspacePreview
): RuntimeWorkspacePreviewValidationResult {
  const issues: string[] = [];

  if (!preview.planId) {
    issues.push("planId is required");
  }
  if (!preview.workspaceName) {
    issues.push("workspaceName is required");
  }
  if (!preview.runtimePattern) {
    issues.push("runtimePattern is required");
  }

  if (preview.previewStatus === "ready_preview") {
    if (preview.permissionBoundaries.length === 0) {
      issues.push("ready_preview preview must have at least one permissionBoundary");
    }
    if (preview.preExecutionChecklist.length === 0) {
      issues.push("ready_preview preview must have at least one preExecutionChecklist item");
    }
  }

  if (preview.previewStatus === "needs_more_info" && !preview.blockedReason) {
    issues.push("needs_more_info preview must have a blockedReason");
  }

  if (preview.previewStatus === "unsupported" && !preview.blockedReason) {
    issues.push("unsupported preview must have a blockedReason");
  }

  // No executable fields
  const previewAny = preview as unknown as Record<string, unknown>;
  if (previewAny.script !== undefined) issues.push("preview must not contain script field");
  if (previewAny.code !== undefined) issues.push("preview must not contain code field");
  if (previewAny.handler !== undefined) issues.push("preview must not contain handler field");
  if (previewAny.callback !== undefined) issues.push("preview must not contain callback field");
  if (previewAny.run !== undefined) issues.push("preview must not contain run field");
  if (previewAny.execute !== undefined) issues.push("preview must not contain execute field");
  if (previewAny.shell !== undefined) issues.push("preview must not contain shell field");
  if (previewAny.process !== undefined) issues.push("preview must not contain process field");

  return {
    valid: issues.length === 0,
    issues,
  };
}