/**
 * RuntimePreviewPanel — Phase Skill-Runtime-Preview-Flow-v0
 *
 * Mock Runtime Preview panel displayed after user clicks [预览操作].
 * Renders preview data using RuntimePreviewPayloadRenderer as the shared body.
 *
 * Supports both:
 * - Legacy RuntimePreviewData (backward compat)
 * - RuntimePreviewPayload (new standardized protocol)
 *
 * When a `payload` prop is provided, the panel renders using
 * RuntimePreviewPayloadRenderer as the body.
 *
 * Renderer-only — no IPC, no real Runtime execution.
 * Future Phase 2.1 will supply real Runtime Environment Validation data.
 */

import { Shield, ShieldCheck, FileText, FolderOpen, AlertTriangle } from "lucide-react";
import { WodenCard } from "../ui/woden-card";
import { WodenSection } from "../ui/woden-section";
import type { SkillFormValues } from "./GenericSkillForm";
import type { RuntimePreviewPayload } from "../../../shared/runtimePreviewPayload";
import { RuntimePreviewPayloadRenderer } from "./RuntimePreviewPayloadRenderer";

// ── Types ───────────────────────────────────────────────────────────────────

export interface RuntimePreviewData {
  /** The target folder path selected by user. */
  targetFolder: string;
  /** Number of files detected in target folder (mock). */
  fileCount: number;
  /** Detected file extension / type summary. */
  fileTypes: string;
  /** Output file name/path. */
  outputFile: string;
  /** Execution method (e.g. Python Script). */
  executionMethod: string;
  /** Risk level label. */
  riskLevel: string;
  /** List of actions that will NOT be performed (safety guarantees). */
  notPerformed: string[];
}

export interface RuntimeStatus {
  label: string;
  ok: boolean;
}

export interface RuntimePreviewPanelProps {
  /** The preview data to display (legacy format). */
  preview: RuntimePreviewData;
  /** Runtime status indicators (placeholder). */
  statuses: RuntimeStatus[];
  /** Whether to show the confirmation button. */
  showConfirmation?: boolean;
  /** Whether confirmation is loading/executing. */
  confirming?: boolean;
  /** Called when user clicks [确认执行]. */
  onConfirm?: () => void;
  /** Optional standardized payload. When provided, renders via RuntimePreviewPayloadRenderer. */
  payloadOverride?: RuntimePreviewPayload;
  /** Optional extra content rendered after the payload renderer (e.g. environment validation). */
  children?: React.ReactNode;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Extract a "preview" from form values.
 * This is a pure mock — no real filesystem access.
 */
export function buildMockPreview(values: SkillFormValues): RuntimePreviewData {
  const folder = values.folder ?? values.source_folder ?? values.input_path ?? "/未指定";
  const output = values.output ?? values.output_filename ?? "merged_output.txt";
  const isFolderPicked = folder !== "/未指定" && folder !== "";

  return {
    targetFolder: isFolderPicked ? folder : "C:/example/txt/",
    fileCount: isFolderPicked ? 12 : 8,
    fileTypes: ".txt",
    outputFile: output,
    executionMethod: "Python Script",
    riskLevel: "只读 + 新建输出",
    notPerformed: [
      "删除原文件",
      "覆盖原文件",
      "修改系统配置",
      "网络请求",
    ],
  };
}

/**
 * Default mock runtime validation statuses (placeholders).
 * Future Phase 2.1 will replace these with real validation data.
 */
export function getDefaultStatuses(): RuntimeStatus[] {
  return [
    { label: "Python 环境", ok: true },
    { label: "Sandbox", ok: true },
    { label: "文件权限", ok: true },
  ];
}

// ── Component ───────────────────────────────────────────────────────────────

export function RuntimePreviewPanel({
  preview,
  statuses,
  showConfirmation = true,
  confirming = false,
  onConfirm,
  payloadOverride,
  children,
}: RuntimePreviewPanelProps) {
  // When payloadOverride is provided, render using the standardized
  // RuntimePreviewPayloadRenderer as the body content.
  if (payloadOverride) {
    return (
      <WodenSection title="Runtime 预览" subtitle="执行计划预览" bordered>
        <div className="space-y-4">
          <RuntimePreviewPayloadRenderer payload={payloadOverride} />

          {/* ── Runtime Status Placeholders ───────────────────────────── */}
          <WodenCard compact>
            <p className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
              Runtime 状态
            </p>
            <div className="flex flex-wrap gap-3">
              {statuses.map((s) => (
                <span
                  key={s.label}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]"
                  style={{
                    borderColor: s.ok ? "var(--color-border)" : "var(--color-border)",
                    backgroundColor: s.ok ? "var(--sidebar-active)" : "var(--sidebar-active)",
                  }}
                >
                  {s.ok ? (
                    <ShieldCheck size={12} className="text-green-500" />
                  ) : (
                    <AlertTriangle size={12} className="text-amber-500" />
                  )}
                  {s.label}：{s.ok ? "✓" : "✗"}
                </span>
              ))}
            </div>
          </WodenCard>

          {children}

          {/* ── Confirmation ──────────────────────────────────────────── */}
          {showConfirmation && (
            <div className="flex items-center justify-end gap-3 pt-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                仔细确认上述预览内容后，进行下一步操作
              </span>
              <button
                onClick={onConfirm}
                disabled={confirming}
                className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {confirming ? "执行中…" : "确认执行"}
              </button>
            </div>
          )}
        </div>
      </WodenSection>
    );
  }

  // Legacy rendering path (backward compat)
  return (
    <WodenSection title="Runtime 预览" subtitle="执行计划预览" bordered>
      <div className="space-y-4">
        {/* ── Execution Plan ───────────────────────────────────────── */}
        <WodenCard compact>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-start gap-2.5">
              <FolderOpen size={14} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  遍历文件夹
                </span>
                <p className="text-xs text-[var(--text-primary)] break-all font-mono">
                  {preview.targetFolder}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <FileText size={14} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  检测文件
                </span>
                <p className="text-xs text-[var(--text-primary)]">
                  {preview.fileCount} 个 {preview.fileTypes} 文件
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
                  {preview.outputFile}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Shield size={14} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  执行方式
                </span>
                <p className="text-xs text-[var(--text-primary)]">
                  {preview.executionMethod}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-500" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  风险等级
                </span>
                <p className="text-xs text-amber-600 font-medium">
                  {preview.riskLevel}
                </p>
              </div>
            </div>
          </div>
        </WodenCard>

        {/* ── What will NOT happen ──────────────────────────────────── */}
        <WodenCard compact>
          <p className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
            不会执行
          </p>
          <ul className="space-y-1">
            {preview.notPerformed.map((item) => (
              <li key={item} className="flex items-center gap-2 text-xs text-green-600">
                <span className="text-xs">✗</span>
                {item}
              </li>
            ))}
          </ul>
        </WodenCard>

        {/* ── Runtime Status Placeholders ───────────────────────────── */}
        <WodenCard compact>
          <p className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
            Runtime 状态
          </p>
          <div className="flex flex-wrap gap-3">
            {statuses.map((s) => (
              <span
                key={s.label}
                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]"
                style={{
                  borderColor: s.ok ? "var(--color-border)" : "var(--color-border)",
                  backgroundColor: s.ok ? "var(--sidebar-active)" : "var(--sidebar-active)",
                }}
              >
                {s.ok ? (
                  <ShieldCheck size={12} className="text-green-500" />
                ) : (
                  <AlertTriangle size={12} className="text-amber-500" />
                )}
                {s.label}：{s.ok ? "✓" : "✗"}
              </span>
            ))}
          </div>
        </WodenCard>

        {children}

        {/* ── Confirmation ──────────────────────────────────────────── */}
        {showConfirmation && (
          <div className="flex items-center justify-end gap-3 pt-1">
            <span className="text-[11px] text-[var(--text-secondary)]">
              仔细确认上述操作后，点击确认执行
            </span>
            <button
              onClick={onConfirm}
              disabled={confirming}
              className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {confirming ? "执行中…" : "确认执行"}
            </button>
          </div>
        )}
      </div>
    </WodenSection>
  );
}