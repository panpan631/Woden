/**
 * dependencyInstallConfirmationMock — mock DependencyInstallConfirmation payloads
 * for renderer-only use in the Skill Runtime flow.
 *
 * Renderer-only — no IPC, no filesystem, no Node process.
 * These mocks are used for UI development and testing.
 */
import type {
  DependencyInstallConfirmation,
  DependencyInstallConfirmationItem,
} from "../../../shared/dependencyInstallConfirmation";

// ── Shared helper ───────────────────────────────────────────────────────────

function makeItems(count: number): DependencyInstallConfirmationItem[] {
  const base: DependencyInstallConfirmationItem[] = [
    {
      id: "install-py-pandas",
      label: "核心 Python 依赖",
      target: "python",
      packageManager: "pip",
      packageName: "pandas",
      versionSpec: ">=2.0.0",
      reason: "需要 pandas 库进行数据分析",
      required: true,
      riskLevel: "safe",
      canContinueWithoutInstall: false,
      confirmed: false,
    },
    {
      id: "install-node-axios",
      label: "可选 Node 依赖",
      target: "node",
      packageManager: "npm",
      packageName: "axios",
      versionSpec: "^1.0.0",
      reason: "需要 axios 库进行 HTTP 请求",
      required: false,
      riskLevel: "review",
      canContinueWithoutInstall: true,
      confirmed: false,
    },
    {
      id: "install-py-openpyxl",
      label: "Python 依赖: openpyxl",
      target: "python",
      packageManager: "pip",
      packageName: "openpyxl",
      versionSpec: ">=3.0.0",
      reason: "Excel 文件读写需要 openpyxl 引擎支持",
      required: true,
      riskLevel: "safe",
      canContinueWithoutInstall: false,
      confirmed: false,
    },
    {
      id: "install-system-ffmpeg",
      label: "系统依赖: ffmpeg",
      target: "system",
      packageManager: "unknown",
      packageName: "ffmpeg",
      reason: "视频处理功能需要 ffmpeg 系统库",
      required: true,
      riskLevel: "sensitive",
      canContinueWithoutInstall: false,
      confirmed: false,
    },
  ];
  return base.slice(0, count);
}

// ── Not required — no install candidates exist ───────────────────────────────

export function notRequiredInstallConfirmationMock(
  overrides?: Partial<DependencyInstallConfirmation>,
): DependencyInstallConfirmation {
  return {
    id: "install-not-required",
    skillId: "skill-not-required",
    skillName: "无需安装技能",
    state: "not_required",
    riskLevel: "safe",
    summary: "没有需要安装的依赖",
    items: [],
    requiresExplicitConfirmation: false,
    confirmedByUser: false,
    readOnly: true,
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Review required — install candidates exist, need user approval ──────────

export function reviewRequiredInstallConfirmationMock(
  overrides?: Partial<DependencyInstallConfirmation>,
): DependencyInstallConfirmation {
  return {
    id: "install-review-required",
    skillId: "skill-needs-deps",
    skillName: "文件整理助手",
    sourceRequirementReviewId: "req-review-001",
    state: "review_required",
    riskLevel: "review",
    summary: "4 个依赖候选项需要确认（含 2 个 Python/Node 环境依赖）",
    items: makeItems(4),
    requiresExplicitConfirmation: true,
    confirmedByUser: false,
    readOnly: true,
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Blocked — blocking dependencies cannot be installed ──────────────────────

export function blockedInstallConfirmationMock(
  overrides?: Partial<DependencyInstallConfirmation>,
): DependencyInstallConfirmation {
  return {
    id: "install-blocked",
    skillId: "skill-with-blocked-deps",
    skillName: "视频处理工具",
    sourceRequirementReviewId: "req-review-blocked",
    state: "blocked",
    riskLevel: "blocked",
    summary: "存在阻塞性依赖缺失",
    items: [
      {
        id: "install-py-blocked",
        label: "Python 依赖: python",
        target: "python",
        packageManager: "pip",
        packageName: "python",
        versionSpec: ">=3.8",
        reason: "Python 环境未安装，无法安装依赖",
        required: true,
        riskLevel: "blocked",
        canContinueWithoutInstall: false,
        confirmed: false,
      },
      {
        id: "install-node-blocked",
        label: "Node 依赖: node",
        target: "node",
        packageManager: "npm",
        packageName: "node",
        versionSpec: ">=16",
        reason: "Node.js 环境未安装",
        required: true,
        riskLevel: "blocked",
        canContinueWithoutInstall: false,
        confirmed: false,
      },
    ],
    requiresExplicitConfirmation: true,
    confirmedByUser: false,
    readOnly: true,
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Confirmed — user has confirmed installation intent ───────────────────────

export function confirmedInstallConfirmationMock(
  overrides?: Partial<DependencyInstallConfirmation>,
): DependencyInstallConfirmation {
  return {
    id: "install-confirmed",
    skillId: "skill-needs-deps",
    skillName: "文件整理助手",
    sourceRequirementReviewId: "req-review-001",
    state: "confirmed",
    riskLevel: "review",
    summary: "4 个依赖候选项已确认",
    items: makeItems(4).map((item) => ({ ...item, confirmed: true })),
    requiresExplicitConfirmation: true,
    confirmedByUser: true,
    readOnly: true,
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Ready for confirmation — after review, before user action ───────────────

export function readyForInstallConfirmationMock(
  overrides?: Partial<DependencyInstallConfirmation>,
): DependencyInstallConfirmation {
  return {
    id: "install-ready",
    skillId: "skill-needs-deps",
    skillName: "文件整理助手",
    sourceRequirementReviewId: "req-review-001",
    state: "ready_for_confirmation",
    riskLevel: "review",
    summary: "2 个依赖候选项就绪等待确认",
    items: makeItems(2),
    requiresExplicitConfirmation: true,
    confirmedByUser: false,
    readOnly: true,
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}