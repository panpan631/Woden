import type { AIModelOption } from "../../../shared/ai/modelCatalog";

interface ModelSelectorProps {
  value: string;
  disabled?: boolean;
  models?: AIModelOption[];
  onChange: (model: string) => void;
}

export function ModelSelector({
  value,
  disabled = false,
  models,
  onChange,
}: ModelSelectorProps) {
  const options = models ?? [];
  const hasSelectedValue = options.some((item) => item.model === value);

  return (
    <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
      <span>模型</span>
      <select
        value={hasSelectedValue ? value : ""}
        disabled={disabled || options.length === 0}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value);
        }}
        className="rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] px-2 py-1 text-sm text-[var(--text-primary)] shadow-sm outline-none transition hover:border-[var(--content-border)] focus:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value="">
          请在设置中配置模型
        </option>
        {options.map((item) => (
          <option key={`${item.provider}:${item.model}`} value={item.model}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
