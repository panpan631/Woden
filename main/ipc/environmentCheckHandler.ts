/**
 * Environment Check Handler v0
 *
 * Main-process handler for Environment Check Skill.
 * Uses constrained execFile only — no shell, no subprocess, no install.
 *
 * Authority:
 *   - checks run in main process only
 *   - renderer only invokes safe IPC (skill:environmentCheck)
 *   - no install / repair / pip / npm
 *   - no shell / freeform command execution
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// ── Types ───────────────────────────────────────────────────────────────────

export interface EnvironmentCheckItem {
  tool: string;
  command: string;
  status: "installed" | "missing" | "error";
  version?: string;
  note?: string;
}

export interface EnvironmentCheckResult {
  items: EnvironmentCheckItem[];
  summary: string;
  checkedAt: string;
}

// ── Tool definitions ───────────────────────────────────────────────────────

interface ToolCheck {
  name: string;
  command: string;
  args: string[];
  parseVersion: (stdout: string) => string;
}

const TOOLS: ToolCheck[] = [
  {
    name: "Python",
    command: "python",
    args: ["--version"],
    parseVersion: (out: string) => out.replace(/^Python\s+/i, "").trim().split("\n")[0] || "unknown",
  },
  {
    name: "Node.js",
    command: "node",
    args: ["--version"],
    parseVersion: (out: string) => out.replace(/^v/, "").trim().split("\n")[0] || "unknown",
  },
  {
    name: "Git",
    command: "git",
    args: ["--version"],
    parseVersion: (out: string) => out.replace(/^git version\s+/i, "").trim().split("\n")[0] || "unknown",
  },
  {
    name: "FFmpeg",
    command: "ffmpeg",
    args: ["-version"],
    parseVersion: (out: string) => {
      const match = out.match(/ffmpeg version\s+(\S+)/i);
      return match ? match[1] : "unknown";
    },
  },
];

// ── Check a single tool ─────────────────────────────────────────────────────

async function checkTool(tool: ToolCheck): Promise<EnvironmentCheckItem> {
  try {
    const { stdout, stderr } = await execFileAsync(tool.command, tool.args, {
      timeout: 10_000,
      windowsHide: true,
    });
    const output = stdout || stderr;
    const version = tool.parseVersion(output);
    return {
      tool: tool.name,
      command: tool.command,
      status: "installed",
      version,
      note: "已安装",
    };
  } catch (err: unknown) {
    // ENOENT means command not found
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code === "ENOENT") {
      return {
        tool: tool.name,
        command: tool.command,
        status: "missing",
        note: "未安装 — 请访问官网下载并安装",
      };
    }
    return {
      tool: tool.name,
      command: tool.command,
      status: "error",
      note: nodeErr.message || String(err),
    };
  }
}

// ── Public handler ─────────────────────────────────────────────────────────

/**
 * Perform environment check for all defined tools.
 * Runs in main process only — uses constrained execFile with timeout.
 * No shell, no subprocess spawning, no install, no repair.
 */
export async function handleEnvironmentCheck(): Promise<EnvironmentCheckResult> {
  const items = await Promise.all(TOOLS.map(checkTool));

  const installedCount = items.filter((i) => i.status === "installed").length;
  const missingCount = items.filter((i) => i.status === "missing").length;
  const total = items.length;

  const summary = `${installedCount}/${total} 工具已安装${missingCount > 0 ? `，${missingCount} 个缺失` : ""}`;

  return {
    items,
    summary,
    checkedAt: new Date().toISOString(),
  };
}