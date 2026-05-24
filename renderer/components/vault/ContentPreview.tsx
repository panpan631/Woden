import { useCallback, useRef, useState } from "react";
import { highlightText } from "./highlightText";
import { ContextMenu } from "../ui/ContextMenu";
import type { ContextMenuItem } from "../ui/ContextMenu";

/**
 * ContentPreview — renders parsed text content with optional search highlighting.
 * Truncates at 5,000 characters with a notification.
 *
 * Supports right-click context menu with 复制 / 全选.
 */
export function ContentPreview({ text, query }: { text: string; query: string }) {
  const max = 5000;
  const truncated = text.length > max;
  const display = truncated ? text.slice(0, max) : text;
  const contentRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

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
          <p className="mt-2 text-[10px] text-zinc-400">内容过长，已截断（仅显示前 {max} 个字符）</p>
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