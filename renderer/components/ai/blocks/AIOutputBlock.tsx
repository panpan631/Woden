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

import { type FC, useState, useCallback } from "react";
import type { MessageBlock } from "./messageBlocks";
import { MarkdownRenderer } from "../../ai/MarkdownRenderer";
import AIBlockToolbar from "./AIBlockToolbar";
import { cn } from "../../../lib/utils";

export interface AIOutputBlockProps {
  block: MessageBlock;
  bookmarked: boolean;
  onToggleBookmark: (blockId: string) => void;
}

/**
 * Type icon and label mapping for block type badges.
 */
const BLOCK_TYPE_LABELS: Record<string, string> = {
  heading: "标题",
  paragraph: "段落",
  code: "代码",
  list: "列表",
  blockquote: "引用",
  other: "其他",
};

/**
 * AIOutputBlock — single content block in a completed assistant message.
 *
 * Shows a small type badge, the rendered markdown, and a hover toolbar.
 */
const AIOutputBlock: FC<AIOutputBlockProps> = ({
  block,
  bookmarked,
  onToggleBookmark,
}) => {
  const [showToolbar, setShowToolbar] = useState(false);
  const [focused, setFocused] = useState(false);

  const handleMouseEnter = useCallback(() => setShowToolbar(true), []);
  const handleMouseLeave = useCallback(() => {
    if (!focused) setShowToolbar(false);
  }, [focused]);
  const handleFocus = useCallback(() => {
    setFocused(true);
    setShowToolbar(true);
  }, []);
  const handleBlur = useCallback(() => {
    setFocused(false);
    setShowToolbar(false);
  }, []);

  const typeLabel = BLOCK_TYPE_LABELS[block.type] || block.type;

  // For code blocks, encode as a fenced markdown block so MarkdownRenderer
  // can syntax-highlight it.
  const resolvedContent = block.type === "code"
    ? ["```" + (block.language || ""), block.content, "```"].join("\n")
    : block.content;

  return (
    <div
      className={cn(
        "group relative rounded-md border border-transparent transition-colors duration-150",
        showToolbar && "border-zinc-200 bg-zinc-50/60",
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      tabIndex={0}
      role="region"
      aria-label={`${typeLabel} block`}
    >
      {/* Type badge + toolbar row */}
      <div
        className={cn(
          "flex items-center justify-between px-2 py-1",
          "transition-opacity duration-150",
          showToolbar ? "opacity-100" : "opacity-0",
        )}
        aria-hidden={!showToolbar}
      >
        <span className="text-[10px] uppercase tracking-wide text-zinc-400 select-none">
          {typeLabel}
        </span>
        <AIBlockToolbar
          blockId={block.id}
          blockContent={block.content}
          blockType={typeLabel}
          bookmarked={bookmarked}
          onToggleBookmark={onToggleBookmark}
        />
      </div>

      {/* Content area */}
      <div className="px-3 pb-2 pt-0">
        <MarkdownRenderer content={resolvedContent} />
      </div>
    </div>
  );
};

export default AIOutputBlock;