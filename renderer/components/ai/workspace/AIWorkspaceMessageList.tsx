/**
 * AIWorkspaceMessageList — messages area for AI workspace.
 * Renders message bubbles (user/assistant), streaming indicator, and empty state.
 * Completed assistant messages render as logical blocks (Sprint 4).
 * Streaming messages use the existing MarkdownRenderer.
 * Block bookmark state is local UI-only, not persisted.
 */

import { Bookmark, Bot, Check, Copy, Pin } from "lucide-react";
import { useMemo, useState, useCallback } from "react";
import type { AIConversationMessage } from "../../../../shared/types";
import { MarkdownRenderer } from "../../ai/MarkdownRenderer";
import { parseMessageBlocks } from "../blocks/messageBlocks";
import AIOutputBlock from "../blocks/AIOutputBlock";
import { cn } from "../../../lib/utils";
import { formatTime } from "./utils";

interface AIWorkspaceMessageListProps {
  messages: AIConversationMessage[];
  streaming: boolean;
  streamingContent: string;
  activeConversationId: string | null;
  copiedMessageId: string | null;
  chatEndRef: React.RefObject<HTMLDivElement | null>;
  onCopyMessage: (messageId: string, content: string) => void;
  onBookmarkMessage: (messageId: string, bookmarked: boolean) => void;
  onPinMessage: (messageId: string, pinned: boolean) => void;
  pinnedMessages: AIConversationMessage[];
  onPinnedMessageClick: (messageId: string) => void;
}

/**
 * formatTokenCount — local helper for rendering token usage badge.
 * Mirrors the shared/costCalculator formatTokenCount but returns just the formatted string.
 */
function localFormatTokenCount(count: number): string {
  if (count >= 1_000_000) return (count / 1_000_000).toFixed(1) + "M";
  if (count >= 1_000) return (count / 1_000).toFixed(1) + "K";
  return String(count);
}

/**
 * formatCost — local helper for rendering cost badge.
 * Mirrors shared/costCalculator formatCost.
 */
function localFormatCost(usd: number): string {
  if (usd >= 0.01) return "$" + usd.toFixed(2);
  // formatCost in costCalculator does 4 decimal places for tiny costs
  return "$" + usd.toFixed(4);
}

function renderMessageUsage(msg: AIConversationMessage) {
  if ((!msg.totalTokens || msg.totalTokens === 0) && (!msg.estimatedCostUsd || msg.estimatedCostUsd === 0)) return null;
  const tokens = msg.totalTokens && msg.totalTokens > 0 ? localFormatTokenCount(msg.totalTokens) + " tokens" : null;
  const cost = msg.estimatedCostUsd != null && msg.estimatedCostUsd > 0 ? localFormatCost(msg.estimatedCostUsd) : null;
  if (!tokens && !cost) return null;
  const parts: string[] = [];
  if (tokens) parts.push(tokens);
  if (cost) parts.push(cost);
  return (
    <p className="text-[10px] text-[var(--text-secondary)] mt-1">
      {parts.join(" · ")}
    </p>
  );
}

/**
 * CompletedAssistantBlockList — extracted child component for rendering
 * block-based content for a single completed assistant message.
 * Uses useMemo to avoid re-parsing on unrelated state changes.
 */
function CompletedAssistantBlockList({ content }: { content: string }) {
  const [bookmarkedBlockIds, setBookmarkedBlockIds] = useState<Set<string>>(
    () => new Set(),
  );

  const blocks = useMemo(() => parseMessageBlocks(content), [content]);

  const toggleBlockBookmark = useCallback((blockId: string) => {
    setBookmarkedBlockIds((prev) => {
      const next = new Set(prev);
      if (next.has(blockId)) {
        next.delete(blockId);
      } else {
        next.add(blockId);
      }
      return next;
    });
  }, []);

  if (blocks.length === 0) {
    return <MarkdownRenderer content={content} />;
  }

  return (
    <div className="space-y-1">
      {blocks.map((block) => (
        <AIOutputBlock
          key={block.id}
          block={block}
          bookmarked={bookmarkedBlockIds.has(block.id)}
          onToggleBookmark={toggleBlockBookmark}
        />
      ))}
    </div>
  );
}

export function AIWorkspaceMessageList(props: AIWorkspaceMessageListProps) {
  const {
    messages,
    streaming,
    streamingContent,
    activeConversationId,
    copiedMessageId,
    chatEndRef,
    onCopyMessage,
    onBookmarkMessage,
    onPinMessage,
    pinnedMessages,
    onPinnedMessageClick,
  } = props;

  return (
    <div className="flex-1 overflow-y-auto py-6">
      <div className="w-full px-12">
        {messages.length === 0 && !streaming ? (
          <div className="flex h-full items-center justify-center min-h-[60vh]">
            <div className="text-center max-w-sm">
              <Bot size={36} className="mx-auto mb-5 text-[var(--text-secondary)] opacity-50" />
              <h2 className="text-[15px] font-medium text-[var(--text-primary)] mb-2">
                {activeConversationId ? "开始对话" : "创建工作区AI对话"}
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                {activeConversationId
                  ? "在下方输入消息，与AI助手讨论工作区相关的问题。"
                  : "点击左侧「新建对话」按钮开始。支持文件拖拽、粘贴附件等。\n\n工作区AI会基于您的工作区上下文进行智能分析。"}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Pinned Messages Summary Bar */}
            {pinnedMessages.length > 0 && (
              <div className="bg-[var(--sidebar-hover)] rounded-lg px-3 py-2 border border-[var(--content-border)]">
                <p className="text-xs font-medium text-[var(--text-secondary)] mb-1">已置顶</p>
                <div className="flex flex-wrap gap-2">
                  {pinnedMessages.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => onPinnedMessageClick(pm.id)}
                      className="text-xs text-[var(--accent)] hover:underline bg-transparent border-none p-0 cursor-pointer truncate max-w-[60ch]"
                    >
                      {pm.content.length > 60 ? pm.content.slice(0, 60) + "..." : pm.content}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id || Math.random().toString()}
                data-message-id={msg.id}
                className={cn(
                  "group",
                  msg.role === "user" ? "flex justify-end" : "flex justify-start"
                )}
              >
                <div
                  className={cn(
                    msg.role === "user"
                      ? "max-w-[620px] bg-[var(--sidebar-active)] text-[var(--text-primary)] rounded-2xl rounded-br-md px-4 py-2.5"
                      : "max-w-[760px] text-[var(--text-primary)]"
                  )}
                >
                  {msg.role === "user" ? (
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <>
                      <CompletedAssistantBlockList content={msg.content} />
                      {renderMessageUsage(msg)}
                    </>
                  )}

                  {/* Assistant message footer: timestamp + icon-only actions (lower visual priority) */}
                  {msg.role === "assistant" ? (
                    <div className="flex items-center gap-1.5 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {formatTime(msg.createdAt)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onCopyMessage(msg.id, msg.content)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-transparent border-none p-0 transition-colors"
                        title={copiedMessageId === msg.id ? "已复制" : "复制"}
                      >
                        {copiedMessageId === msg.id ? <Check size={12} /> : <Copy size={12} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onBookmarkMessage(msg.id, !msg.isBookmarked)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-transparent border-none p-0 transition-colors"
                        title={msg.isBookmarked ? "取消收藏" : "收藏"}
                      >
                        <Bookmark size={12} fill={msg.isBookmarked ? "currentColor" : "none"} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPinMessage(msg.id, !msg.isPinned)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-transparent border-none p-0 transition-colors"
                        title={msg.isPinned ? "取消置顶" : "置顶"}
                      >
                        <Pin size={12} fill={msg.isPinned ? "currentColor" : "none"} />
                      </button>
                    </div>
                  ) : (
                    /* User message footer: unchanged */
                    <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                      <p className="text-[10px] text-[var(--text-secondary)]">
                        {formatTime(msg.createdAt)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onBookmarkMessage(msg.id, !msg.isBookmarked)}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--accent)] bg-transparent border-none p-0"
                        title={msg.isBookmarked ? "取消收藏" : "收藏"}
                      >
                        <Bookmark size={12} fill={msg.isBookmarked ? "currentColor" : "none"} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPinMessage(msg.id, !msg.isPinned)}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--accent)] bg-transparent border-none p-0"
                        title={msg.isPinned ? "取消置顶" : "置顶"}
                      >
                        <Pin size={12} fill={msg.isPinned ? "currentColor" : "none"} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyMessage(msg.id, msg.content)}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-transparent border-none p-0"
                      >
                        {copiedMessageId === msg.id ? "已复制" : "复制"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Streaming message */}
            {streaming && streamingContent && (
              <div className="flex justify-start">
                <div className="max-w-[760px] text-[var(--text-primary)]">
                  <MarkdownRenderer content={streamingContent} />
                  <span className="inline-block w-1.5 h-4 bg-[var(--accent)] animate-pulse ml-0.5" />
                </div>
              </div>
            )}
          </div>
        )}
        <div ref={chatEndRef} />
      </div>
    </div>
  );
}