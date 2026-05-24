/**
 * Script Error Classification v0
 *
 * Converts script runtime / validation errors into structured error objects
 * for future auto-debug loop support.
 *
 * This is a pure, dependency-light helper module. It does not import:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 *
 * Usage:
 *   const classification = classifyScriptError(stderrOrErrorMessage);
 *   // => { type: "syntax_error", summary: "...", detail: "...", line: 42, canRetry: true }
 */

// ── Types ──────────────────────────────────────────────────────────────────

export type ScriptErrorType =
  | "syntax_error"
  | "module_not_found"
  | "import_error"
  | "file_not_found"
  | "permission_error"
  | "path_error"
  | "unknown_error";

export interface ScriptErrorClassification {
  type: ScriptErrorType;
  summary: string;
  detail: string;
  line?: number;
  canRetry: boolean;
}

// ── Classification Rules ────────────────────────────────────────────────────

/**
 * Attempt to extract a line number from a Python traceback-style error string.
 *
 * Matches patterns such as:
 *   File "...", line 42, in <module>
 *   File "...", line 42
 *   SyntaxError: ... (line 42)
 */
function extractLineNumber(text: string): number | undefined {
  // Pattern 1: `line NNN` in traceback frames
  const tracebackMatch = text.match(/\bline\s+(\d+)\b/i);
  if (tracebackMatch) {
    return parseInt(tracebackMatch[1], 10);
  }

  // Pattern 2: `(line NNN)` parenthesized at end of error
  const parenMatch = text.match(/\(line\s+(\d+)\)/i);
  if (parenMatch) {
    return parseInt(parenMatch[1], 10);
  }

  return undefined;
}

/**
 * Extract a module/package name from a ModuleNotFoundError or ImportError message.
 *
 * Patterns:
 *   ModuleNotFoundError: No module named 'X'
 *   ModuleNotFoundError: No module named "X"
 *   ImportError: No module named X
 *   ImportError: cannot import name 'X'
 */
function extractModuleName(text: string): string | undefined {
  // Pattern 1: No module named 'X' or "..."
  const namedMatch = text.match(/No module named\s+['"]([^'"]+)['"]/i);
  if (namedMatch) {
    return namedMatch[1];
  }

  // Pattern 2: cannot import name 'X'
  const importMatch = text.match(/cannot import name\s+['"]([^'"]+)['"]/i);
  if (importMatch) {
    return importMatch[1];
  }

  return undefined;
}

/**
 * Extract a file path from a FileNotFoundError message.
 *
 * Pattern:
 *   FileNotFoundError: [Errno 2] No such file or directory: 'C:\\path\\to\\file'
 *   FileNotFoundError: [Errno 2] No such file or directory: "C:\\path\\to\\file"
 *   FileNotFoundError: [WinError 2] The system cannot find the file specified: '...'
 */
function extractFilePath(text: string): string | undefined {
  const pathMatch = text.match(/No such file or directory:\s+['"]([^'"]+)['"]/i);
  if (pathMatch) {
    return pathMatch[1];
  }
  return undefined;
}

/**
 * Classify a raw error text / stderr string into a structured ScriptErrorClassification.
 *
 * Rules (in priority order):
 * 1. Python SyntaxError → "syntax_error", canRetry: true
 * 2. ModuleNotFoundError → "module_not_found", canRetry: true
 * 3. ImportError → "import_error", canRetry: true
 * 4. FileNotFoundError → "file_not_found", canRetry: true if input/path issue
 * 5. PermissionError → "permission_error", canRetry: false
 * 6. Path validation errors → "path_error", canRetry: true
 * 7. Fallback → "unknown_error", canRetry: false
 *
 * @param errorText - Raw error text (stderr or validation error message)
 * @returns A structured classification
 */
export function classifyScriptError(errorText: string | undefined | null): ScriptErrorClassification {
  // Guard: empty / null input
  if (!errorText || errorText.trim().length === 0) {
    return {
      type: "unknown_error",
      summary: "No error information available",
      detail: "",
      canRetry: false,
    };
  }

  const text = errorText.trim();

  // ── 1. Python SyntaxError ────────────────────────────────────────────
  if (/^SyntaxError\b|^  SyntaxError:|\bSyntaxError\b/.test(text)) {
    const line = extractLineNumber(text);
    const detail = text.length > 500 ? text.slice(0, 500) + "..." : text;
    return {
      type: "syntax_error",
      summary: line
        ? `Syntax error at line ${line}`
        : "Python syntax error in script",
      detail,
      line,
      canRetry: true,
    };
  }

  // ── 2. ModuleNotFoundError ───────────────────────────────────────────
  if (/^ModuleNotFoundError\b|\bModuleNotFoundError\b/.test(text)) {
    const moduleName = extractModuleName(text);
    const detail = text.length > 500 ? text.slice(0, 500) + "..." : text;
    return {
      type: "module_not_found",
      summary: moduleName
        ? `Missing Python module: ${moduleName}`
        : "A required Python module is not installed",
      detail,
      canRetry: true,
    };
  }

  // ── 3. ImportError ───────────────────────────────────────────────────
  if (/^ImportError\b|\bImportError\b/.test(text)) {
    const moduleName = extractModuleName(text);
    const detail = text.length > 500 ? text.slice(0, 500) + "..." : text;
    return {
      type: "import_error",
      summary: moduleName
        ? `Import failed for: ${moduleName}`
        : "Failed to import a Python module",
      detail,
      canRetry: true,
    };
  }

  // ── 4. FileNotFoundError ─────────────────────────────────────────────
  if (/^FileNotFoundError\b|\bFileNotFoundError\b/.test(text)) {
    const filePath = extractFilePath(text);
    const detail = text.length > 500 ? text.slice(0, 500) + "..." : text;
    return {
      type: "file_not_found",
      summary: filePath
        ? `File not found: ${filePath}`
        : "A required file was not found",
      detail,
      // canRetry true if this appears to be an input/path issue (user can fix path)
      canRetry: true,
    };
  }

  // ── 5. PermissionError ───────────────────────────────────────────────
  if (/^PermissionError\b|\bPermissionError\b|EACCES|EPERM/.test(text)) {
    const detail = text.length > 500 ? text.slice(0, 500) + "..." : text;
    return {
      type: "permission_error",
      summary: "Permission denied — user must resolve permissions manually",
      detail,
      canRetry: false,
    };
  }

  // ── 6. Path validation errors ────────────────────────────────────────
  // These come from dry-run validation, not Python stderr
  if (
    /^(路径不存在|路径无效|invalid path|path not found|the system cannot find)/i.test(text)
  ) {
    const detail = text.length > 500 ? text.slice(0, 500) + "..." : text;
    return {
      type: "path_error",
      summary: "Path validation error — an expected file or directory was not found",
      detail,
      canRetry: true,
    };
  }

  // ── 7. Fallback ──────────────────────────────────────────────────────
  const detail = text.length > 500 ? text.slice(0, 500) + "..." : text;
  return {
    type: "unknown_error",
    summary: "An unexpected error occurred",
    detail,
    canRetry: false,
  };
}