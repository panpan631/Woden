/**
 * AIOutputBlock — renders a single MessageBlock with hover toolbar.
 *
 * Receives a MessageBlock, renders its content through the existing
 * MarkdownRenderer, and overlays AIBlockToolbar on hover/focus.
 *
 * Requirements:
 * - Stays under 400 lines
 * - Block bookmark is local UI state only
 * - No IPC, no database access
 */

import { type FC, useState, useCallback, useRef } from "react";
import type { MessageBlock } from "./messageBlocks";
import { MarkdownRenderer } from "../../ai/MarkdownRenderer";
import AIBlockToolbar from "./AIBlockToolbar";
import { cn } from "../../../lib/utils";
import { ContextMenu } from "../../ui/ContextMenu";
import type { ContextMenuItem } from "../../ui/ContextMenu";

export interface AIOutputBlockProps {
  block: MessageBlock;
  bookmarked: boolean;
  onToggleBookmark: (blockId: string) => void;
  /** Called after a successful Vault save so parent can update message-level save status */
  onBlockSavedToVault?: (blockId: string) => void;
  /** Whether the parent message has already been saved to Vault (survives Virtuoso remounts) */
  saved?: boolean;
}

/**
 * AIOutputBlock — single content block in a completed assistant message.
 *
 * Renders the markdown content, with a lightweight footer toolbar
 * (copy, bookmark, save, save as skill candidate) that appears on hover
 * below the content — never overlapping the answer text.
 */
const AIOutputBlock: FC<AIOutputBlockProps> = ({
  block,
  bookmarked,
  onToggleBookmark,
  onBlockSavedToVault,
  saved = false,
}) => {
  const [showToolbar, setShowToolbar] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const handleMouseEnter = useCallback(() => setShowToolbar(true), []);
  const handleMouseLeave = useCallback(() => setShowToolbar(false), []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const handleCopyVisibleText = useCallback(() => {
    // Get visible text content only — never copy block.id or any UUID
    if (contentRef.current) {
      const text = contentRef.current.textContent || "";
      if (text) {
        navigator.clipboard.writeText(text);
      }
    }
  }, []);

  const handleSelectAll = useCallback(() => {
    // Select all text within the content area
    const selection = window.getSelection();
    if (selection && contentRef.current) {
      selection.removeAllRanges();
      const range = document.createRange();
      range.selectNodeContents(contentRef.current);
      selection.addRange(range);
    }
  }, []);

  const contextMenuItems: ContextMenuItem[] = [
    {
      label: "复制",
      action: handleCopyVisibleText,
      disabled: false,
    },
    {
      label: "全选",
      action: handleSelectAll,
      disabled: false,
    },
  ];

  // For code blocks, encode as a fenced markdown block so MarkdownRenderer
  // can syntax-highlight it.
  const resolvedContent = block.type === "code"
    ? ["```" + (block.language || ""), block.content, "```"].join("\n")
    : block.content;

  return (
    <div
      className="group relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="region"
      aria-label="assistant content block"
    >
      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={closeContextMenu}
        />
      )}

      {/* Content area */}
      <div
        ref={contentRef}
        className="pb-1 select-text"
        onContextMenu={handleContextMenu}
      >
        <MarkdownRenderer content={resolvedContent} />
      </div>

      {/* Footer toolbar — below content, never overlaps */}
      <div
        className={cn(
          "flex items-center py-0.5",
          "transition-opacity duration-150",
          showToolbar ? "opacity-100" : "opacity-0",
        )}
        aria-hidden={!showToolbar}
      >
          <AIBlockToolbar
            blockId={block.id}
            blockContent={block.content}
            blockType={block.type}
            bookmarked={bookmarked}
            onToggleBookmark={onToggleBookmark}
            onBlockSavedToVault={onBlockSavedToVault}
            saved={saved}
          />
      </div>
    </div>
  );
};

export default AIOutputBlock;