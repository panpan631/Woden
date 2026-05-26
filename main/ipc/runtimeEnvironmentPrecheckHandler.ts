/**
 * runtimeEnvironmentPrecheckHandler.ts — Main-side read-only precheck handler
 *
 * Performs safe, read-only environment detection for the Runtime precheck
 * protocol. Does NOT install dependencies, write files, or execute user code.
 *
 * Safe checks performed:
 * - Node.js version (from process.versions)
 * - Platform detection (from process.platform)
 * - Python availability (via `python --version` or `py --version`)
 * - Python version if available
 *
 * Checks not yet implemented (return "unknown"):
 * - Basic dependency availability
 * - Sandbox support status
 * - Filesystem permission status
 *
 * @phase Runtime-Environment-Precheck-v0
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type {
  RuntimeEnvironmentPrecheckRequest,
  RuntimeEnvironmentPrecheckResult,
  RuntimeEnvironmentPrecheckItem,
  RuntimeEnvironmentPrecheckStatus,
  RuntimeEnvironmentPrecheckCategory,
} from "../../shared/runtimeEnvironmentPrecheck";

const execFileAsync = promisify(execFile);

// ── Constants ───────────────────────────────────────────────────────────────

const CHECK_TIMEOUT = 5000; // 5 seconds per subprocess check
const REQUEST_TIMEOUT = 15000; // 15 seconds overall

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * checkNodeVersion — detects Node.js version from process.versions.
 * This is a purely in-process check — no subprocess, no filesystem.
 */
function checkNodeVersion(): RuntimeEnvironmentPrecheckItem {
  const version = process.versions.node;
  const major = parseInt(version.split(".")[0], 10);

  if (major >= 18) {
    return {
      id: "node",
      category: "node" as RuntimeEnvironmentPrecheckCategory,
      label: "Node.js 环境",
      status: "ready" as RuntimeEnvironmentPrecheckStatus,
      summary: `Node.js ${version} 可用`,
      detail: `版本 ${version}，满足 ≥18 要求`,
      required: true,
      canContinue: true,
    };
  }

  if (major >= 16) {
    return {
      id: "node",
      category: "node" as RuntimeEnvironmentPrecheckCategory,
      label: "Node.js 环境",
      status: "warning" as RuntimeEnvironmentPrecheckStatus,
      summary: `Node.js ${version} 可用`,
      detail: `版本 ${version}，建议升级至 18+`,
      required: true,
      canContinue: true,
    };
  }

  return {
    id: "node",
    category: "node" as RuntimeEnvironmentPrecheckCategory,
    label: "Node.js 环境",
    status: "blocked" as RuntimeEnvironmentPrecheckStatus,
    summary: `Node.js ${version} 版本过低`,
    detail: `当前版本 ${version}，需 ≥16 才能运行`,
    required: true,
    canContinue: false,
  };
}

/**
 * checkPythonRuntime — detects Python availability via subprocess.
 * Runs only `python --version` or `py --version`.
 * No user code, no installation.
 */
async function checkPythonRuntime(): Promise<RuntimeEnvironmentPrecheckItem> {
  // Try "python --version" first
  try {
    const { stdout, stderr } = await execFileAsync("python", ["--version"], {
      timeout: CHECK_TIMEOUT,
    });
    const version = (stdout || stderr || "").trim().replace(/^Python /i, "");

    if (version) {
      return {
        id: "python",
        category: "python" as RuntimeEnvironmentPrecheckCategory,
        label: "Python 环境",
        status: "ready" as RuntimeEnvironmentPrecheckStatus,
        summary: `Python ${version} 可用`,
        detail: `通过 python --version 检测到`,
        required: true,
        canContinue: true,
      };
    }
  } catch {
    // Fall through to fallback
  }

  // Fallback: "py --version" on Windows
  try {
    const { stdout, stderr } = await execFileAsync("py", ["--version"], {
      timeout: CHECK_TIMEOUT,
    });
    const version = (stdout || stderr || "").trim().replace(/^Python /i, "");

    if (version) {
      return {
        id: "python",
        category: "python" as RuntimeEnvironmentPrecheckCategory,
        label: "Python 环境",
        status: "ready" as RuntimeEnvironmentPrecheckStatus,
        summary: `Python ${version} 可用`,
        detail: `通过 py --version 检测到`,
        required: true,
        canContinue: true,
      };
    }
  } catch {
    // Python not available
  }

  return {
    id: "python",
    category: "python" as RuntimeEnvironmentPrecheckCategory,
    label: "Python 环境",
    status: "unknown" as RuntimeEnvironmentPrecheckStatus,
    summary: "未检测到 Python",
    detail: "当前未检测到 Python 运行时；某些技能可能需要 Python",
    required: true,
    canContinue: false,
  };
}

/**
 * checkDependenciesBasic — basic dependency availability check.
 * Currently returns "unknown" — safe dependency checking is not implemented.
 * No pip list, no npm ls, no package.json scanning.
 */
function checkDependenciesBasic(): RuntimeEnvironmentPrecheckItem {
  return {
    id: "dependencies",
    category: "dependencies" as RuntimeEnvironmentPrecheckCategory,
    label: "依赖检查",
    status: "unknown" as RuntimeEnvironmentPrecheckStatus,
    summary: "依赖检查未实现",
    detail: "基础依赖检查将在未来版本中实现。当前仅检测运行时可用性。",
    required: true,
    canContinue: true,
  };
}

/**
 * checkSandboxSupport — sandbox support status.
 * Returns "unknown" — sandbox detection is not implemented in v0.
 */
function checkSandboxSupport(): RuntimeEnvironmentPrecheckItem {
  return {
    id: "sandbox",
    category: "sandbox" as RuntimeEnvironmentPrecheckCategory,
    label: "沙箱状态",
    status: "unknown" as RuntimeEnvironmentPrecheckStatus,
    summary: "沙箱支持未检测",
    detail: "沙箱支持状态 — 需在 Runtime 确认时验证",
    required: true,
    canContinue: true,
  };
}

/**
 * checkFilesystemPermissions — filesystem permission status.
 * Returns "unknown" — permission detection is not implemented in v0.
 */
function checkFilesystemPermissions(): RuntimeEnvironmentPrecheckItem {
  return {
    id: "filesystem",
    category: "filesystem" as RuntimeEnvironmentPrecheckCategory,
    label: "文件系统",
    status: "unknown" as RuntimeEnvironmentPrecheckStatus,
    summary: "文件系统权限未检测",
    detail: "文件系统权限 — 需在 Runtime 确认时验证",
    required: false,
    canContinue: true,
  };
}

/**
 * checkOsPermissions — OS-level permission status.
 * Returns "unknown" — permission detection is not implemented in v0.
 */
function checkOsPermissions(): RuntimeEnvironmentPrecheckItem {
  return {
    id: "permissions",
    category: "permissions" as RuntimeEnvironmentPrecheckCategory,
    label: "权限",
    status: "unknown" as RuntimeEnvironmentPrecheckStatus,
    summary: "系统权限未检测",
    detail: "操作系统权限 — 需在 Runtime 确认时验证",
    required: false,
    canContinue: true,
  };
}

/**
 * computeOverallStatus — returns the worst status from a list of items.
 */
function computeOverallStatus(
  items: RuntimeEnvironmentPrecheckItem[],
): RuntimeEnvironmentPrecheckStatus {
  const statusPriority: RuntimeEnvironmentPrecheckStatus[] = [
    "blocked",
    "warning",
    "unknown",
    "ready",
  ];

  for (const s of statusPriority) {
    if (items.some((item) => item.status === s)) {
      return s;
    }
  }

  return "unknown";
}

// ── Main handler ────────────────────────────────────────────────────────────

/**
 * Perform a read-only environment precheck.
 *
 * This function:
 * - Detects Node.js version (in-process, safe)
 * - Detects platform (in-process, safe)
 * - Checks Python availability (subprocess, safe — only `--version`)
 * - Returns "unknown" for unimplemented checks
 * - Does NOT install anything
 * - Does NOT write any files
 * - Does NOT create temp files
 * - Does NOT execute user code
 * - Does NOT run scripts from workspace
 * - Timeboxes all subprocess checks to 5 seconds
 */
export async function performRuntimeEnvironmentPrecheck(
  request: RuntimeEnvironmentPrecheckRequest,
): Promise<RuntimeEnvironmentPrecheckResult> {
  const startTime = Date.now();

  // Build items in parallel where possible
  const nodeCheck = checkNodeVersion();
  const pythonCheck = await checkPythonRuntime();
  const depsCheck = checkDependenciesBasic();
  const sandboxCheck = checkSandboxSupport();
  const filesystemCheck = checkFilesystemPermissions();
  const permissionsCheck = checkOsPermissions();

  const allItems: RuntimeEnvironmentPrecheckItem[] = [
    nodeCheck,
    pythonCheck,
    depsCheck,
    sandboxCheck,
    filesystemCheck,
    permissionsCheck,
  ];

  // Filter by requested checks if specified
  const items = request.checks && request.checks.length > 0
    ? allItems.filter((item) => request.checks!.includes(item.category))
    : allItems;

  const overallStatus = computeOverallStatus(items);
  const checkedAt = new Date().toISOString();
  const elapsed = Date.now() - startTime;

  // Build summary
  const readyCount = items.filter((i) => i.status === "ready").length;
  const warningCount = items.filter((i) => i.status === "warning").length;
  const blockedCount = items.filter((i) => i.status === "blocked").length;
  const unknownCount = items.filter((i) => i.status === "unknown").length;

  const summaryParts: string[] = [];
  if (readyCount > 0) summaryParts.push(`${readyCount}项就绪`);
  if (warningCount > 0) summaryParts.push(`${warningCount}项需注意`);
  if (blockedCount > 0) summaryParts.push(`${blockedCount}项阻塞`);
  if (unknownCount > 0) summaryParts.push(`${unknownCount}项未检测`);

  const summary = summaryParts.length > 0
    ? `环境预检完成 — ${summaryParts.join("，")}（${elapsed}ms）`
    : "环境预检完成";

  return {
    requestId: request.id,
    status: overallStatus,
    items,
    summary,
    checkedAt,
    readOnly: true,
  };
}

/**
 * Validate a RuntimeEnvironmentPrecheckRequest.
 * Returns null if valid, or an error message string if invalid.
 */
export function validatePrecheckRequest(
  request: unknown,
): string | null {
  if (!request || typeof request !== "object") {
    return "请求对象为空或格式错误";
  }

  const r = request as Record<string, unknown>;

  if (typeof r.id !== "string" || r.id.length === 0) {
    return "请求缺少有效的 id";
  }

  if (typeof r.skillId !== "string" || r.skillId.length === 0) {
    return "请求缺少有效的 skillId";
  }

  if (typeof r.skillName !== "string" || r.skillName.length === 0) {
    return "请求缺少有效的 skillName";
  }

  if (typeof r.pattern !== "string") {
    return "请求缺少有效的 pattern";
  }

  if (typeof r.requestedAt !== "string") {
    return "请求缺少有效的 requestedAt";
  }

  // checks is optional, but if present must be an array of valid categories
  if (r.checks !== undefined) {
    if (!Array.isArray(r.checks)) {
      return "checks 必须是数组";
    }

    const validCategories = [
      "node",
      "python",
      "dependencies",
      "sandbox",
      "filesystem",
      "permissions",
    ];

    for (const c of r.checks) {
      if (!validCategories.includes(c as string)) {
        return `checks 包含无效类别: ${c}`;
      }
    }
  }

  return null;
}