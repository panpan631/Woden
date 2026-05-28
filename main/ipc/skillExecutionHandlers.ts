/**
 * Phase Skill-Hub-v1: Skill Execution IPC Handlers
 *
 * Exposes skill execution pipeline to renderer via `skill:execute` and
 * related IPC channels.
 *
 * Idempotency: registerSkillExecutionHandlers() uses a module-level guard
 * flag to prevent double-registration of ipcMain.handle channels.
 */

import { ipcMain, shell } from "electron";
import { builtInSkills } from "../../shared/skills/builtins";
import { executeSkill } from "../services/skillExecutor";
import { formatVaultNotesForPrompt } from "../../shared/skills/vaultContext";
import { classifyScriptError } from "../../shared/scriptErrorClassifier";
import type { VaultItem, ScriptLanguage, ScriptPreflightResult, PythonDepCheckResult, PythonDepInstallResult, ScriptDryRunResult, ScriptResult } from "../../shared/types";
import type { VaultRepository } from "../../database/vaultRepository";
import type { HubSkillDefinition, SkillExecuteRequest, SkillExecuteResult } from "../../shared/skills/types";
import { runTool, createElectronToolRunnerDeps } from "../services/toolRunner";
import { detectThirdPartyPackages } from "../../shared/pythonDepParser";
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
  CHECK_PYTHON_DEPS: "skill:checkPythonDeps",
  CHECK_SCRIPT_DRY_RUN: "skill:checkScriptDryRun",
  LIST_HUB_SKILLS: "skill:listHubSkills",
  LIST_BUILTIN_SKILLS: "skill:listBuiltinSkills",
} as const;

let skillExecutionHandlersRegistered = false;

/**
 * Register skill execution IPC handlers.
 * Must be called in main process after AIClient is initialized.
 * Idempotent: safe to call multiple times; only first invocation registers handlers.
 */
export function registerSkillExecutionHandlers(vaultRepo: VaultRepository): void {
  if (skillExecutionHandlersRegistered) {
    return;
  }
  skillExecutionHandlersRegistered = true;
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

  // ── Phase Controlled-Runtime-Execution-v4: Registration DELEGATED ─────
  // The IPC channel 'skill:requestControlledRuntimeExecution' is registered
  // by registerControlledRuntimeExecutionHandler() in runtimeControlledExecutionHandler.ts,
  // which is called from registerWorkspaceIpc() in main/ipc.ts.
  // That handler provides the canonical implementation with real read-only
  // execution, new-output creation, and chain verification.
  // This block intentionally left empty to avoid duplicate IPC registration.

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

  // ── Phase Python-Dep-Check-v0: Check Python dependencies ────────────────
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.CHECK_PYTHON_DEPS,
    async (_event, code: string): Promise<PythonDepCheckResult> => {
      if (!code || typeof code !== "string") {
        return { allInstalled: false, missing: [], detected: [], error: "无效的脚本代码" };
      }

      // 1. Parse imports and detect third-party packages
      const packages = detectThirdPartyPackages(code);
      if (packages.length === 0) {
        // No third-party packages detected — nothing to check
        return { allInstalled: true, missing: [], detected: [] };
      }

      // 2. Check each package using `python -c "import PACKAGE"`
      const missing: string[] = [];
      const TIMEOUT = 10_000; // 10 seconds per check

      for (const pkg of packages) {
        try {
          await execFileAsync("python", ["-c", `import ${pkg}`], { timeout: TIMEOUT });
        } catch {
          missing.push(pkg);
        }
      }

      return {
        allInstalled: missing.length === 0,
        missing,
        detected: packages,
      };
    },
  );

  // ── Phase Python-Dep-Install-v0: Install Python dependencies ────────────

  const INSTALL_CHANNEL = "skill:installPythonDependencies";

  ipcMain.handle(
    INSTALL_CHANNEL,
    async (_event, packages: string[]): Promise<PythonDepInstallResult> => {
      // Validate: packages must be non-empty array
      if (!Array.isArray(packages) || packages.length === 0) {
        return { success: false, output: "", error: "包列表为空" };
      }

      // Safety: reject invalid package names (npm-like/pip-safe pattern)
      const PACKAGE_PATTERN = /^[a-zA-Z0-9_.-]+$/;
      const invalid = packages.filter((pkg) => !PACKAGE_PATTERN.test(pkg));
      if (invalid.length > 0) {
        return {
          success: false,
          output: "",
          error: `包含无效的包名: ${invalid.join(", ")}。包名只能包含字母、数字、下划线、点和连字符。`,
        };
      }

      // Safety: reject URLs or paths disguised as packages
      const urlPattern = /^(https?|ftp|file):\/\//i;
      const pathPattern = /^[/\\]|[a-zA-Z]:[/\\]/;
      const hasUrl = packages.some((pkg) => urlPattern.test(pkg));
      const hasPath = packages.some((pkg) => pathPattern.test(pkg));
      if (hasUrl || hasPath) {
        return { success: false, output: "", error: "不支持 URL 或路径作为包名" };
      }

      // Safety: reject -r requirements.txt flag disguised as package
      if (packages.some((pkg) => pkg.startsWith("-"))) {
        return { success: false, output: "", error: "不允许使用 pip 参数" };
      }

      try {
        // Build command: python -m pip install PACKAGE1 PACKAGE2 ...
        const args = ["-m", "pip", "install", ...packages];
        const { stdout, stderr } = await execFileAsync("python", args, {
          timeout: 120_000, // 120 seconds
          maxBuffer: 10 * 1024 * 1024, // 10MB output buffer
        });

        const output = (stdout + stderr).trim();
        return { success: true, output };
      } catch (err: any) {
        const output = err.stdout || err.stderr || "";
        const errorMsg = err.message || String(err);
        return {
          success: false,
          output: output,
          error: `安装失败: ${errorMsg}`,
        };
      }
    },
  );

  // ── Phase Script-Dry-Run-v1: Dry-run validation for scripts ────────────
  // Features:
  // - Path extraction: detects absolute Windows paths from Python string literals
  // - Path existence check: reports missing paths
  // - Write-risk detection: identifies file modification operations
  // - No AI repair, no execution, no file changes

  /**
   * Extract absolute Windows paths from Python code.
   *
   * Handles patterns:
   * - r"C:\path\file"
   * - "C:\path\file"
   * - 'C:\path\file'
   * - pathlib.Path("C:\path\file")
   * - pathlib.Path('C:\path\file')
   *
   * Only extracts absolute Windows paths. Does NOT evaluate Python code.
   * Deduplicates results, preserving order of first occurrence.
   */
  function extractWindowsPaths(code: string): string[] {
    const seen = new Set<string>();
    const paths: string[] = [];

    // Pattern 1: pathlib.Path("...") or pathlib.Path('...')
    // Matches: pathlib.Path("C:\...") or pathlib.Path('C:\...')
    const pathlibPattern = /pathlib\.Path\(\s*(["'])([a-zA-Z]:\\[a-zA-Z0-9_\-.\s\\]*?)\1\s*\)/g;
    let match: RegExpExecArray | null;
    while ((match = pathlibPattern.exec(code)) !== null) {
      const p = match[2].trim();
      if (p.startsWith(/[a-zA-Z]:\\/.exec(p)?.[0] || "") && !seen.has(p)) {
        seen.add(p);
        paths.push(p);
      }
    }

    // Pattern 2: String literals with absolute Windows paths
    // r"C:\...", "C:\...", 'C:\...'
    // We need to be careful not to match inside pathlib.Path() calls already handled
    const stringPattern = /(["'])(r?)([a-zA-Z]:\\(?:[^'"\n\r\\]|\\.)*?)\1/g;
    while ((match = stringPattern.exec(code)) !== null) {
      const raw = match[1]; // quote char
      const prefix = match[2] || ""; // r prefix if present
      const p = match[3]; // the captured path content

      // Skip if this is a pathlib.Path(...) call — those are handled above
      // We detect this by looking backward from the match position for "Path("
      const precedingText = code.slice(Math.max(0, match.index - 20), match.index);
      if (/pathlib\.\s*Path\s*\(\s*$/.test(precedingText)) {
        continue;
      }

      // Validate it starts with a drive letter
      const driveMatch = /^[a-zA-Z]:\\/.exec(p);
      if (!driveMatch) continue;

      // Take only up to the first invalid path char that would break a path
      // but keep backslash separators, letters, numbers, spaces, dots, hyphens, underscores
      const cleanPath = p.replace(/[<>:"|?*]/g, "").trim();
      if (cleanPath && !seen.has(cleanPath)) {
        seen.add(cleanPath);
        paths.push(cleanPath);
      }
    }

    return paths;
  }

  /**
   * Detect write-risk operations by string matching.
   *
   * Checks for:
   * - os.remove, os.unlink
   * - shutil.rmtree
   * - os.rename, os.replace
   * - open(..., "w"), open(..., "a")
   * - Path.write_text, Path.write_bytes
   */
  function detectWriteRisks(code: string): string[] {
    const risks: string[] = [];
    const riskPatterns: { pattern: RegExp; label: string }[] = [
      { pattern: /\bos\.remove\s*\(/g, label: "os.remove — 删除文件" },
      { pattern: /\bos\.unlink\s*\(/g, label: "os.unlink — 删除文件" },
      { pattern: /\bshutil\.rmtree\s*\(/g, label: "shutil.rmtree — 删除目录树" },
      { pattern: /\bos\.rename\s*\(/g, label: "os.rename — 重命名/移动文件" },
      { pattern: /\bos\.replace\s*\(/g, label: "os.replace — 替换文件" },
      { pattern: /open\s*\([^)]*["']w["']/g, label: 'open(..., "w") — 写入文件' },
      { pattern: /open\s*\([^)]*["']a["']/g, label: 'open(..., "a") — 追加文件' },
      { pattern: /\.write_text\s*\(/g, label: ".write_text — 写入文本文件" },
      { pattern: /\.write_bytes\s*\(/g, label: ".write_bytes — 写入二进制文件" },
    ];

    const seen = new Set<string>();
    for (const { pattern, label } of riskPatterns) {
      // Reset lastIndex for sticky patterns
      pattern.lastIndex = 0;
      if (pattern.test(code)) {
        if (!seen.has(label)) {
          seen.add(label);
          risks.push(label);
        }
      }
    }

    return risks;
  }

  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.CHECK_SCRIPT_DRY_RUN,
    async (_event, code: string): Promise<ScriptDryRunResult> => {
      // Validate input
      if (!code || typeof code !== "string" || code.trim().length === 0) {
        return { success: false, missingPaths: [], writeRisks: [], error: "脚本代码为空" };
      }

      // Safety: no script execution — only static analysis

      // 1. Extract absolute Windows paths from code
      const extractedPaths = extractWindowsPaths(code);

      // 2. Check path existence
      const missingPaths: string[] = [];
      for (const p of extractedPaths) {
        // Normalize path separators for Windows
        const normalizedPath = p.replace(/\//g, "\\");
        try {
          if (!fs.existsSync(normalizedPath)) {
            missingPaths.push(normalizedPath);
          }
        } catch {
          // If fs.existsSync throws (e.g., invalid path chars), treat as missing
          missingPaths.push(normalizedPath);
        }
      }

      // 3. Detect write-risk operations
      const writeRisks = detectWriteRisks(code);

      // 4. Determine success
      // Success = no missing paths detected AND no fatal errors
      const success = missingPaths.length === 0;

      return {
        success,
        missingPaths,
        writeRisks,
        error: undefined,
      };
    },
  );

  // ── Phase Skill-Script-v0: Execute a script code block ──────────────────
  // Phase Runtime-Error-Classification-v0: On failure, classify error text
  // and attach structured errorClassification to the ScriptResult.
  ipcMain.handle(
    SKILL_EXECUTION_CHANNELS.EXECUTE_SCRIPT,
    async (_event, params: { code: string; language: "python" | "powershell" | "bat" }): Promise<ScriptResult> => {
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
          // Phase Runtime-Error-Classification-v0: On failure, classify the error
          // Extract error text: priority = stderr from result.output > error.message
          const errorText = result.output || "";
          const classification = classifyScriptError(errorText);
          return {
            success: false,
            output: "",
            error: result.output,
            errorClassification: classification,
          };
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        // Phase Runtime-Error-Classification-v0: Classify the thrown error
        const classification = classifyScriptError(errorMsg);
        return {
          success: false,
          output: "",
          error: errorMsg,
          errorClassification: classification,
        };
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