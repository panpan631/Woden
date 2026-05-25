/**
 * runtimeConfirmationMock — renderer-only demo/test mocks for Runtime Confirmation
 *
 * Provides mock RuntimeConfirmationPayload instances for UI development and testing.
 * These are NOT real confirmation data — they are placeholder payloads.
 *
 * Renderer-only — no Runtime execution, no IPC, no filesystem access.
 */

import type {
  RuntimeConfirmationPayload,
  RuntimeConfirmationRequirement,
} from "../../../shared/runtimeConfirmation";

// ── Shared requirement builders ─────────────────────────────────────────────

function previewReviewRequirement(acknowledged = false): RuntimeConfirmationRequirement {
  return {
    id: "preview_review",
    label: "已确认预览内容",
    description: "我已仔细查看上述预览内容，理解将要执行的操作",
    required: true,
    acknowledged,
    blocking: true,
    category: "preview_review",
  };
}

function outputReviewRequirement(acknowledged = false): RuntimeConfirmationRequirement {
  return {
    id: "output_review",
    label: "确认输出信息",
    description: "我已确认输出文件的名称和保存位置",
    required: true,
    acknowledged,
    blocking: true,
    category: "output_review",
  };
}

function environmentReviewRequirement(acknowledged = false): RuntimeConfirmationRequirement {
  return {
    id: "environment_review",
    label: "确认环境信息",
    description: "我已了解当前环境状态，确认可以继续",
    required: true,
    acknowledged,
    blocking: true,
    category: "environment_review",
  };
}

function permissionReviewRequirement(acknowledged = false): RuntimeConfirmationRequirement {
  return {
    id: "permission_review",
    label: "确认权限范围",
    description: "我理解此操作仅读取指定文件和新建输出文件，不会修改其他文件",
    required: true,
    acknowledged,
    blocking: true,
    category: "permission_review",
  };
}

// ── Safe confirmation mock ─────────────────────────────────────────────────

/**
 * safeConfirmationMock — a safe, low-risk confirmation state.
 *
 * All requirements are simple review/acknowledgement steps.
 * No blocking issues, no warnings.
 */
export function safeConfirmationMock(
  overrides?: Partial<RuntimeConfirmationPayload>,
): RuntimeConfirmationPayload {
  return {
    title: "Runtime 确认",
    summary: "当前为确认阶段，确认后才会进入 Runtime",
    state: "ready_for_confirmation",
    riskLevel: "safe",
    requiresExplicitConfirmation: true,
    readOnly: false,
    requirements: [
      previewReviewRequirement(),
      outputReviewRequirement(),
    ],
    ...overrides,
  };
}

// ── Warning confirmation mock ───────────────────────────────────────────────

/**
 * warningConfirmationMock — a confirmation with review-level risk.
 *
 * Some requirements may need extra attention before confirming.
 * User should review the environment and permission details.
 */
export function warningConfirmationMock(
  overrides?: Partial<RuntimeConfirmationPayload>,
): RuntimeConfirmationPayload {
  return {
    title: "Runtime 确认",
    summary: "当前为确认阶段 — 部分内容需要额外审查",
    state: "review_required",
    riskLevel: "review",
    requiresExplicitConfirmation: true,
    readOnly: false,
    requirements: [
      previewReviewRequirement(),
      outputReviewRequirement(),
      environmentReviewRequirement(),
      permissionReviewRequirement(),
    ],
    ...overrides,
  };
}

// ── Blocked confirmation mock ───────────────────────────────────────────────

/**
 * blockedConfirmationMock — a blocked confirmation state.
 *
 * There are blocking issues that prevent the confirmation from proceeding.
 * The user cannot confirm until the blocking issues are resolved.
 */
export function blockedConfirmationMock(
  overrides?: Partial<RuntimeConfirmationPayload>,
): RuntimeConfirmationPayload {
  return {
    title: "Runtime 确认",
    summary: "确认无法继续 — 存在阻塞问题",
    state: "blocked",
    riskLevel: "high_risk",
    requiresExplicitConfirmation: true,
    readOnly: true,
    blockedReason: "环境检测未通过：Python 环境未就绪",
    requirements: [
      {
        ...previewReviewRequirement(true),
        label: "已确认预览内容",
        description: "预览内容已确认",
      },
      {
        ...outputReviewRequirement(true),
        label: "确认输出信息",
        description: "输出信息已确认",
      },
      {
        id: "python_env",
        label: "Python 环境",
        description: "Python 环境未就绪，无法执行脚本",
        required: true,
        acknowledged: false,
        blocking: true,
        category: "environment_review",
      },
    ],
    ...overrides,
  };
}

// ── Read-only confirmation mock ─────────────────────────────────────────────

/**
 * readOnlyConfirmationMock — a read-only confirmation state.
 *
 * The confirmation is for display only — the user cannot interact with it.
 * Used for scenarios where the operation information must be reviewed
 * but confirmation is handled elsewhere.
 */
export function readOnlyConfirmationMock(
  overrides?: Partial<RuntimeConfirmationPayload>,
): RuntimeConfirmationPayload {
  return {
    title: "Runtime 确认",
    summary: "当前为确认阶段 — 信息仅供参考",
    state: "idle",
    riskLevel: "safe",
    requiresExplicitConfirmation: false,
    readOnly: true,
    requirements: [
      {
        ...previewReviewRequirement(false),
        description: "预览内容仅供参考",
      },
      {
        ...outputReviewRequirement(false),
        description: "输出信息仅供参考",
      },
    ],
    ...overrides,
  };
}