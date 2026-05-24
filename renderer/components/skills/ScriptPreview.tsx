/**
 * Script Preview + Manual Execute v0
 *
 * Displays detected script code blocks from Skill results and allows
 * the user to manually confirm execution. Never auto-executes.
 *
 * Phase Python-Dep-Install-v0: When missing Python dependencies are found,
 * shows a user-facing install UI (package list, install button, progress log).
 * Execution remains blocked until dependencies are installed and re-checked.
 *
 * Phase Skill-Script-Output-v0: Detects local file paths in execution
 * output and renders clickable result-file sections.
 *
 * Phase Skill-Execution-Summary-v0: After execution, shows a clear execution
 * summary with status, script type, execution time, output files, and result
 * excerpt.
 */

// ── Types ──────────────────────────────────────────────────────────────────

export type ScriptLanguage = "python" | "powershell" | "bat";

// ── Script Safety Skeleton Classification v0 ──────────────────────────────

export type ScriptRiskType =
  | "readonly"
  | "new_output"
  | "rename_move"
  | "overwrite_modify"
  | "delete"
  | "install_dep"
  | "unknown";

export const RISK_PRIORITY: Record<ScriptRiskType, number> = {
  "delete": 5,
  "overwrite_modify": 4,
  "rename_move": 3,
  "install_dep": 2,
  "new_output": 1,
  "readonly": 0,
  "unknown": -1,
};

/*
export const RISK_LABELS: Record<ScriptRiskType, string> = {
  "readonly": "只读类",
  "new_output": "新建输出类",
  "rename_move": "重命名移动类",
  "overwrite_modify": "覆盖修改类",
  "delete": "删除类",
  "install_dep": "安装依赖类",
  "unknown": "未知",
};

export const RISK_CHECKLISTS: Record<ScriptRiskType, string[]> = {
  "readonly": ["不修改本地文件", "不创建输出文件", "只做读取、统计或分析"],
  "new_output": ["只生成新文件", "不覆盖原文件", "输出路径应清晰可见"],
  "rename_move": ["先预览改名计划", "不覆盖已有文件", "必须处理重名冲突"],
  "overwrite_modify": ["修改前应备份原文件", "优先写入副本", "明确提示会覆盖内容"],
  "delete": ["默认禁止直接删除", "应移入回收站或生成待删除清单", "必须二次确认"],
  "install_dep": ["必须用户确认", "显示安装日志", "不允许任意安装参数"],
  "unknown": [],
};

*/
export const RISK_LABELS: Record<ScriptRiskType, string> = {
  "readonly": "\u53ea\u8bfb\u7c7b",
  "new_output": "\u65b0\u5efa\u8f93\u51fa\u7c7b",
  "rename_move": "\u91cd\u547d\u540d\u79fb\u52a8\u7c7b",
  "overwrite_modify": "\u8986\u76d6\u4fee\u6539\u7c7b",
  "delete": "\u5220\u9664\u7c7b",
  "install_dep": "\u5b89\u88c5\u4f9d\u8d56\u7c7b",
  "unknown": "\u672a\u8bc6\u522b",
};

export const RISK_CHECKLISTS: Record<ScriptRiskType, string[]> = {
  "readonly": [
    "\u4e0d\u4fee\u6539\u672c\u5730\u6587\u4ef6",
    "\u4e0d\u521b\u5efa\u8f93\u51fa\u6587\u4ef6",
    "\u53ea\u505a\u8bfb\u53d6\u3001\u7edf\u8ba1\u6216\u5206\u6790",
  ],
  "new_output": [
    "\u53ea\u751f\u6210\u65b0\u6587\u4ef6",
    "\u4e0d\u8986\u76d6\u539f\u6587\u4ef6",
    "\u8f93\u51fa\u8def\u5f84\u5e94\u6e05\u6670\u53ef\u89c1",
  ],
  "rename_move": [
    "\u5148\u9884\u89c8\u6539\u540d\u8ba1\u5212",
    "\u4e0d\u8986\u76d6\u5df2\u6709\u6587\u4ef6",
    "\u5fc5\u987b\u5904\u7406\u91cd\u540d\u51b2\u7a81",
  ],
  "overwrite_modify": [
    "\u4fee\u6539\u524d\u5e94\u5907\u4efd\u539f\u6587\u4ef6",
    "\u4f18\u5148\u5199\u5165\u526f\u672c",
    "\u660e\u786e\u63d0\u793a\u4f1a\u8986\u76d6\u5185\u5bb9",
  ],
  "delete": [
    "\u9ed8\u8ba4\u7981\u6b62\u76f4\u63a5\u5220\u9664",
    "\u5e94\u79fb\u5165\u56de\u6536\u7ad9\u6216\u751f\u6210\u5f85\u5220\u9664\u6e05\u5355",
    "\u5fc5\u987b\u4e8c\u6b21\u786e\u8ba4",
  ],
  "install_dep": [
    "\u5fc5\u987b\u7528\u6237\u786e\u8ba4",
    "\u663e\u793a\u5b89\u88c5\u65e5\u5fd7",
    "\u4e0d\u5141\u8bb8\u4efb\u610f\u5b89\u88c5\u53c2\u6570",
  ],
  "unknown": [],
};

const RISK_PATTERNS: { type: ScriptRiskType; pattern: RegExp }[] = [
  { type: "delete", pattern: /os\.remove\b|os\.unlink\b|shutil\.rmtree\b/ },
  { type: "overwrite_modify", pattern: /os\.replace\b/ },
  { type: "rename_move", pattern: /os\.rename\b|shutil\.move\b/ },
  { type: "install_dep", pattern: /pip\s+install|subprocess\b[\s\S]*?pip/ },
  { type: "new_output", pattern: /open\([^)]*,\s*['"]w['"]\)|\.save\(|workbook\.save\(/ },
  { type: "readonly", pattern: /os\.listdir\b|glob\.glob\b|open\([^)]*,\s*['"]r['"]\)/ },
];

/*
export type ScriptRiskType =
  | "readonly"         // 只读类
  | "new_output"       // 新建输出类
  | "rename_move"      // 重命名/移动类
  | "overwrite_modify" // 覆盖修改类
  | "delete"           // 删除类
  | "install_dep"      // 安装依赖类
  | "unknown";         // 未识别

export const RISK_PRIORITY: Record<ScriptRiskType, number> = {
  "delete": 5,
  "overwrite_modify": 4,
  "rename_move": 3,
  "install_dep": 2,
  "new_output": 1,
  "readonly": 0,
  "unknown": -1,
};

export const RISK_LABELS: Record<ScriptRiskType, string> = {
  "readonly": "只读类",
  "new_output": "新建输出类",
  "rename_move": "重命名移动类",
  "overwrite_modify": "覆盖修改类",
  "delete": "删除类",
  "install_dep": "安装依赖类",
  "unknown": "未识别",
};

export const RISK_CHECKLISTS: Record<ScriptRiskType, string[]> = {
  "readonly": ["不修改本地文件", "不创建输出文件", "只读取/统计/分析"],
  "new_output": ["只生成新文件", "不覆盖原文件", "输出路径应清晰可见"],
  "rename_move": ["先预览改名计划", "不覆盖已有文件", "必须处理重名冲突"],
  "overwrite_modify": ["修改前应备份原文件", "优先写入副本", "明确提示会覆盖内容"],
  "delete": ["默认禁止直接删除", "应移入回收站或生成待删除清单", "必须二次确认"],
  "install_dep": ["必须用户确认", "显示安装日志", "不允许任意安装参数"],
  "unknown": [],
};

*/
export interface ScriptRiskClassification {
  /** The highest-risk type detected. */
  primaryRisk: ScriptRiskType;
  /** Human-readable label for the primary risk type. */
  primaryLabel: string;
  /** Safety checklist items for the primary risk type. */
  checklist: string[];
  /** Additional risk types detected (lower priority). */
  secondaryRisks: { type: ScriptRiskType; label: string }[];
}

/*
const RISK_PATTERNS: { type: ScriptRiskType; pattern: RegExp }[] = [
  // 删除类 (highest priority)
  { type: "delete", pattern: /os\.remove\b|os\.unlink\b|shutil\.rmtree\b/ },
  // 覆盖修改类
  { type: "overwrite_modify", pattern: /os\.replace\b/ },
  // 重命名/移动类
  { type: "rename_move", pattern: /os\.rename\b|shutil\.move\b/ },
  // 安装依赖类
  { type: "install_dep", pattern: /pip\s+install|subprocess\b[\s\S]*?pip/ },
  // 新建输出类
  { type: "new_output", pattern: /open\([^)]*,\s*['"]w['"]\)|\.save\(|workbook\.save\(/ },
  // 只读类
  { type: "readonly", pattern: /os\.listdir\b|glob\.glob\b|open\([^)]*,\s*['"]r['"]\)/ },
};
*/
/**
 * Detect risk types present in a script's source code via pattern matching.
 * Returns all matched types (unsorted).
 */
export function detectRiskTypes(code: string): ScriptRiskType[] {
  const matched: ScriptRiskType[] = [];
  for (const { type, pattern } of RISK_PATTERNS) {
    if (pattern.test(code)) {
      matched.push(type);
    }
  }
  return matched;
}

/**
 * Classify a script's operation risk type based on its source code.
 *
 * Pattern-matches the code against known risk patterns and returns:
 * - The highest-risk type as primary
 * - Safety checklist for the primary risk
 * - Lower-priority risks as secondary (if any)
 *
 * For unknown scripts (no patterns matched), returns "unknown".
 */
export function classifyScriptRisk(code: string): ScriptRiskClassification {
  const types = detectRiskTypes(code);

  if (types.length === 0) {
    return {
      primaryRisk: "unknown",
      primaryLabel: RISK_LABELS.unknown,
      checklist: [],
      secondaryRisks: [],
    };
  }

  // Sort by priority (highest first)
  const sorted = [...types].sort((a, b) => RISK_PRIORITY[b] - RISK_PRIORITY[a]);

  const primary = sorted[0];
  const secondary = sorted.slice(1).map((t) => ({ type: t, label: RISK_LABELS[t] }));

  return {
    primaryRisk: primary,
    primaryLabel: RISK_LABELS[primary],
    checklist: RISK_CHECKLISTS[primary],
    secondaryRisks: secondary,
  };
}

export interface ScriptCandidate {
  code: string;
  language: ScriptLanguage;
  index: number;
  lineCount: number;
  previewLines: string[];
  /** True if user cancelled this candidate */
  cancelled: boolean;
  /** Execution state */
  executing: boolean;
  /** Execution result */
  result: { success: boolean; output: string; error?: string } | null;
}

export interface DetectedOutputFile {
  /** Absolute local file path detected in output. */
  path: string;
  /** File name extracted from the path (basename). */
  name: string;
}

function getDryRunDetailText(result: ScriptDryRunResult | null): string {
  if (!result) return "";
  if (typeof result.error === "string" && result.error.trim()) {
    return result.error;
  }

  const maybeOutput = (result as ScriptDryRunResult & { output?: unknown }).output;
  return typeof maybeOutput === "string" ? maybeOutput : "";
}

// ── Detection ─────────────────────────────────────────────────────────────

const LANGUAGE_MAP: Record<string, ScriptLanguage> = {
  python: "python",
  py: "python",
  powershell: "powershell",
  ps1: "powershell",
  bat: "bat",
  cmd: "bat",
};

/** File extensions we recognise as script output files for v0. */
const SUPPORTED_OUTPUT_EXTENSIONS = new Set([
  ".txt", ".csv", ".xlsx", ".xls", ".docx", ".pdf",
  ".md", ".json", ".png", ".jpg", ".jpeg", ".zip",
]);

/**
 * Detect local absolute file paths from execution output text.
 *
 * v0 approach (simple line-by-line):
 * - For each output line, find each supported extension occurrence
 * - Walk backward from extension to find nearest drive-letter pattern (e.g., C:\)
 * - Walk forward until line-end, space, quote, or bracket
 * - Strip surrounding quotes and trailing punctuation
 * - Ignore URLs with explicit scheme (http:// https:// ftp:// file://)
 * - No filesystem scanning — text pattern matching only
 * - Returns deduplicated list in first-occurrence order
 */
export function detectOutputFiles(output: string): DetectedOutputFile[] {
  if (!output) return [];

  const seen = new Set<string>();
  const result: DetectedOutputFile[] = [];

  /**
   * Line-by-line scanner for Windows absolute paths.
   *
   * Algorithm:
   * 1. Find each supported extension occurrence in the line.
   * 2. Walk backward from the extension until hitting a strong delimiter
   *    (quote, bracket, pipe, start-of-line) — NOT space, because Windows
   *    paths can contain spaces.
   * 3. In that backward region, locate the nearest drive-letter pattern (X:\).
   * 4. Walk forward from the extension until hitting a delimiter (space,
   *    quote, bracket, end-of-line).
   * 5. Extract the candidate path = slice from drive-start to forward-end.
   * 6. Strip trailing punctuation and validate.
   */

  // Build extension list sorted longest-first to prefer .jpeg over .jpg
  const extList = Array.from(SUPPORTED_OUTPUT_EXTENSIONS).sort((a, b) => b.length - a.length);

  for (const rawLine of output.split("\n")) {
    const line = rawLine;

    for (const ext of extList) {
      let searchFrom = 0;

      while (true) {
        const extIdx = line.indexOf(ext, searchFrom);
        if (extIdx === -1) break;

        // ── walk backward to find drive-letter pattern ──────────────
        // Stop at strong delimiters: quote, bracket, angle bracket, pipe, backtick, newline
        // NOTE: do NOT stop at ':' — it is part of the drive-letter pattern (C:\)
        let blockStart = extIdx;
        while (blockStart > 0) {
          const ch = line[blockStart - 1];
          if (ch === "'" || ch === '"' || ch === "[" || ch === "]" ||
              ch === "(" || ch === ")" || ch === "<" || ch === ">" ||
              ch === "|" || ch === "`" || ch === "\n" || ch === "\r") {
            break;
          }
          blockStart--;
        }

        // Find drive-letter pattern (X:\) in the [blockStart..extIdx] region
        const block = line.slice(blockStart, extIdx);
        const driveMatch = block.match(/([a-zA-Z]:\\)/);
        if (!driveMatch) {
          searchFrom = extIdx + 1;
          continue;
        }
        const driveStart = blockStart + driveMatch.index!;

        // ── walk forward from extension ─────────────────────────────
        // Stop at: space, quote, bracket, angle bracket, pipe, backtick, end-of-line
        // NOTE: do NOT stop at ':' for forward walk either
        let endIdx = extIdx + ext.length;
        while (endIdx < line.length) {
          const ch = line[endIdx];
          if (ch === " " || ch === "\t" || ch === "'" || ch === '"' ||
              ch === "[" || ch === "]" || ch === "(" || ch === ")" ||
              ch === "<" || ch === ">" || ch === "|" || ch === "`" ||
              ch === "\n" || ch === "\r") {
            break;
          }
          endIdx++;
        }

        // Extract candidate from drive start to end
        let candidate = line.slice(driveStart, endIdx).trim();

        // Strip trailing punctuation
        candidate = candidate.replace(/[.,;:)\]}>"'!?]+$/, "");

        // Reject URLs with explicit scheme
        if (/^(https?|ftp|file):\/\//i.test(candidate)) {
          searchFrom = extIdx + 1;
          continue;
        }

        // Must still end with a supported extension after stripping
        const dotIdx = candidate.lastIndexOf(".");
        if (dotIdx === -1) {
          searchFrom = extIdx + 1;
          continue;
        }
        const finalExt = candidate.slice(dotIdx).toLowerCase();
        if (!SUPPORTED_OUTPUT_EXTENSIONS.has(finalExt)) {
          searchFrom = extIdx + 1;
          continue;
        }

        // Deduplicate
        if (!seen.has(candidate)) {
          seen.add(candidate);
          const name = candidate.split("\\").pop() || candidate;
          result.push({ path: candidate, name });
        }

        searchFrom = extIdx + 1;
      }
    }
  }

  return result;
}

/**
 * Detect all supported script code blocks in markdown content.
 * Returns an array of script candidates (empty if none found).
 */
export function detectScriptBlocks(content: string): Omit<ScriptCandidate, "cancelled" | "executing" | "result">[] {
  const blocks: Omit<ScriptCandidate, "cancelled" | "executing" | "result">[] = [];
  const regex = /```(\w+)\s*\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = regex.exec(content)) !== null) {
    const rawLang = match[1].toLowerCase();
    const code = match[2].trim();
    if (!code) continue;

    const normalized = LANGUAGE_MAP[rawLang];
    if (!normalized) continue;

    const lines = code.split("\n");
    const previewLines = lines.slice(0, 10);

    blocks.push({
      code,
      language: normalized,
      index: index++,
      lineCount: lines.length,
      previewLines,
    });
  }

  return blocks;
}

// ── Install state type ────────────────────────────────────────────────────

/**
 * Tracks Python dependency install flow per candidate.
 * null = no install UI shown (deps passed or not Python).
 */
interface InstallState {
  /** Missing packages that triggered the install UI. */
  packages: string[];
  /** Whether install is currently in progress. */
  installing: boolean;
  /** Whether deps are being re-checked after install. */
  rechecking: boolean;
  /** Final pip install output (success or failure). */
  output: string;
  /** Error message if install failed. */
  error: string | null;
  /** Whether the user cancelled / dismissed the install UI. */
  dismissed: boolean;
}

// ── Component ──────────────────────────────────────────────────────────────

import { useRef, useState, useCallback } from "react";
import { Terminal, AlertTriangle, XCircle, CheckCircle, Play, X, FileIcon, FolderOpen, ExternalLink, Loader2, Package, Download, Clock, Code, ListChecks, RefreshCw } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import type { ScriptDryRunResult, ScriptResult } from "../../../shared/types";
import type { ScriptErrorClassification } from "../../../shared/scriptErrorClassifier";

const LANGUAGE_LABELS: Record<ScriptLanguage, string> = {
  python: "Python",
  powershell: "PowerShell",
  bat: "Batch (.bat)",
};

/** Friendly display names for runtime missing error messages */
const RUNTIME_LABELS: Record<ScriptLanguage, string> = {
  python: "Python",
  powershell: "PowerShell",
  bat: "Windows 命令行",
};

const LANGUAGE_COLORS: Record<ScriptLanguage, string> = {
  python: "#3572A5",
  powershell: "#012456",
  bat: "#4EAA25",
};

/** Path error state for UI display */
interface PathErrorState {
  filePath: string;
  error: string;
}

export interface ScriptPreviewProps {
  candidates: Omit<ScriptCandidate, "cancelled" | "executing" | "result">[];
  onExecute: (candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => Promise<ScriptResult>;
  onCancel: (candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => void;
}

/**
 * Format execution timestamp to local date-time string.
 */
function formatTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    const s = String(d.getSeconds()).padStart(2, "0");
    return `${y}-${m}-${day} ${h}:${min}:${s}`;
  } catch {
    return iso;
  }
}

/**
 * Build a short readable excerpt from execution output/error.
 * - max 8 lines
 * - max 1000 characters
 * - if longer or more lines, append "已截断"
 */
function formatResultSummary(output: string, error?: string): string {
  const text = (output || error || "").trim();
  if (!text) return "";

  const lines = text.split("\n");
  let truncated = false;

  // Take first 8 lines
  let result = lines.slice(0, 8).join("\n");
  if (lines.length > 8) {
    truncated = true;
  }

  // Truncate to 1000 chars if needed
  if (result.length > 1000) {
    result = result.slice(0, 1000);
    truncated = true;
  }

  if (truncated) {
    result += "\n\n已截断";
  }

  return result;
}

// ── ErrorDiagnosticBlock ──────────────────────────────────────────────────

interface ErrorDiagnosticBlockProps {
  classification: ScriptErrorClassification;
  candidateIndex: number;
}

/**
 * Renders a compact diagnostic block for classified script errors.
 *
 * Phase ScriptPreview-errorClassification UI integration:
 * Shown inside the result container when result.errorClassification exists.
 * Displays: error type, summary, line number (if present), canRetry flag.
 */
function ErrorDiagnosticBlock({ classification, candidateIndex }: ErrorDiagnosticBlockProps) {
  const typeLabelMap: Record<string, string> = {
    syntax_error: "SyntaxError",
    module_not_found: "ModuleNotFound",
    import_error: "ImportError",
    file_not_found: "FileNotFound",
    permission_error: "PermissionError",
    path_error: "PathError",
    unknown_error: "UnknownError",
  };

  const typeColorMap: Record<string, string> = {
    syntax_error: "#ef4444",
    module_not_found: "#f97316",
    import_error: "#f97316",
    file_not_found: "#eab308",
    permission_error: "#ef4444",
    path_error: "#eab308",
    unknown_error: "#6b7280",
  };

  const label = typeLabelMap[classification.type] ?? classification.type;
  const color = typeColorMap[classification.type] ?? "#6b7280";

  return (
    <div
      className="mt-2 rounded border px-2.5 py-2 text-[11px] leading-relaxed"
      style={{
        borderColor: color + "44",
        backgroundColor: color + "0a",
      }}
      data-testid={`error-diagnostic-${candidateIndex}`}
    >
      {/* Header: error type badge */}
      <div className="flex items-center gap-1.5 mb-1">
        <span
          className="inline-block rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
          style={{ backgroundColor: color }}
        >
          {label}
        </span>
        {classification.canRetry ? (
          <span className="text-[10px] text-amber-600 font-medium" data-testid={`can-retry-true-${candidateIndex}`}>
            可重试
          </span>
        ) : (
          <span className="text-[10px] text-red-600 font-medium" data-testid={`can-retry-false-${candidateIndex}`}>
            不可重试
          </span>
        )}
        {classification.line !== undefined && (
          <span className="text-[10px] ml-auto font-mono" style={{ color: "var(--text-secondary)" }}>
            行 {classification.line}
          </span>
        )}
      </div>

      {/* Summary */}
      <div style={{ color: "var(--text-primary)" }} data-testid={`error-summary-${candidateIndex}`}>
        {classification.summary}
      </div>
    </div>
  );
}

export function ScriptPreview({ candidates, onExecute, onCancel }: ScriptPreviewProps) {
  const [states, setStates] = useState<
    Map<number, {
      cancelled: boolean;
      checking: boolean;
      executing: boolean;
      result: ScriptResult | null;
      /** ISO timestamp when execution completed (result received). */
      executedAt: string | null;
      /** Phase Script-Dry-Run-v1: dry-run validation state */
      dryRunValidating: boolean;
      dryRunResult: ScriptDryRunResult | null;
    }>
  >(() => new Map());

  /** Map of candidate index → dry-run validation state (some candidates may not yet have an entry) */
  const dryRunStatesMap = useRef<Map<number, "idle" | "validating" | "passed" | "failed">>(new Map());

  /** Get dry-run state for a candidate index (default: "idle") */
  function getDryRunState(index: number): "idle" | "validating" | "passed" | "failed" {
    return dryRunStatesMap.current.get(index) ?? "idle";
  }

  /** Set dry-run state for a candidate index */
  function setDryRunState(index: number, value: "idle" | "validating" | "passed" | "failed") {
    dryRunStatesMap.current.set(index, value);
    // Force re-render by updating React state
    setStates((prev) => {
      const next = new Map(prev);
      const existing = next.get(index) ?? {
        cancelled: false, checking: false, executing: false, result: null, executedAt: null,
        dryRunValidating: false, dryRunResult: null,
      };
      if (value === "validating") {
        existing.dryRunValidating = true;
      } else {
        existing.dryRunValidating = false;
      }
      next.set(index, existing);
      return next;
    });
  }


  /** Phase Python-Dep-Install-v0: Per-candidate install state. */
  const [installStates, setInstallStates] = useState<
    Map<number, InstallState>
  >(() => new Map());

  /** Track open-path errors per file path for user feedback */
  const [pathErrors, setPathErrors] = useState<PathErrorState[]>([]);

  /**
   * Refs to prevent race conditions on rapid clicks.
   * executionLockRef tracks whether ANY candidate is currently executing.
   * executingRefs tracks individual candidate execution state for cancel guard.
   */
  const executionLockRef = useRef(false);
  const executingRefs = useRef<Set<number>>(new Set());

  function getState(index: number) {
    return states.get(index) ?? {
      cancelled: false,
      checking: false,
      executing: false,
      result: null,
      executedAt: null,
      dryRunValidating: false,
      dryRunResult: null,
    };
  }

  function updateState(
    index: number,
    partial: Partial<{
      cancelled: boolean;
      checking: boolean;
      executing: boolean;
      result: ScriptResult | null;
      executedAt: string | null;
      dryRunValidating: boolean;
      dryRunResult: ScriptDryRunResult | null;
    }>,
  ) {
    setStates((prev) => {
      const next = new Map(prev);
      const existing = next.get(index) ?? {
        cancelled: false,
        checking: false,
        executing: false,
        result: null,
        executedAt: null,
        dryRunValidating: false,
        dryRunResult: null,
      };
      next.set(index, { ...existing, ...partial });
      return next;
    });
  }

  /** Get install state for a candidate index. */
  function getInstallState(index: number): InstallState | undefined {
    return installStates.get(index);
  }

  /** Update install state for a candidate index. */
  function setInstallState(index: number, partial: Partial<InstallState>) {
    setInstallStates((prev) => {
      const next = new Map(prev);
      const existing = next.get(index);
      if (!existing) {
        // Cannot update non-existent install state
        return prev;
      }
      next.set(index, { ...existing, ...partial });
      return next;
    });
  }

  /** Clear (remove) install state — user dismissed or deps now satisfied. */
  function clearInstallState(index: number) {
    setInstallStates((prev) => {
      const next = new Map(prev);
      next.delete(index);
      return next;
    });
  }

  /** True if ANY candidate is currently executing, checking, installing, or rechecking (used to lock UI) */
  const anyExecuting = (() => {
    for (const [, s] of states) {
      if (s.executing || s.checking) return true;
    }
    for (const [, is] of installStates) {
      if (is.installing || is.rechecking) return true;
    }
    return false;
  })();

  /** Clear transient path errors after a short delay */
  function showPathError(filePath: string, error: string) {
    const entry: PathErrorState = { filePath, error };
    setPathErrors((prev) => [...prev, entry]);
    setTimeout(() => {
      setPathErrors((prev) => prev.filter((e) => e !== entry));
    }, 4000);
  }

  if (candidates.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Terminal size={16} style={{ color: "var(--accent)" }} />
        <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          脚本预览
        </span>
        <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
          {candidates.length === 1 ? "1 个脚本候选" : `${candidates.length} 个脚本候选`}
        </span>
      </div>

      {candidates.map((candidate) => {
        const state = getState(candidate.index);
        const installState = getInstallState(candidate.index);

        if (state.cancelled) {
          return (
            <Card key={candidate.index} className="flex items-center gap-3 px-4 py-3 opacity-60" data-testid={`cancelled-${candidate.index}`}>
              <XCircle size={16} className="text-gray-400" />
              <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                已取消 — {LANGUAGE_LABELS[candidate.language]}
              </span>
            </Card>
          );
        }

        // Detect output files from the result output text (only on success)
        const outputFiles: DetectedOutputFile[] = state.result?.success && state.result?.output
          ? detectOutputFiles(state.result.output)
          : [];

        return (
          <Card key={candidate.index} className="flex flex-col gap-3 px-4 py-3" data-testid={`candidate-card-${candidate.index}`}>
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: LANGUAGE_COLORS[candidate.language] }}
                >
                  {LANGUAGE_LABELS[candidate.language]}
                </span>
                <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  共 {candidate.lineCount} 行
                </span>
              </div>
            </div>

            {/* Code preview (first 10 lines) */}
            <pre
              className="max-h-48 overflow-auto rounded border px-3 py-2 text-[11px] leading-relaxed font-mono"
              style={{ borderColor: "var(--content-border)", backgroundColor: "var(--input-bg)", color: "var(--text-primary)" }}
            >
              {candidate.previewLines.map((line, i) => (
                <div key={i}>
                  <span style={{ color: "var(--text-secondary)" }}>{String(i + 1).padStart(3, " ")}</span>{" "}
                  {line}
                </div>
              ))}
              {candidate.lineCount > 10 && (
                <div style={{ color: "var(--text-secondary)" }}>
                  ... 还有 {candidate.lineCount - 10} 行
                </div>
              )}
            </pre>

            {/* Warning */}
            <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-800 dark:bg-amber-950">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-200">
                此脚本将在你的电脑上执行，请确认内容安全。
              </p>
            </div>

            {/* ── Phase Script-Safety-Skeleton-v0: Safety Classification ─── */}
            <SafetySkeleton code={candidate.code} />

            {/* ── Phase Python-Dep-Install-v0: Install UI ─────────────────── */}
            {installState && !installState.dismissed && (
              <div
                className="rounded border px-3 py-2.5"
                style={{
                  borderColor: installState.error ? "var(--error-border, #fca5a5)" : "var(--content-border)",
                  backgroundColor: installState.error ? "rgba(239, 68, 68, 0.05)" : "var(--input-bg)",
                }}
                data-testid={`install-ui-${candidate.index}`}
              >
                {/* Header */}
                <div className="flex items-center gap-2 mb-2">
                  <Package size={14} style={{ color: "var(--accent)" }} />
                  <span className="text-[12px] font-semibold" style={{ color: "var(--text-primary)" }}>
                    缺少 Python 依赖
                  </span>
                </div>

                {/* Package list */}
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {installState.packages.map((pkg) => (
                    <span
                      key={pkg}
                      className="inline-block rounded px-2 py-0.5 text-[11px] font-mono font-semibold text-white"
                      style={{ backgroundColor: LANGUAGE_COLORS.python }}
                    >
                      {pkg}
                    </span>
                  ))}
                </div>

                {/* Installing state */}
                {installState.installing && (
                  <div className="mb-2 flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" style={{ color: "var(--accent)" }} />
                    <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
                      正在安装依赖…
                    </span>
                  </div>
                )}

                {/* Log/output area */}
                {(installState.installing || installState.output) && (
                  <pre
                    className="mb-2 max-h-32 overflow-auto rounded border px-2.5 py-1.5 text-[10px] font-mono leading-relaxed whitespace-pre-wrap"
                    style={{
                      borderColor: "var(--content-border)",
                      backgroundColor: "var(--code-bg, #1e1e2e)",
                      color: installState.error ? "#ef4444" : "#a0a0a0",
                    }}
                    data-testid={`install-output-${candidate.index}`}
                  >
                    {installState.output || "正在启动安装…"}
                  </pre>
                )}

                {/* Rechecking state */}
                {installState.rechecking && (
                  <div className="mb-2 flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" style={{ color: "var(--accent)" }} />
                    <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
                      正在重新检查依赖…
                    </span>
                  </div>
                )}

                {/* Success state */}
                {!installState.installing && !installState.rechecking && !installState.error && installState.output && (
                  <div className="mb-2 flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-emerald-500" />
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      安装完成
                    </span>
                  </div>
                )}

                {/* Error state */}
                {!installState.installing && !installState.rechecking && installState.error && (
                  <div className="mb-2 flex items-center gap-1.5">
                    <XCircle size={14} className="text-red-500" />
                    <span className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                      安装失败
                    </span>
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex items-center gap-2">
                  {/* Install button — shown when not installing and not rechecking */}
                  {!installState.installing && !installState.rechecking && (
                    <>
                      {!installState.error && !installState.output && (
                        <Button
                          variant="primary"
                          size="sm"
                          className="gap-1.5"
                          data-testid={`install-btn-${candidate.index}`}
                          onClick={async () => {
                            // Mark installing state
                            setInstallState(candidate.index, {
                              installing: true,
                              output: "",
                              error: null,
                            });

                            try {
                              // Call install bridge
                              const result = await window.workspace.skills.installPythonDependencies(installState.packages);

                              if (!result.success) {
                                // Install failed
                                setInstallState(candidate.index, {
                                  installing: false,
                                  output: result.output || "",
                                  error: result.error || "安装失败",
                                });
                                return;
                              }

                              // Install succeeded — show output, then re-check
                              setInstallState(candidate.index, {
                                installing: false,
                                output: result.output || "依赖安装成功",
                                error: null,
                              });

                              // Auto re-check dependencies
                              setInstallState(candidate.index, { rechecking: true });
                              try {
                                const recheck = await window.workspace.skills.checkPythonDeps(candidate.code);
                                if (recheck.allInstalled) {
                                  // Dependencies now satisfied — clear install UI
                                  clearInstallState(candidate.index);
                                } else {
                                  // Some still missing
                                  setInstallState(candidate.index, {
                                    rechecking: false,
                                    packages: recheck.missing,
                                    output: "安装已完成，但部分依赖仍缺失。",
                                    error: `仍缺少: ${recheck.missing.join(", ")}`,
                                  });
                                }
                              } catch {
                                setInstallState(candidate.index, {
                                  rechecking: false,
                                  error: "重新检查依赖时出错",
                                });
                              }
                            } catch (err) {
                              setInstallState(candidate.index, {
                                installing: false,
                                output: "",
                                error: `安装请求失败: ${err instanceof Error ? err.message : String(err)}`,
                              });
                            }
                          }}
                        >
                          <Download size={12} />
                          安装依赖
                        </Button>
                      )}

                      {/* Retry button — shown after failure */}
                      {installState.error && (
                        <Button
                          variant="primary"
                          size="sm"
                          className="gap-1.5"
                          data-testid={`install-retry-btn-${candidate.index}`}
                          onClick={async () => {
                            setInstallState(candidate.index, {
                              installing: true,
                              output: "",
                              error: null,
                            });

                            try {
                              const result = await window.workspace.skills.installPythonDependencies(installState.packages);

                              if (!result.success) {
                                setInstallState(candidate.index, {
                                  installing: false,
                                  output: result.output || "",
                                  error: result.error || "安装失败",
                                });
                                return;
                              }

                              setInstallState(candidate.index, {
                                installing: false,
                                output: result.output || "依赖安装成功",
                                error: null,
                              });

                              setInstallState(candidate.index, { rechecking: true });
                              try {
                                const recheck = await window.workspace.skills.checkPythonDeps(candidate.code);
                                if (recheck.allInstalled) {
                                  clearInstallState(candidate.index);
                                } else {
                                  setInstallState(candidate.index, {
                                    rechecking: false,
                                    packages: recheck.missing,
                                    output: "安装已完成，但部分依赖仍缺失。",
                                    error: `仍缺少: ${recheck.missing.join(", ")}`,
                                  });
                                }
                              } catch {
                                setInstallState(candidate.index, {
                                  rechecking: false,
                                  error: "重新检查依赖时出错",
                                });
                              }
                            } catch (err) {
                              setInstallState(candidate.index, {
                                installing: false,
                                output: "",
                                error: `安装请求失败: ${err instanceof Error ? err.message : String(err)}`,
                              });
                            }
                          }}
                        >
                          <Download size={12} />
                          重试安装
                        </Button>
                      )}

                      {/* Cancel button — dismiss install UI */}
                      <Button
                        variant="secondary"
                        size="sm"
                        className="gap-1.5"
                        data-testid={`install-dismiss-btn-${candidate.index}`}
                        onClick={() => {
                          clearInstallState(candidate.index);
                        }}
                      >
                        <X size={12} />
                        取消
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ── Phase Script-Dry-Run-v0: Dry-Run Validation ──────────────── */}
            <div className="flex items-center justify-between gap-2" data-testid={`dryrun-section-${candidate.index}`}>
              {/* Dry-Run Validate button + status */}
              <div className="flex items-center gap-2 flex-wrap">
                {candidate.language === "python" ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="gap-1.5"
                      disabled={state.dryRunValidating || state.executing}
                      data-testid={`dryrun-btn-${candidate.index}`}
                      onClick={async () => {
                        // Guard: prevent double-clicks
                        if (state.dryRunValidating) return;
                        setDryRunState(candidate.index, "validating");

                        try {
                          const result = await window.workspace.skills.checkScriptDryRun(candidate.code);
                          if (result.success) {
                            setDryRunState(candidate.index, "passed");
                          } else {
                            setDryRunState(candidate.index, "failed");
                          }
                          // Store result for display
                          setStates((prev) => {
                            const next = new Map(prev);
                            const existing = next.get(candidate.index) ?? {
                              cancelled: false, checking: false, executing: false, result: null, executedAt: null,
                              dryRunValidating: false, dryRunResult: null,
                            };
                            existing.dryRunResult = result;
                            next.set(candidate.index, existing);
                            return next;
                          });
                        } catch (err) {
                          setDryRunState(candidate.index, "failed");
                          setStates((prev) => {
                            const next = new Map(prev);
                            const existing = next.get(candidate.index) ?? {
                              cancelled: false, checking: false, executing: false, result: null, executedAt: null,
                              dryRunValidating: false, dryRunResult: null,
                            };
                            existing.dryRunResult = {
                              success: false,
                              missingPaths: [],
                              writeRisks: [],
                              error: `验证请求失败: ${err instanceof Error ? err.message : String(err)}`,
                            };
                            next.set(candidate.index, existing);
                            return next;
                          });
                        }
                      }}
                    >
                      {state.dryRunValidating ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <CheckCircle size={12} />
                      )}
                      {state.dryRunValidating ? "检查中…" : "检查脚本"}
                    </Button>

                    {/* Dry-run status badge */}
                    <div data-testid={`dryrun-status-${candidate.index}`}>
                      {getDryRunState(candidate.index) === "idle" && (
                        <span className="text-[11px] px-2 py-0.5 rounded" style={{ color: "var(--text-secondary)", border: "1px solid var(--content-border)" }}>
                          未检查
                        </span>
                      )}
                      {getDryRunState(candidate.index) === "validating" && (
                        <span className="text-[11px] px-2 py-0.5 rounded" style={{ color: "var(--accent)", border: "1px solid var(--accent)" }}>
                          检查中…
                        </span>
                      )}
                      {getDryRunState(candidate.index) === "passed" && (
                        <span className="text-[11px] px-2 py-0.5 rounded text-emerald-700 bg-emerald-50 border border-emerald-300 dark:text-emerald-300 dark:bg-emerald-950 dark:border-emerald-700">
                          <CheckCircle size={10} className="inline mr-1" />
                          检查通过
                        </span>
                      )}
                      {getDryRunState(candidate.index) === "failed" && (
                        <span className="text-[11px] px-2 py-0.5 rounded text-red-700 bg-red-50 border border-red-300 dark:text-red-300 dark:bg-red-950 dark:border-red-700">
                          <XCircle size={10} className="inline mr-1" />
                          检查失败
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  /* Phase Script-Dry-Run-v0: Non-Python scripts show unsupported message */
                  <span className="text-[11px]" style={{ color: "var(--text-secondary)" }} data-testid={`dryrun-unsupported-${candidate.index}`}>
                    当前仅支持 Python 脚本检查
                  </span>
                )}
              </div>
            </div>

            {/* Phase Script-Dry-Run-v1: Dry-run failure details with missing paths */}
            {getDryRunState(candidate.index) === "failed" && state.dryRunResult && (
              <div
                className="mt-0 rounded border px-3 py-2 text-[11px] font-mono leading-relaxed max-h-64 overflow-auto"
                style={{
                  borderColor: "#fca5a5",
                  backgroundColor: "rgba(239, 68, 68, 0.05)",
                }}
                data-testid={`dryrun-error-${candidate.index}`}
              >
                <div className="flex items-center gap-1.5 text-red-600 mb-1">
                  <XCircle size={12} />
                  <span className="font-semibold">脚本检查失败</span>
                </div>

                {/* Phase Script-Dry-Run-v1: Missing paths section */}
                {state.dryRunResult.missingPaths && state.dryRunResult.missingPaths.length > 0 && (
                  <div className="mb-1.5" data-testid={`dryrun-missing-paths-${candidate.index}`}>
                    <span className="font-semibold text-red-600">路径不存在：</span>
                    {state.dryRunResult.missingPaths.map((p, i) => (
                      <div key={i} className="ml-3 text-red-600">- {p}</div>
                    ))}
                  </div>
                )}

                {/* Write-risk warnings — shown even when validation fails */}
                {state.dryRunResult.writeRisks && state.dryRunResult.writeRisks.length > 0 && (
                  <div className="mb-1.5" data-testid={`dryrun-write-risks-${candidate.index}`}>
                    <span className="font-semibold text-amber-600">检测到文件操作：</span>
                    {state.dryRunResult.writeRisks.map((r, i) => (
                      <div key={i} className="ml-3 text-amber-600">- {r}</div>
                    ))}
                  </div>
                )}

                {(() => {
                  const detailText = getDryRunDetailText(state.dryRunResult);
                  if (!detailText) {
                    return <pre className="whitespace-pre-wrap text-red-600">验证失败</pre>;
                  }
                  return <pre className="whitespace-pre-wrap text-red-600">{truncateOutput(detailText)}</pre>;
                })()}
              </div>
            )}

            {/* Phase Script-Dry-Run-v1: Write-risk warning when validation passes but write operations detected */}
            {getDryRunState(candidate.index) === "passed" && state.dryRunResult && state.dryRunResult.writeRisks && state.dryRunResult.writeRisks.length > 0 && (
              <div
                className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-800 dark:bg-amber-950"
                data-testid={`dryrun-write-warning-${candidate.index}`}
              >
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-200">
                  <p className="font-semibold mb-0.5">此脚本可能会修改本地文件，请确认后再执行。</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {state.dryRunResult.writeRisks.map((risk, i) => (
                      <li key={i}>{risk}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Action buttons */}
            {/* Phase Skill-Stabilize: Each candidate controls its own buttons independently.
                Execute button disabled only when this candidate is already executing/checking.
                Cancel button disabled only when this candidate is executing/checking.
                This ensures "Executing one candidate must not affect others."

                Phase Script-Dry-Run-v0: For Python scripts, 确认执行 is disabled until
                dry-run validation passes (success = true). For non-Python scripts,
                keep existing manual execution behavior unchanged. */}
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="gap-1.5"
                disabled={
                  state.checking ||
                  state.executing ||
                  (installState !== undefined && !installState.dismissed) ||
                  /* Phase Script-Dry-Run-v0: Python execution gate */
                  (candidate.language === "python" && getDryRunState(candidate.index) !== "passed")
                }
                data-testid={`execute-btn-${candidate.index}`}
                onClick={async () => {
                  // Prevents rapid double-clicks via ref (only this candidate)
                  if (executingRefs.current.has(candidate.index)) return;
                  executingRefs.current.add(candidate.index);
                  executionLockRef.current = true;

                  // Phase Skill-Script-Preflight-v0: Check runtime before executing
                  updateState(candidate.index, { checking: true });
                  try {
                    const preflight = await window.workspace.skills.checkRuntime(candidate.language);
                    if (!preflight.available) {
                      // Runtime missing — block execution, show error
                      updateState(candidate.index, {
                        checking: false,
                        executing: false,
                        result: {
                          success: false,
                          output: "",
                          error: `未检测到运行环境，请先安装：${RUNTIME_LABELS[candidate.language]}`,
                        },
                        executedAt: new Date().toISOString(),
                      });
                      executionLockRef.current = false;
                      executingRefs.current.delete(candidate.index);
                      return;
                    }
                  } catch (err) {
                    // Preflight check itself failed unexpectedly
                    updateState(candidate.index, {
                      checking: false,
                      executing: false,
                      result: {
                        success: false,
                        output: "",
                        error: `运行环境检查失败：${err instanceof Error ? err.message : String(err)}`,
                      },
                      executedAt: new Date().toISOString(),
                    });
                    executionLockRef.current = false;
                    executingRefs.current.delete(candidate.index);
                    return;
                  }

                  // Phase Python-Dep-Check-v0: Check Python dependencies before executing
                  if (candidate.language === "python") {
                    try {
                      const depCheck = await window.workspace.skills.checkPythonDeps(candidate.code);
                      if (!depCheck.allInstalled) {
                        // Missing dependencies — block execution, show install UI
                        updateState(candidate.index, {
                          checking: false,
                          executing: false,
                          result: null,
                          executedAt: null,
                        });

                        // Create install state for this candidate
                        setInstallStates((prev) => {
                          const next = new Map(prev);
                          next.set(candidate.index, {
                            packages: depCheck.missing.slice(),
                            installing: false,
                            rechecking: false,
                            output: "",
                            error: null,
                            dismissed: false,
                          });
                          return next;
                        });

                        executionLockRef.current = false;
                        executingRefs.current.delete(candidate.index);
                        return;
                      }
                    } catch (err) {
                      // Dep check itself failed unexpectedly — still allow execution
                      console.warn("Python dependency check failed, proceeding with execution:", err);
                    }
                  }

                  // Runtime available — proceed with execution
                  updateState(candidate.index, { checking: false, executing: true });
                  try {
                    const result = await onExecute(candidate);

                    // Guard: if cancelled during execution, discard result
                    const current = getState(candidate.index);
                    if (current.cancelled) return;

                    updateState(candidate.index, {
                      executing: false,
                      result,
                      executedAt: new Date().toISOString(),
                    });
                  } catch (err) {
                    const current = getState(candidate.index);
                    if (current.cancelled) return;

                    updateState(candidate.index, {
                      executing: false,
                      result: {
                        success: false,
                        output: "",
                        error: err instanceof Error ? err.message : "执行异常",
                      },
                      executedAt: new Date().toISOString(),
                    });
                  } finally {
                    executionLockRef.current = false;
                    executingRefs.current.delete(candidate.index);
                  }
                }}
              >
                {state.checking ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Play size={12} />
                )}
                {state.checking ? "正在检查运行环境…" : state.executing ? "执行中…" : "确认执行"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5"
                disabled={state.checking || state.executing || (installState !== undefined && !installState.dismissed)}
                data-testid={`cancel-btn-${candidate.index}`}
                onClick={() => {
                  // Mark cancelled immediately — the executing guard will
                  // prevent any in-flight result from rendering
                  updateState(candidate.index, { cancelled: true, checking: false, executing: false, result: null, executedAt: null });
                  executingRefs.current.delete(candidate.index);
                  onCancel(candidate);
                }}
              >
                <X size={12} />
                取消
              </Button>
            </div>

            {/* Result display */}
            {state.result && (
              <div
                className="mt-1 max-h-48 overflow-auto rounded border px-3 py-2 text-[11px] font-mono leading-relaxed"
                style={{
                  borderColor: state.result.success ? "var(--content-border)" : "var(--error-border, #fca5a5)",
                  backgroundColor: state.result.success ? "var(--input-bg)" : "rgba(239, 68, 68, 0.05)",
                }}
                data-testid={`result-container-${candidate.index}`}
              >
                {state.result.success ? (
                  <div className="flex items-center gap-1.5 text-emerald-600 mb-1">
                    <CheckCircle size={12} />
                    <span className="font-semibold" data-testid={`result-status-${candidate.index}`}>执行成功</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-red-600 mb-1">
                    <XCircle size={12} />
                    <span className="font-semibold" data-testid={`result-status-${candidate.index}`}>执行失败</span>
                  </div>
                )}
                {state.result.output && (
                  <pre className="whitespace-pre-wrap" style={{ color: "var(--text-primary)" }} data-testid={`result-output-${candidate.index}`}>
                    {truncateOutput(state.result.output)}
                  </pre>
                )}
                {state.result.error && (
                  <pre className="whitespace-pre-wrap text-red-600" data-testid={`result-error-${candidate.index}`}>{truncateOutput(state.result.error)}</pre>
                )}

                {/* ── Phase ErrorClassification UI: Error Diagnostic Block ────────────── */}
                {!state.result.success && state.result.errorClassification && (
                  <ErrorDiagnosticBlock classification={state.result.errorClassification} candidateIndex={candidate.index} />
                )}
              </div>
            )}

            {/* ── Phase Skill-Script-Output-v0: Detected output files ────────── */}
            {outputFiles.length > 0 && (
              <div className="mt-1 rounded border px-3 py-2" style={{ borderColor: "var(--content-border)", backgroundColor: "var(--input-bg)" }} data-testid={`output-files-${candidate.index}`}>
                <div className="flex items-center gap-1.5 mb-2">
                  <FileIcon size={12} style={{ color: "var(--accent)" }} />
                  <span className="text-[11px] font-semibold" style={{ color: "var(--text-primary)" }}>输出文件：</span>
                </div>
                <div className="space-y-1.5">
                  {outputFiles.map((file, fi) => (
                    <div key={fi} className="flex items-center justify-between gap-2 rounded px-2 py-1" style={{ backgroundColor: "var(--hover-bg, rgba(0,0,0,0.03))" }} data-testid={`output-file-row-${candidate.index}-${fi}`}>
                      <span className="text-[11px] font-mono truncate" style={{ color: "var(--text-primary)" }} title={file.path}>
                        {file.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors hover:opacity-80"
                          style={{ color: "var(--accent)", border: "1px solid var(--content-border)" }}
                          data-testid={`open-file-btn-${candidate.index}-${fi}`}
                          onClick={async () => {
                            try {
                              showPathError(file.path, ""); // clear prior error for this file
                              const result = await window.workspace.openPath(file.path);
                              if (result) {
                                showPathError(file.path, result);
                              }
                            } catch (err) {
                              showPathError(file.path, err instanceof Error ? err.message : "打开文件失败");
                            }
                          }}
                        >
                          <ExternalLink size={10} />
                          打开文件
                        </button>
                        <button
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors hover:opacity-80"
                          style={{ color: "var(--accent)", border: "1px solid var(--content-border)" }}
                          data-testid={`open-folder-btn-${candidate.index}-${fi}`}
                          onClick={async () => {
                            try {
                              showPathError(file.path, ""); // clear prior error for this file
                              await window.workspace.showItemInFolder(file.path);
                            } catch (err) {
                              showPathError(file.path, err instanceof Error ? err.message : "打开文件夹失败");
                            }
                          }}
                        >
                          <FolderOpen size={10} />
                          打开所在文件夹
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Transient error display */}
                {pathErrors.filter((e) => outputFiles.some((f) => f.path === e.filePath && e.error)).length > 0 && (
                  <div className="mt-1.5 text-[10px] text-red-500" data-testid="output-file-errors">
                    {pathErrors
                      .filter((e) => outputFiles.some((f) => f.path === e.filePath && e.error))
                      .map((e, i) => (
                        <div key={i}>{e.error}</div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Phase Skill-Execution-Summary-v0: Execution Summary ──────── */}
            {state.result && state.executedAt && (
              <div
                className="mt-1 rounded border px-3 py-2.5"
                style={{ borderColor: "var(--content-border)", backgroundColor: "var(--input-bg)" }}
                data-testid={`execution-summary-${candidate.index}`}
              >
                {/* Title */}
                <div className="flex items-center gap-1.5 mb-2.5">
                  <ListChecks size={14} style={{ color: "var(--accent)" }} />
                  <span className="text-[12px] font-semibold" style={{ color: "var(--text-primary)" }}>
                    本次执行记录
                  </span>
                </div>

                {/* Summary rows */}
                <div className="space-y-1.5 text-[11px]">
                  {/* Status */}
                  <div className="flex items-center gap-2">
                    <span style={{ color: "var(--text-secondary)", minWidth: 60 }}>状态：</span>
                    {state.result.success ? (
                      <span className="flex items-center gap-1 text-emerald-600 font-medium">
                        <CheckCircle size={11} />
                        成功
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-600 font-medium">
                        <XCircle size={11} />
                        失败
                      </span>
                    )}
                  </div>

                  {/* Script type */}
                  <div className="flex items-center gap-2">
                    <span style={{ color: "var(--text-secondary)", minWidth: 60 }}>脚本类型：</span>
                    <span className="flex items-center gap-1" style={{ color: "var(--text-primary)" }}>
                      <Code size={11} />
                      {LANGUAGE_LABELS[candidate.language]}
                    </span>
                  </div>

                  {/* Execution time */}
                  <div className="flex items-center gap-2">
                    <span style={{ color: "var(--text-secondary)", minWidth: 60 }}>执行时间：</span>
                    <span className="flex items-center gap-1" style={{ color: "var(--text-primary)" }}>
                      <Clock size={11} />
                      {formatTimestamp(state.executedAt)}
                    </span>
                  </div>

                  {/* Output files */}
                  {outputFiles.length > 0 && (
                    <div className="flex items-start gap-2">
                      <span style={{ color: "var(--text-secondary)", minWidth: 60, paddingTop: 1 }}>输出文件：</span>
                      <div className="flex flex-wrap gap-1">
                        {outputFiles.map((file, fi) => (
                          <span
                            key={fi}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono"
                            style={{
                              backgroundColor: "var(--hover-bg, rgba(0,0,0,0.04))",
                              border: "1px solid var(--content-border)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <FileIcon size={9} />
                            {file.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Operation result summary */}
                  <div className="flex items-start gap-2">
                    <span style={{ color: "var(--text-secondary)", minWidth: 60, paddingTop: 1 }}>操作结果：</span>
                    <pre
                      className="flex-1 rounded px-2 py-1 text-[10px] font-mono leading-relaxed whitespace-pre-wrap max-h-32 overflow-auto"
                      style={{
                        backgroundColor: "var(--hover-bg, rgba(0,0,0,0.03))",
                        color: "var(--text-primary)",
                        border: "1px solid var(--content-border)",
                      }}
                      data-testid={`execution-summary-result-${candidate.index}`}
                    >
                      {formatResultSummary(state.result.output, state.result.error) || "（无输出）"}
                    </pre>
                  </div>

                  {/* Error summary for failure */}
                  {!state.result.success && state.result.error && (
                    <div className="flex items-start gap-2">
                      <span style={{ color: "var(--text-secondary)", minWidth: 60, paddingTop: 1 }}>错误信息：</span>
                      <span className="text-red-600 font-medium">{state.result.error}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

// ── Script Safety Skeleton UI Component ──────────────────────────────────

interface SafetySkeletonProps {
  code: string;
}

/**
 * Renders the script safety classification result below the warning banner.
 *
 * v0: visibility-only — does not block execution.
 */
function SafetySkeleton({ code }: SafetySkeletonProps) {
  const classification = classifyScriptRisk(code);

  if (classification.primaryRisk === "unknown") {
    return (
      <div
        className="flex items-start gap-2 rounded border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
        data-testid="safety-skeleton"
      >
        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-gray-500" />
        <div className="text-[11px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
            风险类型：未识别
          </p>
          <p>请仔细检查脚本内容后再执行。</p>
        </div>
      </div>
    );
  }

  // Check if there are secondary risks
  const hasSecondary = classification.secondaryRisks.length > 0;

  return (
    <div
      className="flex items-start gap-2 rounded border px-3 py-2"
      style={{
        borderColor: getRiskBorderColor(classification.primaryRisk),
        backgroundColor: getRiskBgColor(classification.primaryRisk),
      }}
      data-testid="safety-skeleton"
    >
      <AlertTriangle size={14} className="mt-0.5 shrink-0" style={{ color: getRiskIconColor(classification.primaryRisk) }} />
      <div className="text-[11px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
        {/* Risk type label */}
        <p className="font-semibold" style={{ color: getRiskTextColor(classification.primaryRisk) }}>
          风险类型：{classification.primaryLabel}
        </p>

        {/* Safety checklist */}
        <ul className="mt-1 list-disc list-inside space-y-0.5">
          {classification.checklist.map((item, i) => (
            <li key={i} style={{ color: "var(--text-primary)" }}>{item}</li>
          ))}
        </ul>

        {/* Secondary risks */}
        {hasSecondary && (
          <p className="mt-1.5" style={{ color: "var(--text-secondary)" }}>
            其他风险：{classification.secondaryRisks.map((r) => r.label).join("、")}
          </p>
        )}
      </div>
    </div>
  );
}

function getRiskBorderColor(type: ScriptRiskType): string {
  switch (type) {
    case "delete":
      return "#fca5a5";
    case "overwrite_modify":
      return "#fdba74";
    case "rename_move":
      return "#fde68a";
    case "install_dep":
      return "#fcd34d";
    case "new_output":
      return "#86efac";
    case "readonly":
      return "#93c5fd";
    default:
      return "var(--content-border)";
  }
}

function getRiskBgColor(type: ScriptRiskType): string {
  switch (type) {
    case "delete":
      return "rgba(239, 68, 68, 0.05)";
    case "overwrite_modify":
      return "rgba(249, 115, 22, 0.05)";
    case "rename_move":
      return "rgba(234, 179, 8, 0.05)";
    case "install_dep":
      return "rgba(251, 191, 36, 0.05)";
    case "new_output":
      return "rgba(34, 197, 94, 0.05)";
    case "readonly":
      return "rgba(59, 130, 246, 0.05)";
    default:
      return "transparent";
  }
}

function getRiskIconColor(type: ScriptRiskType): string {
  switch (type) {
    case "delete":
      return "#ef4444";
    case "overwrite_modify":
      return "#f97316";
    case "rename_move":
      return "#eab308";
    case "install_dep":
      return "#f59e0b";
    case "new_output":
      return "#22c55e";
    case "readonly":
      return "#3b82f6";
    default:
      return "var(--text-secondary)";
  }
}

function getRiskTextColor(type: ScriptRiskType): string {
  switch (type) {
    case "delete":
      return "#ef4444";
    case "overwrite_modify":
      return "#f97316";
    case "rename_move":
      return "#b45309";
    case "install_dep":
      return "#b45309";
    case "new_output":
      return "#16a34a";
    case "readonly":
      return "#2563eb";
    default:
      return "var(--text-primary)";
  }
}

const MAX_OUTPUT_LENGTH = 5000;
const TRUNCATION_NOTE = "\n\n[输出过长，已截断]";

function truncateOutput(output: string): string {
  if (output.length <= MAX_OUTPUT_LENGTH) return output;
  return output.slice(0, MAX_OUTPUT_LENGTH) + TRUNCATION_NOTE;
}
