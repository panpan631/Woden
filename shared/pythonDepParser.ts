/**
 * Python Dependency Parser v0
 *
 * Parses simple Python import statements from script code and identifies
 * third-party packages (excluding Python standard library modules).
 *
 * Handled patterns:
 *   - import pandas
 *   - import pandas as pd
 *   - from openpyxl import Workbook
 *
 * This module is shared between main (IPC handler) and tests.
 */

// ── Python Standard Library modules (v0 curated list) ─────────────────────

const STDLIB_MODULES = new Set([
  "os", "sys", "pathlib", "json", "csv", "re", "glob", "time",
  "datetime", "subprocess", "shutil", "tempfile", "typing", "math",
  "collections", "io", "functools", "itertools", "hashlib", "base64",
  "uuid", "argparse", "logging", "threading", "multiprocessing",
  "socket", "http", "urllib", "xml", "html", "textwrap", "string",
  "random", "statistics", "decimal", "fractions", "bisect", "heapq",
  "operator", "pprint", "copy", "types", "enum", "dataclasses",
  "abc", "inspect", "traceback", "warnings", "contextlib",
  "configparser", "tomllib", "ast", "compileall", "dis",
  "builtins", "__future__",
]);

// ── Known third-party packages that look like stdlib (disambiguation) ─────
// These are NOT in stdlib but might be confused. We keep them separate.
// If the task spec says to ignore only the listed modules, these stay as third-party.
// For v0, we only ignore the exact list from the spec.

const THIRD_PARTY_BUT_CONFUSING = new Set([
  "dateutil",  // python-dateutil
  "pytz",      // pytz
  "requests",  // requests
  "numpy",     // numpy
  "pandas",    // pandas
  "openpyxl",  // openpyxl
  "matplotlib",// matplotlib
]);

// ── Import parsing regex ──────────────────────────────────────────────────

// Match: `import X` or `import X as Y` — full line match, capture top-level package X
const IMPORT_PATTERN = /^import\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+as\s+[a-zA-Z_][a-zA-Z0-9_]*)?/gm;

// Match: `from X import Y` or `from X import Y, Z` — full line match, capture top-level package X
const FROM_PATTERN = /^from\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+import\s+[a-zA-Z_][a-zA-Z0-9_]*(?:\s*,\s*[a-zA-Z_][a-zA-Z0-9_]*)*/gm;

// ── Parser ────────────────────────────────────────────────────────────────

export interface ParsedImport {
  /** The top-level package name (e.g., "pandas", "openpyxl") */
  packageName: string;
  /** The full import statement line */
  statement: string;
}

/**
 * Parse all top-level Python package names from script code.
 * Returns only the first-level package name (e.g., "pandas" not "pandas.DataFrame").
 */
export function parsePythonImports(code: string): ParsedImport[] {
  const results: ParsedImport[] = [];
  const seen = new Set<string>();

  // Match `import X` and `import X as Y`
  let match: RegExpExecArray | null;
  while ((match = IMPORT_PATTERN.exec(code)) !== null) {
    const packageName = match[1];
    if (!seen.has(packageName)) {
      seen.add(packageName);
      results.push({
        packageName,
        statement: match[0].trim(),
      });
    }
  }

  // Match `from X import Y`
  while ((match = FROM_PATTERN.exec(code)) !== null) {
    const packageName = match[1];
    if (!seen.has(packageName)) {
      seen.add(packageName);
      results.push({
        packageName,
        statement: match[0].trim(),
      });
    }
  }

  return results;
}

/**
 * Filter out Python standard library modules from parsed imports.
 * Returns only third-party packages that need to be installed.
 */
export function filterThirdPartyPackages(imports: ParsedImport[]): ParsedImport[] {
  return imports.filter((imp) => !STDLIB_MODULES.has(imp.packageName));
}

/**
 * Convenience: parse code and return only third-party package names (deduplicated).
 */
export function detectThirdPartyPackages(code: string): string[] {
  const imports = parsePythonImports(code);
  const thirdParty = filterThirdPartyPackages(imports);
  return [...new Set(thirdParty.map((imp) => imp.packageName))];
}