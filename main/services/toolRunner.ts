/**
 * Tool execution service.
 *
 * Supports all WorkspaceToolType values.  Platform-specific shell APIs are
 * injected as dependencies so this module is fully testable without Electron.
 */

import { exec, type ExecException } from "node:child_process";
import type { ToolRunResult, WorkspaceTool } from "../../shared/types";
import { buildScriptCommand } from "./toolTargetResolver";

// ── Dependency interface ──────────────────────────────────────────────────────

export interface ToolRunnerDeps {
  /** Open a path (app/file/folder) with the OS default handler.
   *  Resolves to an empty string on success, or an error message on failure. */
  openPath(target: string): Promise<string>;

  /** Open a URL in the default browser. */
  openExternal(url: string): Promise<void>;

  /** Execute a shell command.  Resolves with stdout/stderr output. */
  execCommand(command: string, cwd?: string): Promise<ToolRunResult>;
}

// ── Electron factory ──────────────────────────────────────────────────────────

/** Deferred require so this file can be imported in test environments. */
export function createElectronToolRunnerDeps(): ToolRunnerDeps {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { shell } = require("electron") as typeof import("electron");
  return {
    openPath:    (target) => shell.openPath(target),
    openExternal:(url)    => shell.openExternal(url),
    execCommand: runShellCommand
  };
}

// ── Shell command helper ──────────────────────────────────────────────────────

function runShellCommand(command: string, cwd?: string): Promise<ToolRunResult> {
  return new Promise((resolve) => {
    exec(command, { cwd, shell: true as unknown as string }, (error: ExecException | null, stdout: string, stderr: string) => {
      if (error) {
        resolve({ success: false, output: stderr.trim() || error.message });
      } else {
        resolve({ success: true, output: stdout.trim() || "(命令已执行，无输出)" });
      }
    });
  });
}

// ── runTool ───────────────────────────────────────────────────────────────────

/**
 * Execute a single workspace tool.
 *
 * Execution strategy by type:
 *  - app / file / folder → shell.openPath (OS default handler)
 *  - url                 → shell.openExternal (default browser)
 *  - script              → exec the script path as a shell command
 *  - command             → exec the raw command string
 */
export async function runTool(
  tool: WorkspaceTool,
  /** Working directory for exec-based tools (usually the workspace project folder). */
  workingDir: string | undefined,
  deps: ToolRunnerDeps
): Promise<ToolRunResult> {
  try {
    switch (tool.type) {
      case "url": {
        await deps.openExternal(tool.target);
        return { success: true, output: `已在浏览器中打开：${tool.target}` };
      }

      case "command": {
        return deps.execCommand(tool.target, workingDir);
      }

      case "script": {
        // Wrap the script path with the appropriate runtime launcher
        const cmd = buildScriptCommand(tool.target);
        return deps.execCommand(cmd, workingDir);
      }

      // app, file, folder — all delegate to the OS open-path mechanism
      default: {
        const errorMsg = await deps.openPath(tool.target);
        return errorMsg
          ? { success: false, output: errorMsg }
          : { success: true,  output: `已打开：${tool.target}` };
      }
    }
  } catch (err) {
    return {
      success: false,
      output: err instanceof Error ? err.message : String(err)
    };
  }
}
