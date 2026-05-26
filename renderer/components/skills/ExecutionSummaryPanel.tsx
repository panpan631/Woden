/**
 * ExecutionSummaryPanel — Phase Skill-Runtime-Preview-Flow-v0
 *
 * Mock Execution Summary panel displayed after user clicks [确认执行].
 * Shows a simulated execution result with:
 * - Files read count
 * - Output file path
 * - Save location
 * - Execution duration
 *
 * Renderer-only — no IPC, no real Runtime execution.
 */

import { CheckCircle, FileText, FolderOpen, Clock, ArrowLeft } from "lucide-react";
import { WodenCard } from "../ui/woden-card";
import { WodenSection } from "../ui/woden-section";

// ── Types ───────────────────────────────────────────────────────────────────

export interface ExecutionSummaryData {
  /** Number of files read. */
  filesRead: number;
  /** Output file name. */
  outputFile: string;
  /** Save location path. */
  saveLocation: string;
  /** Execution duration string. */
  duration: string;
}

export interface ExecutionSummaryPanelProps {
  /** Summary data to display. */
  summary: ExecutionSummaryData;
  /** Optional additional metadata lines as key-value pairs. */
  metadata?: Record<string, string>;
  /** Optional callback to navigate back to skill center. */
  onReturnToSkillCenter?: () => void;
}

/**
 * Build a mock execution summary (pure mock — no real execution).
 */
export function buildMockSummary(previewOutputFile: string, previewFolder: string): ExecutionSummaryData {
  return {
    filesRead: 12,
    outputFile: previewOutputFile,
    saveLocation: previewFolder.replace(/\/[^/]*$/, "") + "/output/",
    duration: "0.8s",
  };
}

// ── Component ───────────────────────────────────────────────────────────────

export function ExecutionSummaryPanel({
  summary,
  metadata,
  onReturnToSkillCenter,
}: ExecutionSummaryPanelProps) {
  return (
    <WodenSection title="执行结果" subtitle="操作已完成" bordered>
      <div className="space-y-3">
        {/* Success banner */}
        <div className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          <CheckCircle size={16} />
          <span className="font-medium text-xs">执行完成</span>
        </div>

        {/* Summary details */}
        <WodenCard compact>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-start gap-2.5">
              <FileText size={14} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  已读取
                </span>
                <p className="text-xs text-[var(--text-primary)]">
                  {summary.filesRead} 个文件
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <FileText size={14} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  输出文件
                </span>
                <p className="text-xs text-[var(--text-primary)] font-mono">
                  {summary.outputFile}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <FolderOpen size={14} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  保存位置
                </span>
                <p className="text-xs text-[var(--text-primary)] font-mono break-all">
                  {summary.saveLocation}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock size={14} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  执行耗时
                </span>
                <p className="text-xs text-[var(--text-primary)]">
                  {summary.duration}
                </p>
              </div>
            </div>
          </div>
        </WodenCard>

        {/* Additional metadata */}
        {metadata && Object.keys(metadata).length > 0 && (
          <WodenCard compact>
            <p className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
              详细信息
            </p>
            <div className="space-y-1">
              {Object.entries(metadata).map(([key, value]) => (
                <div key={key} className="flex items-start gap-2 text-xs">
                  <span className="text-[var(--text-secondary)] shrink-0">{key}：</span>
                  <span className="text-[var(--text-primary)]">{value}</span>
                </div>
              ))}
            </div>
          </WodenCard>
        )}

        {/* Return to Skill Center action */}
        {onReturnToSkillCenter && (
          <div className="flex items-center justify-start pt-1">
            <button
              type="button"
              onClick={onReturnToSkillCenter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              <ArrowLeft size={13} />
              返回技能中心
            </button>
          </div>
        )}
      </div>
    </WodenSection>
  );
}