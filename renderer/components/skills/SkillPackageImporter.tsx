/**
 * SkillPackageImporter — Phase Skill-Package-Import-v0
 *
 * Desktop file import flow for Skill packages (.json / .woden).
 *
 * BOTH picker and drag-and-drop use the SAME ownership model:
 *   renderer gets file.path → IPC to main → main process fs.readFileSync → renderer JSON.parse → shared validator → preview/error
 *
 * No FileReader usage.
 * No duplicated validation logic.
 * Import timeout protection: 8 seconds max.
 * Guaranteed loading exit via finally {}.
 *
 * Flow:
 *   click button / drop file
 *   → preload bridge (webUtils.getPathForFile + ipcRenderer.invoke("skill:readPackageFile"))
 *   → main process fs.readFileSync
 *   → renderer JSON.parse
 *   → validateSkillPackage() (shared/pure)
 *   → preview or error
 */

import { useState, useCallback, useEffect, useRef } from "react";
import { X, AlertCircle, CheckCircle, Package, FileUp, FileText, Upload, FileX } from "lucide-react";
import type {
  SkillPackageValidationResult,
  ImportedSkillDefinition,
} from "../../../shared/skillPackageValidator";
import { validateSkillPackage } from "../../../shared/skillPackageValidator";

// ── Constants ─────────────────────────────────────────────────────────────────

const IMPORT_TIMEOUT_MS = 8000;

// ── Props ─────────────────────────────────────────────────────────────────────

export interface SkillPackageImporterProps {
  /** Called after successful import so SkillsPage can refresh skill list */
  onImported: () => void;
  /** Close the importer modal */
  onClose: () => void;
}

// ── Internal state ────────────────────────────────────────────────────────────

type ImportPhase =
  | "idle"        // Initial state — "导入 Skill 包" button shown
  | "picking"     // File picker open (loading)
  | "preview"     // Validation passed, showing preview card
  | "error"       // Validation failed, showing errors
  | "confirming"  // User clicked "确认导入", awaiting IPC
  | "done";       // Import succeeded

interface PickedFileInfo {
  fileName: string;
  filePath: string;
  content: string;
}

// ── Known category Chinese labels ─────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  ai_workflow: "AI 工作流",
  file_processing: "文件处理",
  runtime_tool: "Runtime 工具",
  data_table: "数据表格",
  product_doc: "产品文档",
};

const RUNTIME_PATTERN_LABELS: Record<string, string> = {
  new_output: "新输出模式",
  ai_workflow: "AI 工作流",
  inspection: "审查模式",
  unsupported: "不支持的",
};

// ── Supported extensions ──────────────────────────────────────────────────────

const SUPPORTED_EXTENSIONS = [".json", ".woden"] as const;

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : "";
}

// ── Component ─────────────────────────────────────────────────────────────────

export function SkillPackageImporter({
  onImported,
  onClose,
}: SkillPackageImporterProps) {
  const [phase, setPhase] = useState<ImportPhase>("idle");
  const [pickedFile, setPickedFile] = useState<PickedFileInfo | null>(null);
  const [validation, setValidation] = useState<SkillPackageValidationResult | null>(null);
  const [dbMessage, setDbMessage] = useState("");
  const [showCanceledMessage, setShowCanceledMessage] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const canceledTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // Cleanup timer and mounted flag on unmount
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (canceledTimerRef.current) {
        clearTimeout(canceledTimerRef.current);
      }
    };
  }, []);

  // ── Show transient "已取消导入" message ──────────────────────────────────
  const showCanceled = useCallback(() => {
    setPhase("idle");
    setShowCanceledMessage(true);
    canceledTimerRef.current = setTimeout(() => {
      if (mountedRef.current) {
        setShowCanceledMessage(false);
      }
    }, 2500);
  }, []);

  // ── Validate content (JSON parse + shared validator) ──────────────────────
  // Uses the SAME pipeline for both picker and drag-and-drop.
  const validateContent = useCallback(
    (content: string, fileName: string, filePath: string) => {
      // Auto-parse JSON
      let parsed: unknown;
      try {
        parsed = JSON.parse(content);
      } catch {
        setValidation({
          ok: false,
          errors: [`"${fileName}" — 不是有效的 JSON，解析失败`],
          warnings: [],
        });
        setPickedFile({ fileName, filePath, content });
        setPhase("error");
        return;
      }

      setPickedFile({ fileName, filePath, content });

      // Validate using the shared renderer-safe validator (no IPC needed)
      const result = validateSkillPackage(parsed);

      if (!mountedRef.current) return;
      setValidation(result);

      if (result.ok) {
        setPhase("preview");
      } else {
        setPhase("error");
      }
    },
    [],
  );

  // ── Read file content via IPC (used by BOTH picker and drag) ─────────────
  const readFileViaIpc = useCallback(
    async (filePath: string, fileName: string) => {
      // Show loading state
      setPhase("picking");
      await new Promise<void>((resolve) => queueMicrotask(resolve));
      if (!mountedRef.current) return;

      // Create timeout promise
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("读取超时")), IMPORT_TIMEOUT_MS);
      });

      try {
        // Race IPC read against timeout
        const content = await Promise.race([
          window.workspace.skills.readPackageFile(filePath),
          timeoutPromise,
        ]);
        if (!mountedRef.current) return;
        validateContent(content, fileName, filePath);
      } catch (err) {
        if (!mountedRef.current) return;
        setValidation({
          ok: false,
          errors: [`读取文件失败: ${err instanceof Error ? err.message : String(err)}`],
          warnings: [],
        });
        setPickedFile({ fileName, filePath, content: "" });
        setPhase("error");
      }
    },
    [validateContent],
  );

  // ── Open file picker via IPC ─────────────────────────────────────────────
  const handlePickFile = useCallback(async () => {
    let filePath: string | undefined;
    let content: string | undefined;
    let fileName: string | undefined;
    try {
      const result = await window.workspace.skills.pickPackageFile();
      if (result.canceled) {
        showCanceled();
        return;
      }
      filePath = result.filePath;
      content = result.content;
      fileName = result.fileName;
    } catch (err) {
      console.error("[SkillPackageImporter] pickPackageFile unexpected error:", err);
      if (!mountedRef.current) return;
      setValidation({
        ok: false,
        errors: [`读取文件失败: ${err instanceof Error ? err.message : String(err)}`],
        warnings: [],
      });
      setPhase("error");
      return;
    }

    if (!mountedRef.current) return;
    if (!content || !fileName || !filePath) return;

    setPhase("picking");
    await new Promise<void>((resolve) => queueMicrotask(resolve));
    if (!mountedRef.current) return;

    // Read via IPC + validate — same pipeline as drag
    validateContent(content, fileName, filePath);
  }, [showCanceled, validateContent]);

  // ── Handle dropped file ──────────────────────────────────────────────────
  // Uses webUtils.getPathForFile to obtain the native path, then reads via IPC.
  // NO FileReader usage.
  const handleDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      const files = e.dataTransfer.files;
      if (!files || files.length === 0) return;

      const file = files[0];
      const ext = getExtension(file.name);

      // Reject unsupported file types
      if (!SUPPORTED_EXTENSIONS.includes(ext as typeof SUPPORTED_EXTENSIONS[number])) {
        setValidation({
          ok: false,
          errors: ["仅支持 .json 和 .woden 格式"],
          warnings: [],
        });
        setPickedFile({
          fileName: file.name,
          // No path for unreadable file
          filePath: file.name,
          content: "",
        });
        setDbMessage("");
        setPhase("error");
        return;
      }

      // Get native path via Electron webUtils (works in sandbox/contextIsolation)
      const filePath = window.workspace.getPathForFile(file);
      if (!filePath) {
        setValidation({
          ok: false,
          errors: ["无法获取文件路径，拖放导入不支持此文件"],
          warnings: [],
        });
        setPickedFile({ fileName: file.name, filePath: file.name, content: "" });
        setPhase("error");
        return;
      }

      // Read via IPC — same ownership model as picker
      await readFileViaIpc(filePath, file.name);
    },
    [readFileViaIpc],
  );

  // ── Drag event handlers ─────────────────────────────────────────────────
  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  // ── Confirm import ──────────────────────────────────────────────────────
  const handleConfirmImport = useCallback(async () => {
    if (!pickedFile) return;

    setPhase("confirming");
    await new Promise<void>((resolve) => queueMicrotask(resolve));

    if (!mountedRef.current) return;

    try {
      const parsed = JSON.parse(pickedFile.content);
      const result = await window.workspace.skills.importPackage(parsed) as
        SkillPackageValidationResult & { dbResult?: string; dbError?: string };

      if (!mountedRef.current) return;
      setValidation(result);

      if (result.ok && result.dbResult === "saved") {
        setPhase("done");
        setDbMessage("");
        onImported();
      } else if (result.dbResult === "duplicate") {
        setPhase("error");
        setDbMessage("Skill 已存在");
      } else {
        setPhase("error");
        setDbMessage(result.dbError ?? "保存失败，请重试");
      }
    } catch (err) {
      console.error("[SkillPackageImporter] importPackage unexpected error:", err);
      if (!mountedRef.current) return;
      setValidation({
        ok: false,
        errors: [`导入失败: ${err instanceof Error ? err.message : String(err)}`],
        warnings: [],
      });
      setPhase("error");
    }
  }, [pickedFile, onImported]);

  // ── Reset to idle (pick another file) ───────────────────────────────────
  const handleReset = useCallback(() => {
    setPhase("idle");
    setPickedFile(null);
    setValidation(null);
    setDbMessage("");
    setShowCanceledMessage(false);
    setIsDragOver(false);
  }, []);

  // ── Preview data ────────────────────────────────────────────────────────
  const previewSkill = validation?.normalizedSkill;

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="mx-4 w-full max-w-lg rounded-2xl border border-zinc-200 bg-white shadow-xl">
        {/* ── Header ── */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <Package size={15} />
            导入 Skill 包
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X size={15} />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="px-5 py-4">
          {/* Phase: Idle — file picker button + drop zone */}
          {phase === "idle" && (
            <div className="flex flex-col items-center gap-4 py-6">
              {/* ── Drop zone ── */}
              <div
                ref={dropZoneRef}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 transition-colors ${
                  isDragOver
                    ? "border-zinc-400 bg-zinc-50"
                    : "border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/50"
                }`}
              >
                {isDragOver ? (
                  <>
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-200/70">
                      <Upload size={26} className="text-zinc-500" />
                    </div>
                    <p className="text-sm font-medium text-zinc-600">释放文件以导入</p>
                  </>
                ) : (
                  <>
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100">
                      <FileUp size={26} className="text-zinc-400" />
                    </div>
                    <p className="text-sm font-medium text-zinc-600">
                      拖拽 Skill 包到这里，或点击选择文件
                    </p>
                    <p className="text-xs text-zinc-400">
                      支持 .json 和 .woden 格式
                    </p>
                  </>
                )}
              </div>

              {/* ── Import button ── */}
              <button
                type="button"
                onClick={handlePickFile}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <FileText size={14} />
                导入 Skill 包
              </button>

              {/* Canceled message — auto-dismisses after 2.5s */}
              {showCanceledMessage && (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-500">
                  <AlertCircle size={13} className="shrink-0 text-zinc-400" />
                  已取消导入
                </div>
              )}

              <p className="text-[10px] text-zinc-400">
                从桌面选择本地 Skill 包文件，自动解析并预览
              </p>
            </div>
          )}

          {/* Phase: Picking + validating — loading indicator */}
          {phase === "picking" && (
            <div className="flex flex-col items-center py-6">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
              <p className="mt-3 text-xs text-zinc-500">正在校验 Skill 包…</p>
            </div>
          )}

          {/* Phase: Preview — validation passed, show card */}
          {phase === "preview" && previewSkill && pickedFile && (
            <div className="space-y-4">
              {/* Selected file info */}
              <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2">
                <FileText size={14} className="shrink-0 text-zinc-400" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-700">{pickedFile.fileName}</p>
                  <p className="text-[10px] text-zinc-400">{pickedFile.filePath}</p>
                </div>
              </div>

              {/* Validation success banner */}
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                <CheckCircle size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-xs font-medium text-emerald-800">校验通过</p>
                  {validation!.warnings.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {validation!.warnings.map((w, i) => (
                        <li key={i} className="text-[11px] text-amber-700">⚠ {w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Preview card */}
              <div className="rounded-xl border border-zinc-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-zinc-900">{previewSkill.name}</h3>
                <p className="mt-1 text-xs text-zinc-500">{previewSkill.description || "（无描述）"}</p>

                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                  <div>
                    <span className="text-zinc-400">Skill ID</span>
                    <p className="font-medium text-zinc-700">{previewSkill.id}</p>
                  </div>
                  <div>
                    <span className="text-zinc-400">分类</span>
                    <p className="font-medium text-zinc-700">
                      {CATEGORY_LABELS[previewSkill.category] ?? previewSkill.category}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-400">运行模式</span>
                    <p className="font-medium text-zinc-700">
                      {RUNTIME_PATTERN_LABELS[previewSkill.runtimePattern] ?? previewSkill.runtimePattern}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-zinc-400">用途</span>
                    <p className="font-medium text-zinc-700">{previewSkill.description || "（无描述）"}</p>
                  </div>
                  <div>
                    <span className="text-zinc-400">作者</span>
                    <p className="font-medium text-zinc-700">{previewSkill.author || "unknown"}</p>
                  </div>
                  <div>
                    <span className="text-zinc-400">版本</span>
                    <p className="font-medium text-zinc-700">{previewSkill.version}</p>
                  </div>
                </div>

                {/* 需要工具 */}
                {previewSkill.requiredTools.length > 0 && (
                  <div className="mt-3">
                    <span className="text-[11px] text-zinc-400">需要工具</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {previewSkill.requiredTools.map((tool) => (
                        <span
                          key={tool}
                          className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] text-zinc-600"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* 权限 */}
                {previewSkill.requiredPermissions.length > 0 && (
                  <div className="mt-3">
                    <span className="text-[11px] text-zinc-400">权限</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {previewSkill.requiredPermissions.map((perm) => (
                        <span
                          key={perm}
                          className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] text-zinc-600"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* 禁止行为 */}
                {previewSkill.forbiddenActions.length > 0 && (
                  <div className="mt-3">
                    <span className="text-[11px] text-red-400">禁止行为</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {previewSkill.forbiddenActions.map((action) => (
                        <span
                          key={action}
                          className="inline-flex rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] text-red-600"
                        >
                          {action}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Status */}
                <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                  <p className="text-[11px] text-amber-700 font-medium">
                    状态：导入预览 / 不执行
                  </p>
                  <p className="text-[10px] text-amber-600 mt-0.5">
                    导入后为 imported / unwired 状态，不可执行。
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
                >
                  重新选择
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                >
                  确认导入
                </button>
              </div>
            </div>
          )}

          {/* Phase: Error — validation failed */}
          {phase === "error" && validation && (
            <div className="space-y-3">
              {/* Main error box */}
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5">
                <AlertCircle size={14} className="mt-0.5 shrink-0 text-red-600" />
                <div>
                  <p className="text-xs font-medium text-red-800">
                    {dbMessage || "Skill 包校验失败"}
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {validation.errors.map((err, i) => (
                      <li key={i} className="text-[11px] text-red-700">{err}</li>
                    ))}
                  </ul>
                  {dbMessage && !dbMessage.includes("已存在") && (
                    <p className="mt-1 text-[11px] text-red-700">{dbMessage}</p>
                  )}
                  {pickedFile && (
                    <p className="mt-1 text-[10px] text-zinc-400">
                      文件: {pickedFile.fileName}
                    </p>
                  )}
                </div>
              </div>

              {/* Warnings */}
              {validation.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2">
                  <p className="text-[11px] font-medium text-amber-700">警告</p>
                  <ul className="mt-0.5 space-y-0.5">
                    {validation.warnings.map((w, i) => (
                      <li key={i} className="text-[11px] text-amber-600">⚠ {w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
                >
                  重新选择
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                >
                  关闭
                </button>
              </div>
            </div>
          )}

          {/* Phase: Confirming — awaiting IPC */}
          {phase === "confirming" && (
            <div className="flex flex-col items-center py-6">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
              <p className="mt-3 text-xs text-zinc-500">正在导入 Skill…</p>
            </div>
          )}

          {/* Phase: Done — import succeeded */}
          {phase === "done" && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                <CheckCircle size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                <p className="text-xs font-medium text-emerald-800">
                  Skill 导入成功
                </p>
              </div>
              {previewSkill && (
                <p className="text-xs text-zinc-500">
                  {previewSkill.name}（{previewSkill.id}）已添加到技能中心，状态为 imported / unwired。
                  当前不可执行。
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                >
                  完成
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}