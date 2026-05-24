import { useState } from "react";
import { Tag, X } from "lucide-react";

/**
 * Normalize tag array: trim whitespace, remove empty, deduplicate case-insensitively.
 */
export function normalizeTags(raw: string[]): string[] {
  const seen = new Map<string, string>();
  for (const t of raw) {
    const trimmed = t.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }
  return [...seen.values()].sort();
}

/**
 * TagInput — inline tag editor with add/remove functionality.
 * Tags are normalized (trimmed, deduplicated case-insensitively).
 */
export function TagInput({
  tags,
  onChange
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [input, setInput] = useState("");

  function addTag() {
    const normalized = normalizeTags([...tags, input]);
    onChange(normalized);
    setInput("");
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-200/50"
        >
          <Tag size={9} />
          {tag}
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            className="ml-0.5 rounded p-0.5 hover:bg-violet-100"
          >
            <X size={9} />
          </button>
        </span>
      ))}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
        placeholder="输入标签后按 Enter…"
        className="min-w-[60px] flex-1 border-0 bg-transparent text-[11px] text-zinc-500 outline-none placeholder:text-zinc-300"
      />
    </div>
  );
}