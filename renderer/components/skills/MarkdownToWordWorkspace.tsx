/**
 * MarkdownToWordWorkspace — dedicated workspace for the markdown_to_word Skill.
 *
 * Runtime flow:
 *   input → preview → executing → summary
 *
 * Wires into the existing Skill Workspace layout (two-column, identity strip).
 * Calls window.workspace.skills.executeMarkdownToWord via IPC to main.
 *
 * Renderer-only state management.
 * Execution authority: main only.
 * Renderer has zero execution authority.
 * AI has zero execution authority.
 *
 * Allowed actions: read_only (read .md), new_output (create .docx)
 * Forbidden: overwrite, delete, shell, subprocess
 *
 * UX constraints (v0 productized):
 * - Protocol tags are hidden under a collapsed "安全细节" section — not primary UI
 * - Output location is visible before conversion via outputPreview
 * - Button states are clear: disabled → ready → loading → (summary resets)
 * - Summary view shows input, output, location, format, and "打开输出位置"
 *
 * Bugfixes (2026-05-27):
 * - Non-.md drag/drop now shows inline error "请选择 .md 文件。"
 * - Clear button resets selected file, name, error, and result state
 * - Dropped .md file uses absolute path from Electron (webUtils.getPathForFile)
 * - If Electron File.path is unavailable, shows user-friendly error
 * - Missing file pre-check UX shows inline error with "重新选择" action
 */

import { useCallback, useMemo, useRef, useState } from "react";
import { ArrowLeft, FileText, CheckCircle, AlertTriangle, Loader, Shield, FolderOpen, ChevronDown, ChevronRight, Upload, X } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import type { HubSkillDefinition } from "../../../shared/skills/types";

// ── Types ───────────────────────────────────────────────────────────────────

type WorkspaceStep = "input" | "executing" | "summary";

interface MarkdownToWordWorkspaceProps {
  skill: HubSkillDefinition;
  onBack: () => void;
}

// ── Collapsible safety details — product text, no raw protocol tags ─────────

function SafetyDetails() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-zinc-100 bg-zinc-50">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-zinc-500 hover:text-zinc-700"
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        安全细节
      </button>
      {open && (
        <div className="border-t border-zinc-200 px-3 py-2.5">
          <ul className="space-y-1 text-[11px] text-zinc-500">
            <li>✓ 只会读取 Markdown 文件，并在输出目录中新建 Word 文件；不会覆盖原文件。</li>
            <li>✓ 不会执行脚本、命令或访问 Shell。</li>
            <li>✓ 所有文件操作均在主进程（Main）中执行，渲染进程无文件系统权限。</li>
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Drag/drop helpers ──────────────────────────────────────────────────────

/**
 * Checks if a dropped item is a .md file and returns its absolute path.
 *
 * Returns:
 * - { path: string, error: null } — valid .md file, path is the absolute path
 * - { path: null, error: "请选择 .md 文件。" } — non-.md file dropped
 * - { path: null, error: "无法读取拖入文件路径，请使用选择文件按钮。" } — Electron File.path unavailable
 * - { path: null, error: null } — nothing dropped
 */
function getDroppedFileInfo(dt: DataTransfer): { path: string | null; error: string | null } {
  // Try files first (most reliable)
  if (dt.files.length > 0) {
    const file = dt.files[0];

    // Check extension first
    if (!file.name.toLowerCase().endsWith(".md")) {
      return { path: null, error: "请选择 .md 文件。" };
    }

    // Try Electron File.path (available in Electron renderer via webUtils)
    let filePath: string | undefined;
    try {
      // Use webUtils.getPathForFile if available (Electron >= 28)
      if (typeof window.workspace.getPathForFile === "function") {
        filePath = window.workspace.getPathForFile(file);
      }
    } catch {
      // webUtils failed
    }

    // Fallback to the raw .path property
    if (!filePath) {
      filePath = (file as any).path;
    }

    if (!filePath) {
      return {
        path: null,
        error: "无法读取拖入文件路径，请使用选择文件按钮。",
      };
    }

    return { path: filePath, error: null };
  }

  // Fallback: check text/plain for pasted path
  const text = dt.getData("text/plain");
  if (text) {
    const trimmed = text.trim();
    if (!trimmed.toLowerCase().endsWith(".md")) {
      return { path: null, error: "请选择 .md 文件。" };
    }
    return { path: trimmed, error: null };
  }

  return { path: null, error: null };
}

// ── Input step ──────────────────────────────────────────────────────────────

interface InputFormProps {
  inputFile: string;
  outputName: string;
  outputFolder: string;
  executing: boolean;
  error: string | null;
  onInputFileChange: (v: string) => void;
  onOutputNameChange: (v: string) => void;
  onOutputFolderChange: (v: string) => void;
  onPickFile: () => void;
  onClear: () => void;
  onPickOutputFolder: () => void;
  onSubmit: () => void;
}

function InputForm({
  inputFile,
  outputName,
  outputFolder,
  executing,
  error,
  onInputFileChange,
  onOutputNameChange,
  onOutputFolderChange,
  onPickFile,
  onClear,
  onPickOutputFolder,
  onSubmit,
}: InputFormProps) {
  const [dragOver, setDragOver] = useState(false);
  const [dragError, setDragError] = useState<string | null>(null);
  const dragCounter = useRef(0);
  const canSubmit = inputFile.trim().length > 0 && !executing;

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(false);
      setDragError(null);
      dragCounter.current = 0;

      const info = getDroppedFileInfo(e.dataTransfer);

      if (info.error) {
        setDragError(info.error);
        return;
      }

      if (info.path) {
        onInputFileChange(info.path);
      }
    },
    [onInputFileChange],
  );

  // Compute default output path preview — product text, no raw tags
  const outputPreview = useMemo(() => {
    if (!inputFile.trim()) return null;
    const baseName = outputName.trim() || inputFile.trim().replace(/\.md$/i, ".docx");
    let folder = outputFolder.trim();
    if (!folder) {
      // Extract directory from input path (works for both / and \)
      const lastSlash = Math.max(
        inputFile.lastIndexOf("/"),
        inputFile.lastIndexOf("\\"),
      );
      folder = lastSlash >= 0 ? inputFile.slice(0, lastSlash) : "";
    }
    return { folder, fileName: baseName };
  }, [inputFile, outputFolder, outputName]);

  // Display name to show (last segment of path)
  const displayFileName = useMemo(() => {
    if (!inputFile.trim()) return "";
    const parts = inputFile.replace(/\\/g, "/").split("/");
    return parts[parts.length - 1] || inputFile;
  }, [inputFile]);

  return (
    <div className="space-y-4">
      {/* Markdown file picker — with drag/drop zone */}
      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-semibold text-zinc-600">
          选择 Markdown 文件 <span className="text-red-400">*</span>
        </label>
        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={`relative flex gap-2 rounded-lg border-2 border-dashed transition-colors ${
            dragOver
              ? "border-emerald-400 bg-emerald-50"
              : dragError
                ? "border-red-300 bg-red-50"
                : "border-zinc-200 bg-transparent"
          } min-h-[56px] p-3`}
        >
          <input
            type="text"
            value={inputFile}
            onChange={(e) => {
              setDragError(null);
              onInputFileChange(e.target.value);
            }}
            placeholder="粘贴、选择或拖放 .md 文件"
            aria-label="Markdown 文件路径"
            className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-200"
          />
          {inputFile.trim() ? (
            <button
              type="button"
              onClick={onClear}
              title="清除所选文件"
              className="inline-flex items-center gap-1 shrink-0 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-500 hover:border-red-200"
            >
              <X size={12} />
              清除
            </button>
          ) : (
            <button
              type="button"
              onClick={onPickFile}
              className="shrink-0 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              选择文件
            </button>
          )}
          {/* Drag overlay indicator */}
          {dragOver && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-emerald-50/80">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                <Upload size={14} />
                释放以选择该文件
              </span>
            </div>
          )}
        </div>

        {/* Selected file display (with clear icon on the right) */}
        {inputFile && displayFileName && (
          <div className="flex items-center gap-1.5 rounded bg-zinc-50 px-2 py-0.5 border border-zinc-200">
            <FileText size={12} className="shrink-0 text-zinc-400" />
            <span className="flex-1 truncate text-[11px] text-zinc-600" title={inputFile}>
              {displayFileName}
            </span>
            <button
              type="button"
              onClick={onClear}
              className="shrink-0 rounded p-0.5 text-zinc-400 hover:bg-red-100 hover:text-red-500 transition-colors"
              title="清除"
            >
              <X size={11} />
            </button>
          </div>
        )}

        {/* Drag/drop error — visible, inline, red */}
        {dragError && (
          <div className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5">
            <AlertTriangle size={11} className="mt-0.5 shrink-0 text-red-500" />
            <p className="text-xs text-red-600">{dragError}</p>
          </div>
        )}
      </div>

      {/* 输出设置 group */}
      <div className="space-y-2">
        <span className="text-[11px] font-semibold text-zinc-600">输出设置</span>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-zinc-600">
              输出文件名
              <span className="ml-1 text-[10px] font-normal text-zinc-400">（可选，默认与输入同名）</span>
            </label>
            <input
              type="text"
              value={outputName}
              onChange={(e) => onOutputNameChange(e.target.value)}
              placeholder="output.docx"
              aria-label="输出文件名"
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-200"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-zinc-600">
              输出文件夹
            </label>
            <div className="flex w-full items-center gap-2">
              <input
                type="text"
                value={outputFolder}
                onChange={(e) => onOutputFolderChange(e.target.value)}
                placeholder="默认：Markdown 文件所在目录"
                aria-label="输出文件夹路径"
                className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-200"
              />
              <button
                type="button"
                onClick={onPickOutputFolder}
                className="shrink-0 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
              >
                <FolderOpen size={12} />
                选择文件夹
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Output location preview — visible before conversion */}
      {outputPreview && (
        <div className="rounded-lg border border-zinc-100 bg-zinc-50 px-2.5 py-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">输出位置</p>
          <p className="mt-1 break-all text-xs text-zinc-700" data-testid="output-location-preview">
            {outputPreview.folder}{outputPreview.folder.endsWith("/") || outputPreview.folder.endsWith("\\") ? "" : "/"}{outputPreview.fileName}
          </p>
        </div>
      )}

      {/* Error (from submit or pre-check) */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
          <AlertTriangle size={12} className="mt-0.5 shrink-0 text-red-500" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-red-600">{error}</p>
            {/* Show "重新选择" action for missing file errors */}
            {(error.includes("不存在") || error.includes("不存在")) && (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  void onPickFile();
                }}
                className="mt-1 inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-0.5 text-[10px] font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                重新选择
              </button>
            )}
          </div>
        </div>
      )}

      {/* Safety notice — collapsed, product text, no raw protocol tags */}
      <SafetyDetails />

      {/* Primary action button — execution entry point, visually dominant */}
      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit}
        data-testid="convert-button"
        className="flex w-full items-center justify-center rounded-lg bg-emerald-600 h-12 text-sm font-bold text-white shadow-md transition-all hover:bg-emerald-700 hover:shadow-lg active:bg-emerald-800 active:shadow-sm disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 disabled:shadow-none"
      >
        {executing ? (
          <span className="flex items-center gap-2">
            <Loader size={16} className="animate-spin" />
            正在转换…
          </span>
        ) : !inputFile.trim() ? (
          "请选择 Markdown 文件"
        ) : (
          "开始转换"
        )}
      </button>
    </div>
  );
}

// ── Executing state ─────────────────────────────────────────────────────────

function ExecutingView() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <Loader size={24} className="animate-spin text-zinc-400" />
      <p className="text-sm font-medium text-zinc-600">正在转换…</p>
      <p className="text-xs text-zinc-400">Main 进程正在读取 Markdown 并生成 Word 文件</p>
    </div>
  );
}

// ── Summary view ─────────────────────────────────────────────────────────────

interface SummaryViewProps {
  success: boolean;
  inputFile: string;
  outputFile: string | null;
  isRealDocx: boolean;
  isFallback: boolean;
  fallbackReason?: string;
  blockedReason?: string;
  summary: string;
  warnings: string[];
  onReset: () => void;
  onRevealOutput: (path: string) => void;
  onMissingFileReselect: () => void;
}

function SummaryView({
  success,
  inputFile,
  outputFile,
  isRealDocx,
  isFallback,
  fallbackReason,
  blockedReason,
  summary: _summary,
  warnings,
  onReset,
  onRevealOutput,
  onMissingFileReselect,
}: SummaryViewProps) {
  const outputDir = outputFile
    ? outputFile.split("/").slice(0, -1).join("/") || outputFile.split("\\").slice(0, -1).join("\\")
    : null;

  return (
    <div className="space-y-4">
      {/* Status banner */}
      <div
        className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 ${
          success
            ? "border-emerald-200 bg-emerald-50"
            : "border-red-200 bg-red-50"
        }`}
      >
        {success ? (
          <CheckCircle size={14} className="shrink-0 text-emerald-600" />
        ) : (
          <AlertTriangle size={14} className="shrink-0 text-red-500" />
        )}
        <span className={`text-xs font-semibold ${success ? "text-emerald-700" : "text-red-600"}`}>
          {success ? "转换成功" : "转换失败"}
        </span>
      </div>

      {/* Input / Output file info */}
      <div className="rounded-lg border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            执行摘要
          </span>
        </div>
        <div className="space-y-2 px-3 py-3">
          {/* Input file */}
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-medium text-zinc-400">输入文件</span>
            <span className="break-all text-xs text-zinc-700" data-testid="summary-input-file">{inputFile}</span>
          </div>

          {/* Output file */}
          {outputFile && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] font-medium text-zinc-400">输出文件</span>
              <div className="flex items-center gap-2">
                <span className="break-all text-xs text-zinc-700" data-testid="summary-output-file">{outputFile}</span>
              </div>
            </div>
          )}

          {/* Output folder */}
          {outputDir && outputFile && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] font-medium text-zinc-400">输出位置</span>
              <div className="flex items-center gap-2">
                <span className="break-all text-xs text-zinc-700" data-testid="summary-output-folder">{outputDir}</span>
                <button
                  type="button"
                  onClick={() => onRevealOutput(outputFile!)}
                  className="inline-flex items-center gap-1 shrink-0 rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100"
                  data-testid="reveal-output-button"
                >
                  <FolderOpen size={10} />
                  打开输出位置
                </button>
              </div>
            </div>
          )}

          {!outputFile && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] font-medium text-zinc-400">输出位置</span>
              <span className="text-xs text-zinc-400">— 未创建</span>
            </div>
          )}

          {/* Format info */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium text-zinc-400">输出格式</span>
            {isRealDocx ? (
              <span className="inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 border border-emerald-200" data-testid="format-badge-docx">
                .docx (Word 格式)
              </span>
            ) : isFallback ? (
              <span className="inline-flex items-center rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 border border-sky-200" data-testid="format-badge-txt">
                .txt (纯文本备用)
              </span>
            ) : (
              <span className="inline-flex items-center rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700 border border-red-200" data-testid="format-badge-none">
                — 未输出
              </span>
            )}
          </div>

          {/* Blocked reason */}
          {blockedReason && (
            <div className="flex items-start gap-1.5">
              <span className="text-[10px] font-medium text-red-400">阻止原因</span>
              <span className="text-xs text-red-600">{blockedReason}</span>
            </div>
          )}

          {/* Fallback reason */}
          {isFallback && fallbackReason && (
            <div className="flex items-start gap-1.5">
              <span className="shrink-0 text-[10px] font-medium text-amber-500">备用原因</span>
              <span className="text-xs text-amber-700">{fallbackReason}</span>
            </div>
          )}
        </div>
      </div>

      {/* Runtime authority notice — collapsed, product text, no raw tags */}
      <SafetyDetails />

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="space-y-1.5">
          {warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2"
            >
              <AlertTriangle size={11} className="mt-0.5 shrink-0 text-amber-500" />
              <p className="text-[11px] text-amber-700">{w}</p>
            </div>
          ))}
        </div>
      )}

      {/* Missing file: show "重新选择" to go back and re-pick */}
      {!success && blockedReason && blockedReason.includes("不存在") && (
        <button
          type="button"
          onClick={() => {
            onMissingFileReselect();
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-100"
        >
          重新选择
        </button>
      )}

      {/* Reset */}
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
      >
        重新转换
      </button>
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────────────────────

/**
 * MarkdownToWordWorkspace — renders the full Markdown → Word conversion workspace.
 *
 * Routing: SkillTabContentViewer routes skill.id === "markdown_to_word" here.
 * Uses the existing two-column layout pattern.
 *
 * Architecture enforcement:
 * - main = sole execution authority (executor runs in main)
 * - renderer = zero execution authority (only IPC calls via preload)
 * - AI = zero execution authority
 */
export function MarkdownToWordWorkspace({ skill, onBack }: MarkdownToWordWorkspaceProps) {
  const [step, setStep] = useState<WorkspaceStep>("input");
  const [inputFile, setInputFile] = useState("");
  const [outputName, setOutputName] = useState("");
  const [outputFolder, setOutputFolder] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<
    ReturnType<typeof window.workspace.skills.executeMarkdownToWord>
  > | null>(null);

  // ── File picker — Markdown-first dialog (main-owned) ─────────
  const handlePickFile = useCallback(async () => {
    try {
      const file = await window.workspace.pickMarkdownFile();
      if (file) {
        setInputFile(file);
        setError(null);
      }
    } catch {
      // User cancelled — no-op
    }
  }, []);

  // ── Folder picker — reuses existing pickFolder IPC (main-owned dialog) ──
  const handlePickOutputFolder = useCallback(async () => {
    try {
      const folder = await window.workspace.pickFolder();
      if (folder) {
        setOutputFolder(folder);
      }
    } catch {
      // User cancelled — no-op
    }
  }, []);

  // ── Clear — resets all input state ─────────────────────────────────────
  const handleClear = useCallback(() => {
    setInputFile("");
    setError(null);
    setResult(null);
    if (step === "summary") {
      setStep("input");
    }
  }, [step]);

  // ── Submit — sends IPC request to main; no filesystem access from renderer ─
  const handleSubmit = useCallback(async () => {
    setError(null);
    setStep("executing");

    try {
      const res = await window.workspace.skills.executeMarkdownToWord({
        inputFilePath: inputFile.trim(),
        outputFileName: outputName.trim() || undefined,
        outputFolder: outputFolder.trim() || undefined,
      });
      setResult(res);
      setStep("summary");
    } catch (err) {
      setError(err instanceof Error ? err.message : "转换请求失败");
      setStep("input");
    }
  }, [inputFile, outputName, outputFolder]);

  // ── Reset ──────────────────────────────────────────────────────────────
  const handleReset = useCallback(() => {
    setStep("input");
    setResult(null);
    setError(null);
  }, []);

  // ── Missing file reselect — reset then open file picker ──────────────
  const handleMissingFileReselect = useCallback(async () => {
    handleReset();
    // After reset, open the file picker dialog
    try {
      const file = await window.workspace.pickMarkdownFile();
      if (file) {
        setInputFile(file);
        setError(null);
      }
    } catch {
      // User cancelled — no-op
    }
  }, [handleReset]);

  // ── Reveal output in folder — uses main-owned showItemInFolder IPC ──────
  const handleRevealOutput = useCallback((filePath: string) => {
    void window.workspace.showItemInFolder(filePath);
  }, []);

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* Identity strip — clean, no protocol tags */}
      <div className="shrink-0 border-b border-zinc-100 px-4 py-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回技能中心"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            <ArrowLeft size={14} />
            返回
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
              <FileText size={14} className="text-zinc-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900">{skill.name}</p>
              <p className="text-[11px] text-zinc-400">{skill.description}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Two-column workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Input configuration — main operation area */}
        <div className="w-[58%] shrink-0 overflow-y-auto border-r border-zinc-100 p-5">
          <span className="mb-3 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            输入配置
          </span>

          {step === "input" || step === "executing" ? (
            <Card>
              <CardContent className="space-y-5 p-5">
                <InputForm
                  inputFile={inputFile}
                  outputName={outputName}
                  outputFolder={outputFolder}
                  executing={step === "executing"}
                  error={error}
                  onInputFileChange={(v) => {
                    setError(null);
                    setInputFile(v);
                  }}
                  onOutputNameChange={setOutputName}
                  onOutputFolderChange={setOutputFolder}
                  onPickFile={handlePickFile}
                  onClear={handleClear}
                  onPickOutputFolder={handlePickOutputFolder}
                  onSubmit={() => void handleSubmit()}
                />
                {step === "input" && (
                  <div className="rounded-lg border border-zinc-100 bg-zinc-50 px-2.5 py-2">
                    <p className="mb-1 text-[11px] font-semibold text-zinc-500">当前操作</p>
                    <ul className="space-y-0.5">
                      <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <ChevronRight size={10} className="shrink-0 text-zinc-400" />
                        读取 Markdown 文件
                      </li>
                      <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <ChevronRight size={10} className="shrink-0 text-zinc-400" />
                        生成新的 Word 文件
                      </li>
                      <li className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <ChevronRight size={10} className="shrink-0 text-zinc-400" />
                        不覆盖原文件
                      </li>
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            // Summary step — show read-only input recap
            <div className="space-y-3">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
                <p className="text-[11px] font-semibold text-zinc-500">输入文件 (已读取)</p>
                <p className="mt-0.5 break-all text-xs text-zinc-700">{inputFile}</p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-medium text-zinc-500 underline underline-offset-2 hover:text-zinc-700"
              >
                重新配置
              </button>
            </div>
          )}
        </div>

        {/* Right: Runtime flow / result */}
        <div className="w-[42%] shrink-0 space-y-2 overflow-y-auto p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            {step === "input" ? "准备转换" : step === "executing" ? "执行中" : "执行结果"}
          </span>

          {step === "input" && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="flex h-6 w-6 items-center justify-center rounded-lg border border-zinc-300 bg-white">
                  <FileText size={12} className="text-zinc-500" />
                </div>
                <p className="text-xs font-semibold text-zinc-600">准备转换</p>
              </div>
              <div className="space-y-2.5 text-xs text-zinc-500">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[9px] font-bold text-zinc-500">1</span>
                  <span>选择 Markdown 文件</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[9px] font-bold text-zinc-500">2</span>
                  <span>选择输出位置</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[9px] font-bold text-zinc-500">3</span>
                  <span>点击开始转换</span>
                </div>
              </div>
              <p className="mt-3 border-t border-zinc-200 pt-2.5 text-[10px] text-zinc-400 leading-relaxed">
                main 进程读取文件并生成 Word 文档
              </p>
            </div>
          )}

          {step === "executing" && <ExecutingView />}

          {step === "summary" && result && (
            <SummaryView
              success={result.success}
              inputFile={result.inputFile}
              outputFile={result.outputFile}
              isRealDocx={result.isRealDocx}
              isFallback={result.isFallback}
              fallbackReason={result.fallbackReason}
              blockedReason={result.blockedReason}
              summary={result.summary}
              warnings={result.warnings}
            onReset={handleReset}
            onRevealOutput={handleRevealOutput}
            onMissingFileReselect={handleMissingFileReselect}
            />
          )}
        </div>
      </div>
    </div>
  );
}
