/**
 * Phase Skill-Hub-v1: Generic Skill Form Renderer
 *
 * Dynamically renders form fields from a HubSkillDefinition's inputSchema.
 * Handles form validation, loading/error states, and submit callback.
 *
 * Phase Skill-File-Input-v0: Added support for 'file' and 'folder' field types.
 */
import { useCallback, useState } from "react";
import { Play, RefreshCw, AlertTriangle, FolderOpen, File, X } from "lucide-react";
import type { HubSkillDefinition, SkillInputField } from "../../../shared/skills/types";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

export interface SkillFormValues {
  [fieldId: string]: string;
}

export interface GenericSkillFormProps {
  skill: HubSkillDefinition;
  initialValues?: SkillFormValues;
  executing?: boolean;
  error?: string | null;
  onSubmit: (values: SkillFormValues) => void;
  /** Custom submit button text (default: "预览操作") */
  submitLabel?: string;
  /** Custom loading button text (default: "分析中…") */
  submitLoadingLabel?: string;
  /** Optional hint text shown below the submit button */
  footerHint?: string;
  /** When true, hide the submit button section entirely */
  hideSubmit?: boolean;
}

/**
 * Pick a file using the native file dialog.
 * Returns the selected absolute path or null if cancelled.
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
 * Pick a folder using the native folder dialog.
 * Returns the selected absolute path or null if cancelled.
 */
async function pickFolder(): Promise<string | null> {
  try {
    return await window.workspace.pickFolder();
  } catch {
    return null;
  }
}

/**
 * Extract filename portion from an absolute path.
 */
function basename(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/");
  return parts[parts.length - 1] || path;
}

function renderField(
  field: SkillInputField,
  value: string,
  onChange: (id: string, val: string) => void,
  disabled: boolean,
) {
  const baseClass =
    "w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors focus:ring-2 focus:ring-offset-1";
  const borderClass = "border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] focus:border-[var(--accent)] focus:ring-[var(--accent)]/20";
  const disabledClass = disabled ? "opacity-50 cursor-not-allowed" : "";

  // ── File picker ───────────────────────────────────────────────────────────
  if (field.type === "file") {
    return (
      <div className="flex items-center gap-2">
        <input
          id={field.id}
          type="text"
          value={value}
          readOnly
          disabled={disabled}
          placeholder={field.placeholder ?? "未选择文件"}
          className={`${baseClass} ${borderClass} ${disabledClass} flex-1 cursor-default`}
        />
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={async () => {
            const path = await pickFile();
            if (path) {
              onChange(field.id, path);
            }
          }}
          className="shrink-0 gap-1.5"
          title="选择文件"
        >
          <File size={13} />
          选择文件
        </Button>
        {value && (
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(field.id, "")}
            className="shrink-0"
            title="清除"
          >
            <X size={13} />
          </Button>
        )}
      </div>
    );
  }

  // ── Folder picker ─────────────────────────────────────────────────────────
  if (field.type === "folder") {
    return (
      <div className="flex items-center gap-2">
        <input
          id={field.id}
          type="text"
          value={value}
          readOnly
          disabled={disabled}
          placeholder={field.placeholder ?? "未选择文件夹"}
          className={`${baseClass} ${borderClass} ${disabledClass} flex-1 cursor-default`}
        />
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={async () => {
            const path = await pickFolder();
            if (path) {
              onChange(field.id, path);
            }
          }}
          className="shrink-0 gap-1.5"
          title="选择文件夹"
        >
          <FolderOpen size={13} />
          选择文件夹
        </Button>
        {value && (
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(field.id, "")}
            className="shrink-0"
            title="清除"
          >
            <X size={13} />
          </Button>
        )}
      </div>
    );
  }

  // ── Select ──────────────────────────────────────────────────────────────
  if (field.type === "select" && field.options && field.options.length > 0) {
    return (
      <select
        id={field.id}
        value={value}
        onChange={(e) => onChange(field.id, e.target.value)}
        disabled={disabled}
        className={`${baseClass} ${borderClass} ${disabledClass} appearance-none`}
      >
        <option value="">-- 请选择 --</option>
        {field.options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  // ── Textarea ────────────────────────────────────────────────────────────
  if (field.type === "textarea") {
    return (
      <textarea
        id={field.id}
        value={value}
        onChange={(e) => onChange(field.id, e.target.value)}
        disabled={disabled}
        placeholder={field.placeholder ?? ""}
        rows={5}
        className={`${baseClass} ${borderClass} ${disabledClass} resize-vertical min-h-[80px]`}
      />
    );
  }

  // ── Default: text input ─────────────────────────────────────────────────
  return (
    <input
      id={field.id}
      type="text"
      value={value}
      onChange={(e) => onChange(field.id, e.target.value)}
      disabled={disabled}
      placeholder={field.placeholder ?? ""}
      className={`${baseClass} ${borderClass} ${disabledClass}`}
    />
  );
}

export function GenericSkillForm({
  skill,
  initialValues = {},
  executing = false,
  error = null,
  onSubmit,
  submitLabel = "预览操作",
  submitLoadingLabel = "分析中…",
  footerHint,
  hideSubmit = false,
}: GenericSkillFormProps) {
  const [values, setValues] = useState<SkillFormValues>(() => {
    const init: SkillFormValues = {};
    for (const field of skill.inputSchema?.fields ?? []) {
      init[field.id] = initialValues[field.id] ?? "";
    }
    return init;
  });

  const fields = skill.inputSchema?.fields ?? [];

  const handleFieldChange = useCallback((id: string, val: string) => {
    setValues((prev) => ({ ...prev, [id]: val }));
  }, []);

  const canSubmit = fields.every((f) => !f.required || values[f.id]?.trim());

  return (
    <Card className="flex flex-col gap-4">
      {skill.description && (
        <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {skill.description}
        </p>
      )}

      {fields.map((field) => (
        <div key={field.id} className="flex flex-col gap-1.5">
          <label
            htmlFor={field.id}
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            {field.label}
            {field.required && (
              <span className="ml-0.5 text-red-500">*</span>
            )}
          </label>
          {renderField(field, values[field.id] ?? "", handleFieldChange, executing)}
          {/* Show selected path as secondary text for file/folder fields */}
          {(field.type === "file" || field.type === "folder") && values[field.id] && (
            <p
              className="text-[10px] truncate"
              style={{ color: "var(--text-secondary)" }}
              title={values[field.id]}
            >
              {field.type === "file" ? basename(values[field.id]) : values[field.id]}
            </p>
          )}
        </div>
      ))}

      {error && (
        <div
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      {!hideSubmit && (
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {fields.filter((f) => f.required && values[f.id]?.trim()).length} / {fields.filter((f) => f.required).length} 必填项
            </span>
            <Button
              variant="primary"
              size="sm"
              disabled={!canSubmit || executing}
              onClick={() => onSubmit(values)}
              className="gap-1.5"
            >
              {executing ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  {submitLoadingLabel}
                </>
              ) : (
                <>
                  <Play size={13} />
                  {submitLabel}
                </>
              )}
            </Button>
          </div>
          {footerHint && (
            <p className="text-[10px] leading-relaxed text-zinc-400 text-right">
              {footerHint}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}