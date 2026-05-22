/**
 * Workspace launch orchestration.
 *
 * Launch order:
 *  1. Open project folder (if enabled)
 *  2. Open URLs
 *  3. Open files
 *  4. Execute startup commands
 *  5. Run all local tools
 *
 * Errors are collected but do not halt the sequence.
 */

import { spawn } from "node:child_process";
import type { LaunchResult, ToolRunResult, Workspace, WorkspaceTool } from "../shared/types";

interface SpawnCommandResult {
  command: string;
  exitCode: number | null;
  stderr?: string;
}

export interface LaunchDependencies {
  openPath(target: string): Promise<string>;
  openExternal(target: string): Promise<void>;
  spawnCommand(command: string): Promise<SpawnCommandResult>;
  runTool(tool: WorkspaceTool): Promise<ToolRunResult>;
}

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function spawnCommand(command: string): Promise<SpawnCommandResult> {
  return new Promise((resolve) => {
    const child = spawn(command, {
      shell: true,
      windowsHide: false,
      stdio: ["ignore", "ignore", "pipe"]
    });

    let stderr = "";
    child.stderr?.on("data", (chunk) => {
      stderr += String(chunk);
    });

    child.on("error", (error) => {
      resolve({ command, exitCode: 1, stderr: error.message });
    });

    child.on("close", (exitCode) => {
      resolve({ command, exitCode, stderr: stderr.trim() });
    });
  });
}

function createElectronLaunchDependencies(): LaunchDependencies {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { shell } = require("electron") as typeof import("electron");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElectronToolRunnerDeps, runTool } = require("./services/toolRunner") as typeof import("./services/toolRunner");

  const toolRunnerDeps = createElectronToolRunnerDeps();

  return {
    openPath: shell.openPath,
    openExternal: shell.openExternal,
    spawnCommand,
    runTool: (tool) => runTool(tool, undefined, toolRunnerDeps)
  };
}

export async function launchWorkspace(
  workspace: Workspace,
  dependencies: LaunchDependencies = createElectronLaunchDependencies()
): Promise<LaunchResult> {
  const errors: string[] = [];

  // ── 1. Open project folder ─────────────────────────────────────────────────
  if (workspace.projectFolder && workspace.openProjectFolderOnLaunch) {
    const message = await dependencies.openPath(workspace.projectFolder);
    if (message) {
      errors.push(`打开文件夹失败 ${workspace.projectFolder}: ${message}`);
    }
  }

  // ── 2. Open URLs ───────────────────────────────────────────────────────────
  for (const url of workspace.urls) {
    try {
      await dependencies.openExternal(url);
    } catch (error) {
      errors.push(`打开 URL 失败 ${url}: ${formatError(error)}`);
    }
  }

  // ── 3. Open files ──────────────────────────────────────────────────────────
  for (const file of workspace.files) {
    const message = await dependencies.openPath(file);
    if (message) {
      errors.push(`打开文件失败 ${file}: ${message}`);
    }
  }

  // ── 4. Execute startup commands ────────────────────────────────────────────
  for (const command of workspace.commands) {
    const result = await dependencies.spawnCommand(command);
    if (result.exitCode !== 0) {
      const details = result.stderr ? `: ${result.stderr}` : "";
      errors.push(`命令执行失败 "${command}"，退出码 ${result.exitCode}${details}`);
    }
  }

  // ── 5. Run autoStart tools in order ─────────────────────────────────────────
  const autoStartTools = (workspace.tools || [])
    .filter((t) => t.autoStart === true)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (autoStartTools.length > 0) {
    for (const tool of autoStartTools) {
      try {
        const result = await dependencies.runTool(tool);
        if (!result.success) {
          errors.push(`工具「${tool.name}」启动失败：${result.output}`);
        }
      } catch (error) {
        errors.push(`工具「${tool.name}」启动失败：${formatError(error)}`);
      }
    }
  }

  return {
    success: errors.length === 0,
    errors
  };
}