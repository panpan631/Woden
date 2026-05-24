/**
 * Phase Skill-Hub-v1: Generic Skill Form Renderer
 *
 * Dynamically renders form fields from a HubSkillDefinition's inputSchema.
 * Handles form validation, loading/error states, and submit callback.
 */
import { useCallback, useState } from "react";
import { Play, RefreshCw, AlertTriangle } from "lucide-react";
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

      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
          {fields.filter((f) => f.required && values[f.id]?.trim()).length} / {fields.filter((f) => f.required).length} 必填项
        </span>
        {/* TODO: remove debug */}
        <pre className="text-[10px] break-all" style={{ color: "var(--text-secondary)", maxWidth: "100%", overflow: "hidden" }}>
fieldIds={JSON.stringify(fields.map(f=>f.id))}
values={JSON.stringify(values)}
canSubmit={String(canSubmit)}
        </pre>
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
              生成中…
            </>
          ) : (
            <>
              <Play size={13} />
              生成
            </>
          )}
        </Button>
      </div>
    </Card>
  );
}