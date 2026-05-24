/**
 * Phase Skill-Hub-v1: Skill Execution IPC Handlers
 *
 * Exposes skill execution pipeline to renderer via `skill:execute` and
 * `skill:getHubDefinition` channels.
 */

import { ipcMain, shell } from "electron";
import { builtInSkills } from "../../shared/skills/builtins";
import { executeSkill } from "../services/skillExecutor";
import { formatVaultNotesForPrompt } from "../../shared/skills/vaultContext";
import type { VaultItem, ScriptLanguage, ScriptPreflightResult } from "../../shared/types";
import type { VaultRepository } from "../../database/vaultRepository";
import type { HubSkillDefinition, SkillExecuteRequest, SkillExecuteResult } from "../../shared/skills/types";
import { runTool, createElectronToolRunnerDeps } from "../services/toolRunner";
import * as path from "node:path";
import * as fs from "node:fs";
import * as os from "node:os";
import { app } from "electron";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const SKILL_EXECUTION_CHANNELS = {
  EXECUTE: "skill:execute",
  EXECUTE_SCRIPT: "skill:executeScript",
  CHECK_RUNTIME: "skill:checkRuntime",
  GET_HUB_DEFINITION: "skill:getHubDefinition",
  LIST_HUB_SKILLS: "skill:listHubSkills",
  LIST_BUILTIN_SKILLS: "skill:listBuiltinSkills",
} as const;

/**
 * Register skill execution IPC handlers.
 * Must be called in main process after AIClient is initialized.
 */
export function registerSkillExecutionHandlers(vaultRepo: VaultRepository): void {
  // ── Get full HubSkillDefinition by id ───────────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.GET_HUB_DEFINITION,
    (_event, skillId: string): HubSkillDefinition | null => {
      return builtInSkills.find((s) => s.id === skillId) ?? null;
    },
  );

  // ── List all Hub Skill definitions ──────────────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.LIST_HUB_SKILLS,
    (): HubSkillDefinition[] => {
      return builtInSkills;
    },
  );

  // ── List built-in skill definitions (alias) ─────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.LIST_BUILTIN_SKILLS,
    (): HubSkillDefinition[] => {
      return builtInSkills;
    },
  );

  // ── Execute a skill ─────────────────────────────────────────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.EXECUTE,
    async (_event, request: SkillExecuteRequest): Promise<SkillExecuteResult> => {
      const skill = builtInSkills.find((s) => s.id === request.skillId);
      if (!skill) {
        return {
          content: "",
          error: `Skill "${request.skillId}" not found.`,
        };
      }

      // Phase Vault-Skill: Fetch vault notes if requested
      let vaultContext: string | undefined;
      if (request.vaultNoteIds && request.vaultNoteIds.length > 0) {
        const notes: VaultItem[] = [];
        for (const id of request.vaultNoteIds) {
          const note = await vaultRepo.get(id);
          if (note) notes.push(note);
        }
        vaultContext = formatVaultNotesForPrompt(notes);
      }

      return executeSkill(skill, request.formValues, vaultContext);
    },
  );

  // ── Phase Skill-Script-Output-v0: Open file path (safe) ─────────────────
  ipcMain.handle("shell:openPath", async (_event, filePath: string): Promise<string> => {
    // Safety: reject non-absolute paths
    if (!filePath || typeof filePath !== "string") {
      return "路径无效";
    }
    // Reject relative paths, URLs, and non-file schemes
    if (!path.isAbsolute(filePath)) {
      return "仅支持绝对路径";
    }
    // Reject URLs that look like absolute paths but have scheme prefixes
    if (/^(https?|ftp|file|mailto|tel):\/\//i.test(filePath)) {
      return "不支持打开 URL";
    }
    try {
      const result = await shell.openPath(filePath);
      return result; // "" on success, error string on failure
    } catch (err) {
      return err instanceof Error ? err.message : "打开文件失败";
    }
  });

  // ── Phase Skill-Script-Output-v0: Show item in folder (safe) ────────────
  ipcMain.handle("shell:showItemInFolder", async (_event, filePath: string): Promise<void> => {
    // Safety: reject non-absolute paths
    if (!filePath || typeof filePath !== "string") {
      throw new Error("路径无效");
    }
    if (!path.isAbsolute(filePath)) {
      throw new Error("仅支持绝对路径");
    }
    if (/^(https?|ftp|file|mailto|tel):\/\//i.test(filePath)) {
      throw new Error("不支持打开 URL");
    }
    shell.showItemInFolder(filePath);
  });

  // ── Phase Skill-Script-Preflight-v0: Preflight runtime check ────────────

  const execFileAsync = promisify(execFile);

  interface CheckResult {
    available: boolean;
    command?: string;
    version?: string;
    error?: string;
  }

  async function checkPythonRuntime(): Promise<CheckResult> {
    const TIMEOUT = 5000; // 5 seconds

    // Try "python --version" first
    try {
      const { stdout, stderr } = await execFileAsync("python", ["--version"], {
        timeout: TIMEOUT,
      });
      const version = (stdout || stderr || "").trim().replace(/^Python /i, "");
      return { available: true, command: "python", version };
    } catch {
      // Fallback: "py --version" on Windows
      try {
        const { stdout, stderr } = await execFileAsync("py", ["--version"], {
          timeout: TIMEOUT,
        });
        const version = (stdout || stderr || "").trim().replace(/^Python /i, "");
        return { available: true, command: "py", version };
      } catch {
        return { available: false, error: "未检测到 Python，请安装 Python" };
      }
    }
  }

  async function checkPowerShellRuntime(): Promise<CheckResult> {
    const TIMEOUT = 5000;

    try {
      const { stdout } = await execFileAsync(
        "powershell",
        ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.ToString()"],
        { timeout: TIMEOUT },
      );
      const version = stdout.trim();
      return { available: true, command: "powershell", version };
    } catch {
      return { available: false, error: "未检测到 PowerShell" };
    }
  }

  async function checkBatRuntime(): Promise<CheckResult> {
    const TIMEOUT = 5000;

    try {
      const { stdout } = await execFileAsync(
        "cmd",
        ["/c", "ver"],
        { timeout: TIMEOUT },
      );
      const version = stdout.trim();
      return { available: true, command: "cmd", version };
    } catch {
      return { available: false, error: "未检测到 Windows 命令行" };
    }
  }

  const RUNTIME_CHECKERS: Record<ScriptLanguage, () => Promise<CheckResult>> = {
    python: checkPythonRuntime,
    powershell: checkPowerShellRuntime,
    bat: checkBatRuntime,
  };

  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.CHECK_RUNTIME,
    async (_event, language: ScriptLanguage): Promise<ScriptPreflightResult> => {
      // Validate language allowlist
      const ALLOWED_LANGUAGES: ScriptLanguage[] = ["python", "powershell", "bat"];
      if (!ALLOWED_LANGUAGES.includes(language)) {
        return { available: false, error: `不支持的脚本语言: ${language}` };
      }

      const checker = RUNTIME_CHECKERS[language];
      if (!checker) {
        return { available: false, error: `不支持的脚本语言: ${language}` };
      }

      try {
        const result = await checker();
        return result;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        return { available: false, error: errorMsg };
      }
    },
  );

  // ── Phase Skill-Script-v0: Execute a script code block ──────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.EXECUTE_SCRIPT,
    async (_event, params: { code: string; language: "python" | "powershell" | "bat" }): Promise<{ success: boolean; output: string; error?: string }> => {
      // Validate language allowlist
      const ALLOWED_LANGUAGES = ["python", "powershell", "bat"] as const;
      if (!ALLOWED_LANGUAGES.includes(params.language)) {
        return { success: false, output: "", error: `不支持的脚本语言: ${params.language}` };
      }

      // Reject empty code
      if (!params.code || params.code.trim().length === 0) {
        return { success: false, output: "", error: "脚本代码为空" };
      }

      // Map language to file extension
      const EXTENSIONS: Record<string, string> = {
        python: "py",
        powershell: "ps1",
        bat: "bat",
      };

      const ext = EXTENSIONS[params.language];
      const timestamp = Date.now();
      const fileName = `woden_skill_${timestamp}.${ext}`;

      // Write temp file
      const tempDir = os.tmpdir();
      const tempFilePath = path.join(tempDir, fileName);

      let tempFileCreated = false;

      try {
        fs.writeFileSync(tempFilePath, params.code, "utf-8");
        tempFileCreated = true;

        // Determine working directory
        let workingDir: string | undefined;
        try {
          const projectFolder = app.getPath("documents");
          workingDir = projectFolder || tempDir;
        } catch {
          workingDir = tempDir;
        }

        // Use toolRunner runTool with type: "script" and target = temp file path
        const deps = createElectronToolRunnerDeps();
        const scriptTool: import("../../shared/types").WorkspaceTool = {
          id: `__skill_script_${timestamp}`,
          name: fileName,
          type: "script",
          target: tempFilePath,
          createdAt: new Date().toISOString(),
        };

        // Run with timeout
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("执行超时 (30秒)")), 30_000)
        );

        const result = await Promise.race([
          runTool(scriptTool, workingDir, deps),
          timeoutPromise,
        ]);

        if (result.success) {
          return { success: true, output: result.output };
        } else {
          return { success: false, output: "", error: result.output };
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        return { success: false, output: "", error: errorMsg };
      } finally {
        // Clean up temp file
        if (tempFileCreated) {
          try {
            fs.unlinkSync(tempFilePath);
          } catch {
            // Ignore cleanup errors
          }
        }
      }
    },
  );
}