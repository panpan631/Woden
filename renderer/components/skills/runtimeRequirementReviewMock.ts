/**
 * runtimeRequirementReviewMock — mock RuntimeRequirementReview data for
 * development and testing.
 *
 * Pure mocks — no side effects, no dependencies.
 * Renderer-only — no IPC, no filesystem.
 */
import type {
  RuntimeRequirementReview,
  RuntimeRequirementItem,
} from "../../../shared/runtimeRequirementReview";

// ── Helper: create a timestamp ─────────────────────────────────────────────

const now = new Date().toISOString();

// ── Shared review ID base ──────────────────────────────────────────────────

const reviewIdBase = "mock-review-";

// ── 1. Satisfied requirement review ─────────────────────────────────────────

export function createSatisfiedRequirementReview(): RuntimeRequirementReview {
  const items: RuntimeRequirementItem[] = [
    {
      id: "req-sat-1",
      category: "node",
      label: "Node.js 环境",
      status: "satisfied",
      severity: "info",
      summary: "Node.js 20.11.0 已安装",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-sat-2",
      category: "dependency",
      label: "依赖检查",
      status: "satisfied",
      severity: "info",
      summary: "所有必需的依赖已就绪",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-sat-3",
      category: "filesystem",
      label: "文件系统访问",
      status: "satisfied",
      severity: "info",
      summary: "文件系统访问权限正常",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
  ];

  return {
    id: `${reviewIdBase}satisfied`,
    skillId: "sk-demo-check-env",
    skillName: "查看系统数据",
    status: "satisfied",
    summary: "需求已满足 — 3 项已满足",
    items,
    generatedAt: now,
    readOnly: true,
  };
}

// ── 2. Missing dependency review ────────────────────────────────────────────

export function createMissingDependencyReview(): RuntimeRequirementReview {
  const items: RuntimeRequirementItem[] = [
    {
      id: "req-miss-1",
      category: "node",
      label: "Node.js 环境",
      status: "satisfied",
      severity: "info",
      summary: "Node.js 20.11.0 已安装",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-miss-2",
      category: "dependency",
      label: "依赖检查",
      status: "missing",
      severity: "blocking",
      summary: "缺少依赖：@somedep/core@^1.2.0",
      detail: "必需的运行时依赖未安装",
      suggestedAction: "需安装缺失依赖",
      actionKind: "user_action_required",
      canContinue: false,
      installCandidate: true,
    },
    {
      id: "req-miss-3",
      category: "python",
      label: "Python 环境",
      status: "missing",
      severity: "blocking",
      summary: "Python 3.8+ 未安装",
      detail: "Skill 需要 Python 3.8 或更高版本",
      suggestedAction: "需安装 Python 3.8+ 环境",
      actionKind: "user_action_required",
      canContinue: false,
      installCandidate: true,
    },
    {
      id: "req-miss-4",
      category: "filesystem",
      label: "文件系统访问",
      status: "satisfied",
      severity: "info",
      summary: "文件系统访问权限正常",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
  ];

  return {
    id: `${reviewIdBase}missing-deps`,
    skillId: "sk-demo-python-script",
    skillName: "运行 Python 脚本",
    status: "blocked",
    summary: "需求审查未通过 — 2 项缺失阻塞，2 项已满足",
    items,
    generatedAt: now,
    readOnly: true,
  };
}

// ── 3. Warning requirement review ───────────────────────────────────────────

export function createWarningRequirementReview(): RuntimeRequirementReview {
  const items: RuntimeRequirementItem[] = [
    {
      id: "req-warn-1",
      category: "node",
      label: "Node.js 环境",
      status: "satisfied",
      severity: "info",
      summary: "Node.js 20.11.0 已安装",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-warn-2",
      category: "dependency",
      label: "依赖检查",
      status: "warning",
      severity: "warning",
      summary: "依赖版本较高，可能存在兼容性问题",
      detail: "detect-lib@2.0.0 要求 Node.js >=18, 当前安装的版本满足要求",
      suggestedAction: "建议关注相关配置",
      actionKind: "documentation",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-warn-3",
      category: "permission",
      label: "权限检查",
      status: "warning",
      severity: "warning",
      summary: "部分文件系统权限受限",
      detail: "写入 /etc 需要管理员权限",
      suggestedAction: "建议关注相关配置",
      actionKind: "documentation",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-warn-4",
      category: "filesystem",
      label: "文件系统访问",
      status: "satisfied",
      severity: "info",
      summary: "文件系统访问权限正常",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
  ];

  return {
    id: `${reviewIdBase}warnings`,
    skillId: "sk-demo-file-processor",
    skillName: "文件处理任务",
    status: "warning",
    summary: "需求需关注 — 2 项需注意，2 项已满足",
    items,
    generatedAt: now,
    readOnly: true,
  };
}

// ── 4. Blocked requirement review ───────────────────────────────────────────

export function createBlockedRequirementReview(): RuntimeRequirementReview {
  const items: RuntimeRequirementItem[] = [
    {
      id: "req-block-1",
      category: "node",
      label: "Node.js 环境",
      status: "blocked",
      severity: "blocking",
      summary: "Node.js 18+ 未安装",
      detail: "当前版本 Node.js 14.x，需要 18.x 或更高版本",
      suggestedAction: "需安装 Node.js 18+ 环境",
      actionKind: "user_action_required",
      canContinue: false,
      installCandidate: true,
    },
    {
      id: "req-block-2",
      category: "sandbox",
      label: "沙箱支持",
      status: "blocked",
      severity: "blocking",
      summary: "当前系统不支持安全沙箱模式",
      detail: "需要 Docker 或等价容器运行时",
      suggestedAction: "需手动配置 沙箱支持",
      actionKind: "user_action_required",
      canContinue: false,
      installCandidate: false,
    },
    {
      id: "req-block-3",
      category: "dependency",
      label: "依赖检查",
      status: "missing",
      severity: "blocking",
      summary: "缺少依赖：@runtime/core",
      detail: "必需的运行时依赖未安装",
      suggestedAction: "需安装缺失依赖",
      actionKind: "user_action_required",
      canContinue: false,
      installCandidate: true,
    },
    {
      id: "req-block-4",
      category: "permission",
      label: "权限检查",
      status: "blocked",
      severity: "blocking",
      summary: "缺失必要的系统权限",
      detail: "需要管理员/root 权限以执行此 Skill",
      suggestedAction: "需手动配置 权限检查",
      actionKind: "user_action_required",
      canContinue: false,
      installCandidate: false,
    },
  ];

  return {
    id: `${reviewIdBase}blocked`,
    skillId: "sk-demo-system-task",
    skillName: "系统管理任务",
    status: "blocked",
    summary: "需求审查未通过 — 4 项缺失阻塞",
    items,
    generatedAt: now,
    readOnly: true,
  };
}

// ── 5. Unknown requirement review ──────────────────────────────────────────

export function createUnknownRequirementReview(): RuntimeRequirementReview {
  const items: RuntimeRequirementItem[] = [
    {
      id: "req-unk-1",
      category: "node",
      label: "Node.js 环境",
      status: "satisfied",
      severity: "info",
      summary: "Node.js 20.11.0 已安装",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-unk-2",
      category: "python",
      label: "Python 环境",
      status: "unknown",
      severity: "warning",
      summary: "Python 环境状态未知",
      detail: "尚未检测 Python 环境",
      suggestedAction: "需要进一步确认",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-unk-3",
      category: "dependency",
      label: "依赖检查",
      status: "unknown",
      severity: "info",
      summary: "依赖状态未检测",
      suggestedAction: "需要进一步确认",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
    {
      id: "req-unk-4",
      category: "filesystem",
      label: "文件系统访问",
      status: "unknown",
      severity: "info",
      summary: "文件系统访问状态未检测",
      suggestedAction: "需要进一步确认",
      actionKind: "guidance",
      canContinue: true,
      installCandidate: false,
    },
  ];

  return {
    id: `${reviewIdBase}unknown`,
    skillId: "sk-demo-unknown-skill",
    skillName: "未知能力 Skill",
    status: "unknown",
    summary: "需求审查 — 3 项未检测，1 项已满足",
    items,
    generatedAt: now,
    readOnly: true,
  };
}