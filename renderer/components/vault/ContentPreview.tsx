import { highlightText } from "./highlightText";

/**
 * ContentPreview — renders parsed text content with optional search highlighting.
 * Truncates at 5,000 characters with a notification.
 */
export function ContentPreview({ text, query }: { text: string; query: string }) {
  const max = 5000;
  const truncated = text.length > max;
  const display = truncated ? text.slice(0, max) : text;

  return (
    <div className="whitespace-pre-wrap break-words text-xs leading-relaxed text-zinc-700 select-text">
      {query.trim() ? highlightText(display, query) : display}
      {truncated && (
        <p className="mt-2 text-[10px] text-zinc-400">内容过长，已截断（仅显示前 {max} 个字符）</p>
      )}
    </div>
  );
}