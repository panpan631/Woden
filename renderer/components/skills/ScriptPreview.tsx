/**
 * Script Preview + Manual Execute v0
 *
 * Displays detected script code blocks from Skill results and allows
 * the user to manually confirm execution. Never auto-executes.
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

// ── Detection ─────────────────────────────────────────────────────────────

const LANGUAGE_MAP: Record<string, ScriptLanguage> = {
  python: "python",
  py: "python",
  powershell: "powershell",
  ps1: "powershell",
  bat: "bat",
  cmd: "bat",
};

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
import { Terminal, AlertTriangle, XCircle, CheckCircle, Play, X } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

const LANGUAGE_LABELS: Record<ScriptLanguage, string> = {
  python: "Python",
  powershell: "PowerShell",
  bat: "Batch (.bat)",
};

const LANGUAGE_COLORS: Record<ScriptLanguage, string> = {
  python: "#3572A5",
  powershell: "#012456",
  bat: "#4EAA25",
};

export interface ScriptPreviewProps {
  candidates: Omit<ScriptCandidate, "cancelled" | "executing" | "result">[];
  onExecute: (candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => Promise<{ success: boolean; output: string; error?: string }>;
  onCancel: (candidate: Omit<ScriptCandidate, "cancelled" | "executing" | "result">) => void;
}

export function ScriptPreview({ candidates, onExecute, onCancel }: ScriptPreviewProps) {
  const [states, setStates] = useState<
    Map<number, { cancelled: boolean; executing: boolean; result: { success: boolean; output: string; error?: string } | null }>
  >(() => new Map());

  /**
   * Refs to prevent race conditions on rapid clicks.
   * executionLockRef tracks whether ANY candidate is currently executing.
   * executingRefs tracks individual candidate execution state for cancel guard.
   */
  const executionLockRef = useRef(false);
  const executingRefs = useRef<Set<number>>(new Set());

  function getState(index: number) {
    return states.get(index) ?? { cancelled: false, executing: false, result: null };
  }

  function updateState(
    index: number,
    partial: Partial<{ cancelled: boolean; executing: boolean; result: { success: boolean; output: string; error?: string } | null }>,
  ) {
    setStates((prev) => {
      const next = new Map(prev);
      const existing = next.get(index) ?? { cancelled: false, executing: false, result: null };
      next.set(index, { ...existing, ...partial });
      return next;
    });
  }

  /** True if ANY candidate is currently executing (used to lock UI) */
  const anyExecuting = (() => {
    for (const [, s] of states) {
      if (s.executing) return true;
    }
    return false;
  })();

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
                Execute button disabled only when this candidate is already executing.
                Cancel button disabled only when this candidate is executing.
                This ensures "Executing one candidate must not affect others." */}
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="gap-1.5"
                disabled={state.executing}
                data-testid={`execute-btn-${candidate.index}`}
                onClick={async () => {
                  // Prevents rapid double-clicks via ref (only this candidate)
                  if (executingRefs.current.has(candidate.index)) return;
                  executingRefs.current.add(candidate.index);
                  executionLockRef.current = true;

                  updateState(candidate.index, { executing: true });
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
                <Play size={12} />
                {state.executing ? "执行中…" : "确认执行"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5"
                disabled={state.executing}
                data-testid={`cancel-btn-${candidate.index}`}
                onClick={() => {
                  // Mark cancelled immediately — the executing guard will
                  // prevent any in-flight result from rendering
                  updateState(candidate.index, { cancelled: true, executing: false, result: null });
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