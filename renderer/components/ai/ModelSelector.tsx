import { AVAILABLE_AI_MODELS } from "../../../shared/ai/modelCatalog";

interface ModelSelectorProps {
  value: string;
  disabled?: boolean;
  onChange: (model: string) => void;
}

export function ModelSelector({
  value,
  disabled = false,
  onChange,
}: ModelSelectorProps) {
  return (
    <label className="flex items-center gap-2 text-sm text-neutral-600">
      <span>模型</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-sm text-neutral-800 shadow-sm outline-none transition hover:border-neutral-300 focus:border-neutral-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {AVAILABLE_AI_MODELS.map((item) => (
          <option key={`${item.provider}:${item.model}`} value={item.model}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
