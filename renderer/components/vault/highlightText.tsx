import type { ReactNode } from "react";

/**
 * Returns a ReactNode array where matched text is wrapped in <mark> elements.
 * Case-insensitive matching. If query is empty, returns the text as-is.
 */
export function highlightText(text: string, query: string): ReactNode[] {
  if (!query.trim()) return [text];

  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);

  return parts.map((part, i) =>
    regex.test(part) ? <mark key={i} className="bg-yellow-200 text-zinc-900">{part}</mark> : part
  );
}
