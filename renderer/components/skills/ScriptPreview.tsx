/**
 * Script Preview + Manual Execute v0
 *
 * Displays detected script code blocks from Skill results and allows
 * the user to manually confirm execution. Never auto-executes.
 *
 * Phase Skill-Script-Output-v0: Detects local file paths in execution
 * output and renders clickable result-file sections.
 */

// ── Types ──────────────────────────────────────────────────────────────────

export type ScriptLanguage = "python" | "powershell" | "bat";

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

// ── Component ──────────────────────────────────────────────────────────────

import { useRef, useState } from "react";
import { Terminal, AlertTriangle, XCircle, CheckCircle, Play, X, FileIcon, FolderOpen, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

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
  onExecute: (candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => Promise<{ success: boolean; output: string; error?: string }>;
  onCancel: (candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => void;
}

export function ScriptPreview({ candidates, onExecute, onCancel }: ScriptPreviewProps) {
  const [states, setStates] = useState<
    Map<number, { cancelled: boolean; checking: boolean; executing: boolean; result: { success: boolean; output: string; error?: string } | null }>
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
    return states.get(index) ?? { cancelled: false, checking: false, executing: false, result: null };
  }

  function updateState(
    index: number,
    partial: Partial<{ cancelled: boolean; checking: boolean; executing: boolean; result: { success: boolean; output: string; error?: string } | null }>,
  ) {
    setStates((prev) => {
      const next = new Map(prev);
      const existing = next.get(index) ?? { cancelled: false, checking: false, executing: false, result: null };
      next.set(index, { ...existing, ...partial });
      return next;
    });
  }

  /** True if ANY candidate is currently executing or checking (used to lock UI) */
  const anyExecuting = (() => {
    for (const [, s] of states) {
      if (s.executing || s.checking) return true;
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

            {/* Action buttons */}
            {/* Phase Skill-Stabilize: Each candidate controls its own buttons independently.
                Execute button disabled only when this candidate is already executing/checking.
                Cancel button disabled only when this candidate is executing/checking.
                This ensures "Executing one candidate must not affect others." */}
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="gap-1.5"
                disabled={state.checking || state.executing}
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
                    });
                    executionLockRef.current = false;
                    executingRefs.current.delete(candidate.index);
                    return;
                  }

                  // Runtime available — proceed with execution
                  updateState(candidate.index, { checking: false, executing: true });
                  try {
                    const result = await onExecute(candidate);

                    // Guard: if cancelled during execution, discard result
                    const current = getState(candidate.index);
                    if (current.cancelled) return;

                    updateState(candidate.index, { executing: false, result });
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
                disabled={state.checking || state.executing}
                data-testid={`cancel-btn-${candidate.index}`}
                onClick={() => {
                  // Mark cancelled immediately — the executing guard will
                  // prevent any in-flight result from rendering
                  updateState(candidate.index, { cancelled: true, checking: false, executing: false, result: null });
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
          </Card>
        );
      })}
    </div>
  );
}

const MAX_OUTPUT_LENGTH = 5000;
const TRUNCATION_NOTE = "\n\n[输出过长，已截断]";

function truncateOutput(output: string): string {
  if (output.length <= MAX_OUTPUT_LENGTH) return output;
  return output.slice(0, MAX_OUTPUT_LENGTH) + TRUNCATION_NOTE;
}