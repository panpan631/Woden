/**
 * runtimeGateMock — renderer-only demo/test mocks for Runtime Gate reviews
 *
 * Provides mock RuntimeGateReview data for UI development and testing.
 * These are NOT real gate reviews — they are placeholders for rendering demos.
 *
 * No Runtime authority is introduced.
 */

import type {
  RuntimeGateReview,
  RuntimeGateCheck,
} from "../../../shared/runtimeGate";

// ── Check helpers ───────────────────────────────────────────────────────────

function passedCheck(id: string, label: string, category: RuntimeGateCheck["category"], summary?: string): RuntimeGateCheck {
  return { id, label, category, status: "passed", required: true, blocking: true, summary };
}

function reviewCheck(id: string, label: string, category: RuntimeGateCheck["category"], summary?: string): RuntimeGateCheck {
  return { id, label, category, status: "review", required: true, blocking: false, summary };
}

function blockedCheck(id: string, label: string, category: RuntimeGateCheck["category"], summary?: string): RuntimeGateCheck {
  return { id, label, category, status: "blocked", required: true, blocking: true, summary };
}

function unknownCheck(id: string, label: string, category: RuntimeGateCheck["category"], summary?: string): RuntimeGateCheck {
  return { id, label, category, status: "unknown", required: true, blocking: false, summary };
}

// ── Base timestamp ──────────────────────────────────────────────────────────

const BASE_TS = "2026-05-26T06:00:00.000Z";

// ── Mock gate reviews ───────────────────────────────────────────────────────

/**
 * safeGateReview — a fully eligible gate review with all checks passed.
 * Demonstrates the optimal gate review state.
 */
export function safeGateReview(): RuntimeGateReview {
  return {
    id: "gate-review-safe-001",
    candidateId: "candidate-safe-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "ready_for_runtime",
    riskLevel: "safe",
    decision: "allow_candidate",
    summary: "Runtime Gate 审查通过：候选已就绪，可进入后续 Runtime 阶段",
    checks: [
      passedCheck("check-safe-candidate", "候选完整性", "candidate_review", "候选数据完整，所有必要字段已填写"),
      passedCheck("check-safe-confirmation", "确认状态", "confirmation_review", "用户确认已完成"),
      passedCheck("check-safe-environment", "环境就绪", "environment_review", "环境检测已通过"),
      passedCheck("check-safe-permissions", "权限审查", "permission_review", "权限在授权范围内"),
      passedCheck("check-safe-output", "输出审查", "output_review", "输出目标有效"),
      passedCheck("check-safe-safety", "安全审查", "safety_review", "安全审查已通过"),
    ],
    readOnly: false,
    generatedAt: BASE_TS,
  };
}

/**
 * reviewRequiredGateReview — a gate review requiring further user review.
 * Demonstrates a state where user review is needed before proceeding.
 */
export function reviewRequiredGateReview(): RuntimeGateReview {
  return {
    id: "gate-review-review-001",
    candidateId: "candidate-warning-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "review_required",
    riskLevel: "review",
    decision: "needs_review",
    summary: "Runtime Gate 审查：部分检查项需要用户确认",
    checks: [
      passedCheck("check-review-candidate", "候选完整性", "candidate_review", "候选数据完整"),
      passedCheck("check-review-confirmation", "确认状态", "confirmation_review", "用户确认已完成"),
      reviewCheck("check-review-environment", "环境就绪", "environment_review", "环境检查部分项待确认"),
      reviewCheck("check-review-permissions", "权限审查", "permission_review", "权限范围较大，需用户确认"),
      unknownCheck("check-review-output", "输出审查", "output_review", "输出目标尚未最终确认"),
      reviewCheck("check-review-safety", "安全审查", "safety_review", "安全审查待用户确认"),
    ],
    readOnly: false,
    generatedAt: BASE_TS,
  };
}

/**
 * blockedGateReview — a gate review with blocking checks.
 * Demonstrates a state where the review cannot proceed.
 */
export function blockedGateReview(): RuntimeGateReview {
  return {
    id: "gate-review-blocked-001",
    candidateId: "candidate-blocked-001",
    skillId: "skill-doc-export",
    skillName: "文件整理助手",
    pattern: "file_pipeline",
    state: "blocked",
    riskLevel: "high_risk",
    decision: "blocked",
    summary: "Runtime Gate 审查被阻塞：存在阻塞性检查项未通过",
    blockedReason: "权限不足：文件系统写入权限未授权",
    checks: [
      passedCheck("check-blocked-candidate", "候选完整性", "candidate_review", "候选数据完整"),
      blockedCheck("check-blocked-permissions", "权限审查", "permission_review", "文件系统权限不足：无法写入目标目录"),
      blockedCheck("check-blocked-environment", "环境就绪", "environment_review", "环境未就绪：Python 3.8+ 未安装"),
      unknownCheck("check-blocked-output", "输出审查", "output_review", "输出路径有效性未确认"),
      unknownCheck("check-blocked-safety", "安全审查", "safety_review", "安全审查未知"),
    ],
    readOnly: true,
    generatedAt: BASE_TS,
  };
}

/**
 * previewOnlyGateReview — a gate review limited to preview only.
 * Demonstrates a state with no Runtime authority.
 */
export function previewOnlyGateReview(): RuntimeGateReview {
  return {
    id: "gate-review-preview-001",
    candidateId: "candidate-preview-001",
    skillId: "skill-doc-export",
    skillName: "文档查看器",
    pattern: "file_pipeline",
    state: "ready_for_runtime",
    riskLevel: "safe",
    decision: "preview_only",
    summary: "Runtime Gate 审查：仅限预览模式，不支持 Runtime 执行",
    checks: [
      passedCheck("check-preview-candidate", "候选完整性", "candidate_review", "候选数据完整"),
      passedCheck("check-preview-confirmation", "确认状态", "confirmation_review", "用户确认已完成"),
      passedCheck("check-preview-environment", "环境就绪", "environment_review", "环境预览通过"),
      passedCheck("check-preview-permissions", "权限审查", "permission_review", "只读权限已确认"),
      passedCheck("check-preview-output", "输出审查", "output_review", "仅限预览输出"),
      reviewCheck("check-preview-safety", "安全审查", "safety_review", "预览安全审查已通过"),
    ],
    readOnly: true,
    generatedAt: BASE_TS,
  };
}

/**
 * readOnlyGateReview — a read-only gate review with no Runtime eligibility.
 * Demonstrates a preview-only state.
 */
export function readOnlyGateReview(): RuntimeGateReview {
  return {
    id: "gate-review-readonly-001",
    candidateId: "candidate-readonly-001",
    skillId: "skill-doc-export",
    skillName: "文档查看器",
    pattern: "file_pipeline",
    state: "not_ready",
    riskLevel: "safe",
    decision: "preview_only",
    summary: "Runtime Gate 审查：只读模式，不可进入后续 Runtime 阶段",
    checks: [
      passedCheck("check-ro-candidate", "候选完整性", "candidate_review", "仅限预览候选"),
      reviewCheck("check-ro-confirmation", "确认状态", "confirmation_review", "只读确认已完成"),
      passedCheck("check-ro-environment", "环境就绪", "environment_review", "环境预览通过"),
      passedCheck("check-ro-permissions", "权限审查", "permission_review", "只读权限已确认"),
      passedCheck("check-ro-output", "输出审查", "output_review", "仅限预览输出"),
      passedCheck("check-ro-safety", "安全审查", "safety_review", "只读安全审查已通过"),
    ],
    readOnly: true,
    generatedAt: BASE_TS,
  };
}