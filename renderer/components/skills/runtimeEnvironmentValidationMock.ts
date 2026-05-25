/**
 * runtimeEnvironmentValidationMock — renderer-only mock data for
 * RuntimeEnvironmentValidation UI skeleton/demo/tests.
 *
 * These are pure data examples for UI preview purposes only.
 * No real environment detection is performed.
 * No Node.js APIs, no filesystem, no process, no IPC.
 */
import type {
  RuntimeEnvironmentValidation,
  RuntimeEnvironmentValidationItem,
} from "../../../shared/runtimeEnvironmentValidation";

/**
 * readyValidation — all items show "ready" status.
 * Use for demonstrating a fully-passed environment preview.
 */
export const readyValidation: RuntimeEnvironmentValidation = {
  overallStatus: "ready",
  overallSummary: "环境预览 — 各项检查状态良好",
  items: [
    {
      id: "python",
      label: "Python 环境",
      category: "python",
      status: "ready",
      summary: "Python 3.10+ 可用",
      detail: "已确认 Python 环境可调用",
      required: true,
      canContinue: false,
    },
    {
      id: "dependencies",
      label: "依赖检查",
      category: "dependencies",
      status: "ready",
      summary: "所需依赖完整",
      detail: "主要依赖项已确认",
      required: true,
      canContinue: false,
    },
    {
      id: "sandbox",
      label: "沙箱状态",
      category: "sandbox",
      status: "ready",
      summary: "沙箱可用",
      detail: "沙箱环境正常",
      required: true,
      canContinue: true,
    },
    {
      id: "filesystem",
      label: "文件系统",
      category: "filesystem",
      status: "ready",
      summary: "可正常读写目标目录",
      detail: "目标目录访问正常",
      required: false,
      canContinue: true,
    },
    {
      id: "permissions",
      label: "权限",
      category: "permissions",
      status: "ready",
      summary: "所需权限已确认",
      detail: "必要的文件/目录权限已就绪",
      required: false,
      canContinue: true,
    },
  ],
};

/**
 * warningValidation — some items show "warning" status.
 * Use for demonstrating that the environment has potential concerns.
 */
export const warningValidation: RuntimeEnvironmentValidation = {
  overallStatus: "warning",
  overallSummary: "环境预览 — 存在需要注意的问题，但可继续预览",
  items: [
    {
      id: "python",
      label: "Python 环境",
      category: "python",
      status: "ready",
      summary: "Python 3.10+ 可用",
      required: true,
      canContinue: false,
    },
    {
      id: "dependencies",
      label: "依赖检查",
      category: "dependencies",
      status: "warning",
      summary: "部分依赖版本较低",
      detail: "某些依赖版本低于推荐值，可能影响部分功能",
      required: true,
      canContinue: true,
    },
    {
      id: "sandbox",
      label: "沙箱状态",
      category: "sandbox",
      status: "ready",
      summary: "沙箱可用",
      required: true,
      canContinue: true,
    },
    {
      id: "filesystem",
      label: "文件系统",
      category: "filesystem",
      status: "warning",
      summary: "需要确认目标目录",
      detail: "目标目录需在 Runtime 执行时确认可写权限",
      required: false,
      canContinue: true,
    },
    {
      id: "permissions",
      label: "权限",
      category: "permissions",
      status: "ready",
      summary: "基本权限已确认",
      required: false,
      canContinue: true,
    },
  ],
};

/**
 * blockedValidation — some items show "blocked" status.
 * Use for demonstrating that the environment has blocking issues.
 */
export const blockedValidation: RuntimeEnvironmentValidation = {
  overallStatus: "blocked",
  overallSummary: "环境预览 — 检测到阻塞项，需解决后推进",
  items: [
    {
      id: "python",
      label: "Python 环境",
      category: "python",
      status: "blocked",
      summary: "Python 环境未找到",
      detail: "未检测到 Python 3.8+ 环境，需安装 Python 后重试",
      required: true,
      canContinue: false,
    },
    {
      id: "dependencies",
      label: "依赖检查",
      category: "dependencies",
      status: "unknown",
      summary: "当前未检测",
      detail: "依赖检查因 Python 环境不可用而跳过",
      required: true,
      canContinue: false,
    },
    {
      id: "sandbox",
      label: "沙箱状态",
      category: "sandbox",
      status: "unknown",
      summary: "当前未检测",
      required: true,
      canContinue: true,
    },
    {
      id: "filesystem",
      label: "文件系统",
      category: "filesystem",
      status: "ready",
      summary: "目标目录可读",
      required: false,
      canContinue: true,
    },
    {
      id: "permissions",
      label: "权限",
      category: "permissions",
      status: "unknown",
      summary: "当前未检测",
      required: false,
      canContinue: true,
    },
  ],
};

/**
 * unknownValidation — all items show "unknown" status.
 * Default state before any validation-like data is provided.
 */
export const unknownValidation: RuntimeEnvironmentValidation = {
  overallStatus: "unknown",
  overallSummary: "环境预览 — 当前未执行实际检测，需在 Runtime 执行前确认",
  items: [
    {
      id: "python",
      label: "Python 环境",
      category: "python",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验 Python 环境可用性",
      required: true,
      canContinue: false,
    },
    {
      id: "dependencies",
      label: "依赖检查",
      category: "dependencies",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验依赖完整性",
      required: true,
      canContinue: false,
    },
    {
      id: "sandbox",
      label: "沙箱状态",
      category: "sandbox",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验沙箱环境",
      required: true,
      canContinue: true,
    },
    {
      id: "filesystem",
      label: "文件系统",
      category: "filesystem",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验文件系统权限",
      required: false,
      canContinue: true,
    },
    {
      id: "permissions",
      label: "权限",
      category: "permissions",
      status: "unknown",
      summary: "当前未检测",
      detail: "后续 Runtime 确认前会校验必要权限",
      required: false,
      canContinue: true,
    },
  ],
};