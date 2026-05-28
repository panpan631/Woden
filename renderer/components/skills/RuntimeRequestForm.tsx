/**
 * RuntimeRequestForm — Merged form for Runtime Request preparation
 *
 * Combines input file/folder, output directory, output filename, and
 * additional requirements into a single compact card.
 *
 * This is NOT a preview form — it is a Runtime Request preparation form.
 * No execution, no IPC, renderer-only.
 *
 * Visual: compact, black/white/gray, engineering feel.
 */
import { useCallback, useState } from "react";
import { FolderOpen, File, RefreshCw } from "lucide-react";

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Open native file picker dialog.
 * Returns selected path or null if cancelled.
 */
async function pickFile(): Promise<string | null> {
  try {
    const files = await window.workspace.pickFiles();
    return files.length > 0 ? files[0] : null;
  } catch {
    return null;
  }
}

/**
 * Open native folder picker dialog.
 * Returns selected path or null if cancelled.
 */
async function pickFolder(): Promise<string | null> {
  try {
    return await window.workspace.pickFolder();
  } catch {
    return null;
  }
}

// ── Types ───────────────────────────────────────────────────────────────────

export interface RuntimeRequestFormValues {
  /** Path to input file or folder */
  inputPath: string;
  /** Output directory path */
  outputDir: string;
  /** Output filename (without extension) */
  outputFileName: string;
  /** Additional requirements / instructions */
  additionalRequirements: string;
}

interface RuntimeRequestFormProps {
  onSubmit: (values: RuntimeRequestFormValues) => void;
  executing?: boolean;
  error?: string | null;
}

// ── Component ───────────────────────────────────────────────────────────────

export function RuntimeRequestForm({
  onSubmit,
  executing = false,
  error = null,
}: RuntimeRequestFormProps) {
  const [values, setValues] = useState<RuntimeRequestFormValues>({
    inputPath: "",
    outputDir: "",
    outputFileName: "",
    additionalRequirements: "",
  });

  const handleChange = useCallback(
    (field: keyof RuntimeRequestFormValues, val: string) => {
      setValues((prev) => ({ ...prev, [field]: val }));
    },
    [],
  );

  const canSubmit = values.inputPath.trim().length > 0;

  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      {/* Header */}
      <div className="border-b border-zinc-100 px-3 py-2" data-testid="runtime-request-form-header">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Runtime 请求
        </span>
      </div>

      {/* Form body */}
      <div className="space-y-3 px-3 py-3">
        {/* ── Input file / folder ─────────────────────────────────── */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-zinc-600">
            输入文件 <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={values.inputPath}
              placeholder="未选择文件"
              className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-700 cursor-default"
            />
            <button
              type="button"
              disabled={executing}
              onClick={async () => {
                const path = await pickFile();
                if (path) handleChange("inputPath", path);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 transition-colors disabled:opacity-50"
            >
              <File size={12} />
              选择文件
            </button>
          </div>
        </div>

        {/* ── Output directory ──────────────────────────────────────── */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-zinc-600">
            输出目录
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={values.outputDir}
              placeholder="未选择文件夹"
              className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-700 cursor-default"
            />
            <button
              type="button"
              disabled={executing}
              onClick={async () => {
                const dir = await pickFolder();
                if (dir) handleChange("outputDir", dir);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 transition-colors disabled:opacity-50"
            >
              <FolderOpen size={12} />
              选择文件夹
            </button>
          </div>
        </div>

        {/* ── Output filename ───────────────────────────────────────── */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-zinc-600">
            输出文件名
          </label>
          <input
            type="text"
            value={values.outputFileName}
            onChange={(e) => handleChange("outputFileName", e.target.value)}
            disabled={executing}
            placeholder="自动生成"
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none transition-colors focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400/20 disabled:opacity-50"
          />
        </div>

        {/* ── Additional requirements ──────────────────────────────── */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-zinc-600">
            附加要求
          </label>
          <textarea
            value={values.additionalRequirements}
            onChange={(e) => handleChange("additionalRequirements", e.target.value)}
            disabled={executing}
            placeholder="（可选）描述文件处理补充要求"
            rows={3}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none transition-colors focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400/20 resize-vertical min-h-[60px] disabled:opacity-50"
          />
        </div>

        {/* ── Error ─────────────────────────────────────────────────── */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700 leading-relaxed">
            {error}
          </div>
        )}

        {/* ── Submit section ───────────────────────────────────────── */}
        <div className="flex flex-col gap-1.5 pt-1">
          <button
            type="button"
            disabled={!canSubmit || executing}
            onClick={() => onSubmit(values)}
            className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {executing ? (
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw size={13} className="animate-spin" />
                生成中…
              </span>
            ) : (
              "生成 Runtime 请求"
            )}
          </button>
          {!canSubmit && !executing && (
            <p className="text-[10px] leading-relaxed text-amber-600 text-center">
              请先选择输入文件以启用按钮
            </p>
          )}
          <p className="text-[10px] leading-relaxed text-zinc-400 text-center">
            仅生成受控 Runtime 请求，不绕过 Runtime Gate
          </p>
        </div>
      </div>
    </div>
  );
}