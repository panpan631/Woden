import { useCallback, useRef, useState, useEffect } from "react";
import { highlightText } from "./highlightText";
import { ContextMenu } from "../ui/ContextMenu";
import type { ContextMenuItem } from "../ui/ContextMenu";

/**
 * ContentPreview — renders parsed text content with optional search highlighting.
 * Truncates at 5,000 characters with a notification.
 *
 * When content is truncated and onViewFull is provided, shows a "查看全文" button
 * that opens the DocumentViewerDialog with the complete stored content.
 *
 * Supports right-click context menu with 复制 / 全选.
 */
export function ContentPreview({
  text,
  query,
  onViewFull,
}: {
  text: string;
  query: string;
  onViewFull?: () => void;
}) {
  const max = 5000;
  const truncated = text.length > max;
  const display = truncated ? text.slice(0, max) : text;
  const contentRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);

  useEffect(() => {
    if (!copyFeedback) return;
    const t = setTimeout(() => setCopyFeedback(false), 2000);
    return () => clearTimeout(t);
  }, [copyFeedback]);

  const handleCopyFull = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback(true);
    }).catch(console.error);
  }, [text]);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const contextMenuItems: ContextMenuItem[] = [
    {
      label: "复制",
      action: () => {
        const selection = window.getSelection();
        if (selection && selection.toString()) {
          navigator.clipboard.writeText(selection.toString()).catch(console.error);
        }
      },
    },
    {
      label: "全选",
      action: () => {
        if (contentRef.current) {
          const range = document.createRange();
          range.selectNodeContents(contentRef.current);
          const selection = window.getSelection();
          if (selection) {
            selection.removeAllRanges();
            selection.addRange(range);
          }
        }
      },
    },
  ];

  return (
    <>
      <div
        ref={contentRef}
        className="whitespace-pre-wrap break-words text-xs leading-relaxed text-zinc-700 select-text"
        onContextMenu={handleContextMenu}
      >
        {query.trim() ? highlightText(display, query) : display}
        {truncated && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-[10px] text-zinc-400">
              内容过长，已截断（仅显示前 {max} 个字符）
            </p>
            <div className="flex items-center gap-2">
              {onViewFull && (
                <button
                  type="button"
                  onClick={onViewFull}
                  className="text-[10px] text-[var(--accent,#2563eb)] underline-offset-2 hover:underline bg-transparent border-none p-0 cursor-pointer"
                >
                  查看全文
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyFull}
                className="text-[10px] text-[var(--accent,#2563eb)] underline-offset-2 hover:underline bg-transparent border-none p-0 cursor-pointer"
              >
                {copyFeedback ? "已复制全文" : "复制全文"}
              </button>
            </div>
          </div>
        )}
      </div>
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={closeContextMenu}
        />
      )}
    </>
  );
}