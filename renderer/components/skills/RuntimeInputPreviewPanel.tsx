/**
 * RuntimeInputPreviewPanel — Preview-only input skeleton for Runtime Workspace
 *
 * Renders disabled Woden-style controls that show what the future
 * Runtime Workspace input panel would look like.
 *
 * This is a NON-executing component:
 * - NO file reading
 * - NO file writing
 * - NO file picker opening
 * - NO IPC calls
 * - NO dependency installation
 *
 * Ownership: renderer/components/skills/
 * No execution, no IPC to runtime, no script generation.
 */

import { useCallback } from "react";
import {
  FileCode,
  Upload,
  FolderOpen,
  CheckSquare,
  TerminalSquare,
  Cpu,
  ListChecks,
} from "lucide-react";
import type { RuntimeWorkspaceInputPreview, InputField } from "../../../shared/runtimeWorkspaceInputPreview";

// ── Props ─────────────────────────────────────────────────────────────────────

export interface RuntimeInputPreviewPanelProps {
  /** The input panel preview data from buildRuntimeWorkspaceInputPreview. */
  inputPreview: RuntimeWorkspaceInputPreview;
  /** Optional: pattern label for the badge. */
  patternLabel?: string;
}

// ── Icon map ─────────────────────────────────────────────────────────────────

function getFieldIcon(type: string): React.ReactNode {
  switch (type) {
    case "file":
      return <Upload size={13} className="text-zinc-400" />;
    case "folder":
      return <FolderOpen size={13} className="text-zinc-400" />;
    case "select":
      return <ListChecks size={13} className="text-zinc-400" />;
    case "checkbox":
      return <CheckSquare size={13} className="text-zinc-400" />;
    case "textarea":
      return <TerminalSquare size={13} className="text-zinc-400" />;
    case "text":
    default:
      return <FileCode size={13} className="text-zinc-400" />;
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

export function RuntimeInputPreviewPanel({
  inputPreview,
  patternLabel,
}: RuntimeInputPreviewPanelProps) {
  return (
    <div className="space-y-4">
      {/* ═══ Badge: 输入面板预览 / 不执行 ═══ */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <FileCode size={14} className="text-indigo-500" />
          <span className="text-xs font-medium text-indigo-700">输入面板预览 / 不执行</span>
        </div>
        <p className="mt-1 text-[11px] text-indigo-600">
          当前只是未来 Runtime 工作区的输入界面预览，不会读取文件、不会生成文件、不会执行任务。
        </p>
      </div>

      {/* ═══ Title ═══ */}
      <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
          Runtime 输入面板预览
        </p>
        <p className="text-xs text-zinc-500">{inputPreview.title}</p>
        {patternLabel && (
          <span className="mt-1 inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] text-zinc-600">
            {patternLabel}
          </span>
        )}
      </div>

      {/* ═══ Input fields — all disabled ═══ */}
      <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4">
        <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
          输入控制
        </p>
        <div className="space-y-3">
          {inputPreview.fields.map((field, index) => (
            <DisabledField key={index} field={field} />
          ))}
        </div>
      </div>

      {/* ═══ Notice ═══ */}
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5">
        <p className="text-[11px] text-zinc-400">{inputPreview.notice}</p>
      </div>
    </div>
  );
}

// ── DisabledField sub-component ──────────────────────────────────────────────

function DisabledField({ field }: { field: InputField }) {
  const renderControl = useCallback(() => {
    switch (field.type) {
      case "file":
        return (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2 opacity-60">
            <Upload size={14} className="shrink-0 text-zinc-400" />
            <span className="text-xs text-zinc-500">
              {field.placeholder || "选择文件（预览中不可用）"}
            </span>
          </div>
        );
      case "folder":
        return (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2 opacity-60">
            <FolderOpen size={14} className="shrink-0 text-zinc-400" />
            <span className="text-xs text-zinc-500">
              {field.placeholder || "选择文件夹（预览中不可用）"}
            </span>
          </div>
        );
      case "select":
        return (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2 opacity-60">
            <ListChecks size={14} className="shrink-0 text-zinc-400" />
            <span className="text-xs text-zinc-500">
              {field.placeholder || "选择选项（预览中不可用）"}
            </span>
          </div>
        );
      case "checkbox":
        return (
          <div className="flex items-center gap-2 opacity-60">
            <div className="flex h-4 w-4 items-center justify-center rounded border border-zinc-300 bg-zinc-100">
              <CheckSquare size={10} className="text-zinc-300" />
            </div>
            <span className="text-xs text-zinc-500">{field.label}</span>
          </div>
        );
      case "textarea":
        return (
          <div className="rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2 opacity-60">
            <p className="text-xs text-zinc-400">
              {field.placeholder || "输入内容（预览中不可用）"}
            </p>
          </div>
        );
      case "text":
      default:
        return (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2 opacity-60">
            <FileCode size={14} className="shrink-0 text-zinc-400" />
            <span className="text-xs text-zinc-500">
              {field.placeholder || "输入（预览中不可用）"}
            </span>
          </div>
        );
    }
  }, [field]);

  return (
    <div className="flex items-start gap-3">
      <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-100">
        {getFieldIcon(field.type)}
      </div>
      <div className="flex-1">
        <p className="mb-1 text-xs font-medium text-zinc-500">{field.label}</p>
        {renderControl()}
      </div>
    </div>
  );
}