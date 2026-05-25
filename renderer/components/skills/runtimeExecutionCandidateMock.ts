/**
 * runtimeExecutionCandidateMock — renderer-only demo/test mocks
 *
 * Provides mock RuntimeExecutionCandidate data for UI development and testing.
 * These are NOT real candidates — they are placeholders for rendering demos.
 *
 * No Runtime authority is introduced.
 */

import type {
  RuntimeExecutionCandidate,
  RuntimeExecutionGate,
  RuntimeExecutionCapability,
} from "../../../shared/runtimeExecutionCandidate";

// ── Gate helpers ────────────────────────────────────────────────────────────

function readyGate(id: string, label: string, category: RuntimeExecutionGate["category"], summary: string): RuntimeExecutionGate {
  return { id, label, category, status: "ready", required: true, blocking: true, summary };
}

function blockedGate(id: string, label: string, category: RuntimeExecutionGate["category"], summary: string): RuntimeExecutionGate {
  return { id, label, category, status: "blocked", required: true, blocking: true, summary };
}

function reviewGate(id: string, label: string, category: RuntimeExecutionGate["category"], summary: string): RuntimeExecutionGate {
  return { id, label, category, status: "review", required: true, blocking: false, summary };
}

function unknownGate(id: string, label: string, category: RuntimeExecutionGate["category"], summary: string): RuntimeExecutionGate {
  return { id, label, category, status: "unknown", required: true, blocking: false, summary };
}

// ── Capability helpers ──────────────────────────────────────────────────────

function enabledCap(id: string, label: RuntimeExecutionCapability["label"], riskLevel: RuntimeExecutionCapability["riskLevel"], description: string): RuntimeExecutionCapability {
  return { id, label, enabled: true, riskLevel, description };
}

function disabledCap(id: string, label: RuntimeExecutionCapability["label"], riskLevel: RuntimeExecutionCapability["riskLevel"], description: string): RuntimeExecutionCapability {
  return { id, label, enabled: false, riskLevel, description };
}

// ── Base candidate timestamp ────────────────────────────────────────────────

const BASE_TS = "2026-05-26T06:00:00.000Z";

// ── Mock candidates ─────────────────────────────────────────────────────────

/**
 * safeCandidate — a fully eligible candidate with all gates ready.
 * Demonstrates the optimal candidate state.
 */
export function safeCandidate(): RuntimeExecutionCandidate {
  return {
    id: "candidate-safe-001",
    requestDraftId: "draft-mock-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "candidate",
    riskLevel: "safe",
    summary: "已审查的 Runtime 候选：可进入 Runtime 门控阶段",
    gates: [
      readyGate("gate-env", "环境校验", "environment", "环境检测已完成，所有检查项通过"),
      readyGate("gate-permissions", "权限确认", "permissions", "权限已确认，操作在授权范围内"),
      readyGate("gate-outputs", "输出校验", "outputs", "输出目标已验证，路径有效"),
      reviewGate("gate-readiness", "Runtime 就绪", "runtime_readiness", "Runtime 基础设施就绪，待门控确认"),
    ],
    capabilities: [
      enabledCap("cap-output", "output_generation", "safe", "可生成输出文件"),
      enabledCap("cap-export", "export_candidate", "safe", "可导出结果"),
      enabledCap("cap-runtime", "runtime_candidate", "review", "可进入 Runtime 门控"),
    ],
    requiresRuntimeGate: true,
    confirmationCompleted: true,
    environmentValidated: true,
    readOnly: false,
    generatedAt: BASE_TS,
  };
}

/**
 * warningCandidate — a candidate with some gates in "review" status.
 * Demonstrates a state where user review is needed before proceeding.
 */
export function warningCandidate(): RuntimeExecutionCandidate {
  return {
    id: "candidate-warning-001",
    requestDraftId: "draft-warning-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "review_required",
    riskLevel: "review",
    summary: "候选需要审查：部分门控项需要用户确认",
    gates: [
      readyGate("gate-env", "环境校验", "environment", "环境检测已完成"),
      reviewGate("gate-permissions", "权限确认", "permissions", "权限范围较大，需用户确认"),
      unknownGate("gate-outputs", "输出校验", "outputs", "输出路径尚未最终确认"),
      reviewGate("gate-readiness", "Runtime 就绪", "runtime_readiness", "Runtime 基础设施就绪"),
    ],
    capabilities: [
      enabledCap("cap-output", "output_generation", "safe", "可生成输出文件"),
      enabledCap("cap-export", "export_candidate", "review", "导出范围需审查"),
      enabledCap("cap-runtime", "runtime_candidate", "review", "可进入 Runtime 门控"),
    ],
    requiresRuntimeGate: true,
    confirmationCompleted: true,
    environmentValidated: true,
    readOnly: false,
    generatedAt: BASE_TS,
  };
}

/**
 * blockedCandidate — a candidate with a blocking gate that prevents progression.
 * Demonstrates a state where the candidate cannot proceed to Runtime gating.
 */
export function blockedCandidate(): RuntimeExecutionCandidate {
  return {
    id: "candidate-blocked-001",
    requestDraftId: "draft-blocked-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "blocked",
    riskLevel: "high_risk",
    summary: "候选已被阻塞：存在阻塞性门控项未通过",
    blockedReason: "环境未就绪：Python 3.8+ 未安装",
    gates: [
      readyGate("gate-env", "环境校验", "environment", "环境检测已完成"),
      blockedGate("gate-permissions", "权限确认", "permissions", "文件系统权限不足：无法写入目标目录"),
      unknownGate("gate-outputs", "输出校验", "outputs", "输出路径有效性未确认"),
      unknownGate("gate-readiness", "Runtime 就绪", "runtime_readiness", "Runtime 状态未知"),
    ],
    capabilities: [
      disabledCap("cap-output", "output_generation", "sensitive", "输出生成已禁用：权限不足"),
      enabledCap("cap-export", "export_candidate", "safe", "可导出已有结果"),
      enabledCap("cap-runtime", "runtime_candidate", "sensitive", "Runtime 门控已被阻塞"),
    ],
    requiresRuntimeGate: true,
    confirmationCompleted: true,
    environmentValidated: false,
    readOnly: true,
    generatedAt: BASE_TS,
  };
}

/**
 * readOnlyCandidate — a read-only candidate that cannot proceed.
 * Demonstrates a preview-only state with no Runtime eligibility.
 */
export function readOnlyCandidate(): RuntimeExecutionCandidate {
  return {
    id: "candidate-readonly-001",
    requestDraftId: "draft-readonly-001",
    skillId: "skill-doc-export",
    skillName: "文档查看器",
    pattern: "file_pipeline",
    state: "candidate",
    riskLevel: "safe",
    summary: "只读候选：仅用于预览，不可进入 Runtime 门控",
    gates: [
      readyGate("gate-env", "环境校验", "environment", "环境预览通过"),
      readyGate("gate-permissions", "权限确认", "permissions", "只读权限已确认"),
      readyGate("gate-outputs", "输出校验", "outputs", "仅限预览输出"),
      reviewGate("gate-readiness", "Runtime 就绪", "runtime_readiness", "Runtime 门控不可用：只读模式"),
    ],
    capabilities: [
      disabledCap("cap-output", "output_generation", "safe", "输出生成已禁用：只读模式"),
      disabledCap("cap-export", "export_candidate", "safe", "导出已禁用：只读模式"),
      enabledCap("cap-preview", "preview_only", "safe", "仅限预览模式"),
      enabledCap("cap-readonly", "read_only", "safe", "只读模式已启用"),
    ],
    requiresRuntimeGate: false,
    confirmationCompleted: true,
    environmentValidated: true,
    readOnly: true,
    generatedAt: BASE_TS,
  };
}