/**
 * CrashLogViewer — Phase 3-C
 *
 * Displays crash/error logs with level badges, timestamp, message,
 * and expandable stack trace. Supports clear-all and refresh.
 */

import { useEffect, useState, useCallback, type ReactNode } from "react";
import {
  AlertTriangle,
  Bug,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  Info,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import type { CrashLogEntry } from "../../shared/types";
import { Button } from "./ui/button";

// ── Helpers ───────────────────────────────────────────────────────────────────

function levelBadge(level: CrashLogEntry["level"]): ReactNode {
  const config: Record<CrashLogEntry["level"], { icon: ReactNode; cls: string; label: string }> = {
    error: {
      icon: <XCircle size={13} />,
      cls: "bg-red-100 text-red-700 border-red-200",
      label: "错误",
    },
    warn: {
      icon: <AlertTriangle size={13} />,
      cls: "bg-amber-100 text-amber-700 border-amber-200",
      label: "警告",
    },
    info: {
      icon: <Info size={13} />,
      cls: "bg-blue-100 text-blue-700 border-blue-200",
      label: "信息",
    },
  };
  const c = config[level];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 ${c.cls}`}
    >
      {c.icon}
      {c.label}
    </span>
  );
}

function formatTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CrashLogViewer() {
  const [logs, setLogs] = useState<CrashLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [filePath, setFilePath] = useState<string>("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [entries, path] = await Promise.all([
        window.workspace.crashLogs.getLogs(),
        window.workspace.crashLogs.getFilePath(),
      ]);
      setLogs(entries);
      setFilePath(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载日志失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  async function handleClear() {
    try {
      await window.workspace.crashLogs.clearLogs();
      setLogs([]);
      setExpanded(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "清除日志失败");
    }
  }

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function copyLog(entry: CrashLogEntry) {
    const text = [
      `[${entry.level.toUpperCase()}] ${entry.message}`,
      `Time: ${entry.timestamp}`,
      entry.stack ? `Stack:\n${entry.stack}` : "",
      entry.context ? `Context: ${entry.context}` : "",
      entry.appVersion ? `Version: ${entry.appVersion}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    await navigator.clipboard.writeText(text);
  }

  const errorCount = logs.filter((l) => l.level === "error").length;
  const warnCount = logs.filter((l) => l.level === "warn").length;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bug size={18} className="text-zinc-600" />
          <h3 className="text-sm font-semibold text-zinc-900">崩溃日志</h3>
          {!loading && logs.length > 0 && (
            <div className="flex gap-2">
              {errorCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                  <XCircle size={11} />
                  {errorCount} 错误
                </span>
              )}
              {warnCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                  <AlertTriangle size={11} />
                  {warnCount} 警告
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => void loadLogs()} disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            刷新
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleClear()}
            disabled={logs.length === 0}
          >
            <Trash2 size={14} />
            清除
          </Button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
          <XCircle size={13} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* File path hint */}
      {filePath && (
        <div className="flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2 text-[11px] leading-5 text-zinc-500">
          <Info size={12} className="mt-0.5 shrink-0 text-zinc-400" />
          <span className="break-all font-mono">{filePath}</span>
        </div>
      )}

      {/* Log list */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <RefreshCw size={18} className="animate-spin text-zinc-400" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-200 py-8 text-center text-sm text-zinc-400">
          暂无日志记录
        </div>
      ) : (
        <div className="max-h-80 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 bg-white">
          {logs.map((entry) => {
            const isExpanded = expanded.has(entry.id);
            const hasDetail = !!entry.stack || !!entry.context;
            return (
              <div
                key={entry.id}
                className="border-b border-zinc-100 last:border-b-0"
              >
                {/* Summary row */}
                <button
                  type="button"
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-zinc-50 ${
                    entry.level === "error"
                      ? "hover:bg-red-50/50"
                      : entry.level === "warn"
                        ? "hover:bg-amber-50/50"
                        : ""
                  }`}
                  onClick={() => hasDetail && toggleExpand(entry.id)}
                >
                  {/* Expand indicator */}
                  <span className="w-4 shrink-0 text-zinc-300">
                    {hasDetail ? (
                      isExpanded ? (
                        <ChevronDown size={13} />
                      ) : (
                        <ChevronRight size={13} />
                      )
                    ) : null}
                  </span>

                  {/* Level badge */}
                  {levelBadge(entry.level)}

                  {/* Message */}
                  <span className="min-w-0 flex-1 truncate text-zinc-700">
                    {entry.message}
                  </span>

                  {/* Timestamp */}
                  <span className="shrink-0 text-[10px] text-zinc-400">
                    {formatTimestamp(entry.timestamp)}
                  </span>

                  {/* Copy */}
                  <button
                    type="button"
                    className="shrink-0 rounded p-1 text-zinc-300 hover:bg-zinc-100 hover:text-zinc-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      void copyLog(entry);
                    }}
                    title="复制"
                  >
                    <ClipboardCopy size={12} />
                  </button>
                </button>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="border-t border-zinc-100 bg-zinc-50 px-3 pb-3 pt-2">
                    {entry.stack && (
                      <pre className="overflow-x-auto rounded-lg bg-zinc-900 p-2 text-[10px] leading-5 text-green-400">
                        {entry.stack}
                      </pre>
                    )}
                    {entry.context && (
                      <div className="mt-2 rounded-lg bg-zinc-800 p-2 text-[10px] leading-5 text-zinc-300">
                        <span className="font-medium text-zinc-500">Context:</span>{" "}
                        {entry.context}
                      </div>
                    )}
                    {entry.appVersion && (
                      <div className="mt-1 text-[10px] text-zinc-400">
                        Version: {entry.appVersion}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
