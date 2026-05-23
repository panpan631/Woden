/**
 * AIWorkspaceMessageList — messages area for AI workspace.
 * Renders message bubbles (user/assistant), streaming indicator, and empty state.
 * Completed assistant messages render as logical blocks (Sprint 4).
 * Streaming messages use the existing MarkdownRenderer.
 * Block bookmark state is local UI-only, not persisted.
 *
 * Sprint: replaced full-render .map() with react-virtuoso for virtualized scrolling.
 */

import {
  Archive,
  AlertCircle,
  Bookmark,
  Bot,
  Check,
  CircleCheck,
  Copy,
  Target,
  X,
} from "lucide-react";
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  useCallback,
  useRef,
} from "react";
import { Virtuoso, VirtuosoHandle } from "react-virtuoso";
import type { AIConversationMessage } from "../../../../shared/types";
import { MarkdownRenderer } from "../../ai/MarkdownRenderer";
import { parseMessageBlocks } from "../blocks/messageBlocks";
import AIOutputBlock from "../blocks/AIOutputBlock";
import { cn } from "../../../lib/utils";
import { formatTime } from "./utils";

export interface AIWorkspaceMessageListHandle {
  scrollToMessage(messageId: string): void;
}

export interface VaultRefInfo {
  ids: string[];
  titles: string[];
}

export type VaultSaveStatus = "unsaved" | "saving" | "saved" | "failed";

interface AIWorkspaceMessageListProps {
  messages: AIConversationMessage[];
  streaming: boolean;
  streamingContent: string;
  activeConversationId: string | null;
  copiedMessageId: string | null;
  onCopyMessage: (content: string, messageId: string) => void;
  onBookmarkMessage: (messageId: string, bookmarked: boolean) => void;
  onPinMessage: (messageId: string, pinned: boolean) => void;
  pinnedMessages: AIConversationMessage[];
  onPinnedMessageClick: (messageId: string) => void;
  vaultReferences: ReadonlyMap<string, VaultRefInfo>;
  onVaultReferenceClick: (itemIds: string[]) => void;
  /** Called when user clicks "存入知识库" on the message-level save button */
  onSaveMessageToVault?: (messageId: string, content: string) => void;
  /** Current save status per message, managed by parent */
  messageSaveStatusMap?: ReadonlyMap<string, VaultSaveStatus>;
  /** Called after a block-level save, so we can update message-level status */
  onBlockSavedToVault?: (messageId: string) => void;
}

/** Union type for Virtuoso items: a real message or a synthetic streaming placeholder. */
type VirtualMessageItem =
  | (AIConversationMessage & { isStreaming?: false })
  | { id: string; isStreaming: true; content: string };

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
function CompletedAssistantBlockList({
  content,
  onBlockSavedToVault,
  messageSaved,
}: {
  content: string;
  onBlockSavedToVault?: (blockId: string) => void;
  messageSaved?: boolean;
}) {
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
          onBlockSavedToVault={onBlockSavedToVault}
          saved={messageSaved}
        />
      ))}
    </div>
  );
}

export const AIWorkspaceMessageList = forwardRef<AIWorkspaceMessageListHandle, AIWorkspaceMessageListProps>(
  function AIWorkspaceMessageList(props, ref) {
  const {
    messages,
    streaming,
    streamingContent,
    activeConversationId,
    copiedMessageId,
    onCopyMessage,
    onBookmarkMessage,
    onPinMessage,
    pinnedMessages,
    onPinnedMessageClick,
    vaultReferences,
    onVaultReferenceClick,
    onSaveMessageToVault,
    messageSaveStatusMap,
    onBlockSavedToVault,
  } = props;

  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);

  // Expose imperative scrollToMessage for pinned message clicks (post-virtuoso)
  useImperativeHandle(ref, () => ({
    scrollToMessage(messageId: string) {
      const index = messages.findIndex((m) => m.id === messageId);
      if (index >= 0) {
        virtuosoRef.current?.scrollToIndex({ index, align: "center", behavior: "smooth" });
      }
    },
  }), [messages]);

  /** Build combined virtualItems: real messages + optional streaming placeholder. */
  const virtualItems: VirtualMessageItem[] = useMemo(() => {
    if (streaming && streamingContent) {
      return [
        ...messages,
        {
          id: "streaming",
          isStreaming: true as const,
          content: streamingContent,
        },
      ];
    }
    return messages;
  }, [messages, streaming, streamingContent]);

  /**
   * Render a single Virtuoso item — either a streaming placeholder or a real message.
   * Preserves original visual spacing, padding, data-message-id, and all interactive controls.
   */
  const renderItem = useCallback(
    (_index: number, item: VirtualMessageItem) => {
      // --- Streaming placeholder ---
      if (item.isStreaming === true) {
        return (
          <div className="w-full px-12 py-3">
            <div className="flex justify-start">
              <div className="max-w-[760px] text-[var(--text-primary)]">
                <MarkdownRenderer content={item.content} />
                <span className="inline-block w-1.5 h-4 bg-[var(--accent)] animate-pulse ml-0.5" />
              </div>
            </div>
          </div>
        );
      }

      // --- Normal message ---
      const msg = item as AIConversationMessage;

      return (
        <div className="w-full px-12 py-3 first:pt-6 last:pb-6">
          <div
            data-message-id={msg.id}
            className={cn(
              "group",
              msg.role === "user" ? "flex justify-end" : "flex justify-start"
            )}
          >
            <div
              className={cn(
                msg.role === "user"
                  ? "max-w-[620px] bg-[var(--user-bubble-bg)] text-[var(--text-primary)] rounded-2xl rounded-br-md px-4 py-2.5"
                  : "max-w-[760px] text-[var(--text-primary)]"
              )}
            >
              {msg.role === "user" ? (
                <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
              ) : (
                <>
                  <CompletedAssistantBlockList
                    content={msg.content}
                    onBlockSavedToVault={onBlockSavedToVault ? () => onBlockSavedToVault(msg.id) : undefined}
                    messageSaved={messageSaveStatusMap?.get(msg.id) === "saved"}
                  />
                  {renderMessageUsage(msg)}
                  {(() => {
                    const ref = vaultReferences.get(msg.id);
                    if (!ref || ref.titles.length === 0) return null;
                    const maxShow = 2;
                    const visible = ref.titles.slice(0, maxShow);
                    const more = ref.titles.length - maxShow;
                    return (
                      <div className="flex flex-wrap items-center gap-1 mt-1.5 text-[10px] text-[var(--text-muted)] leading-snug select-none">
                        <span className="text-[var(--text-secondary)]">引用：</span>
                        {visible.map((title, i) => (
                          <button
                            key={ref.ids[i]}
                            type="button"
                            onClick={() => onVaultReferenceClick([ref.ids[i]])}
                            className="bg-transparent border-none p-0 text-[var(--accent)] hover:underline cursor-pointer truncate max-w-[180px]"
                            title={title}
                          >
                            {title}
                            {i < visible.length - 1 ? "、" : ""}
                          </button>
                        ))}
                        {more > 0 && (
                          <button
                            type="button"
                            onClick={() => onVaultReferenceClick(ref.ids.slice(maxShow))}
                            className="bg-transparent border-none p-0 text-[var(--accent)] hover:underline cursor-pointer"
                            title={ref.titles.slice(maxShow).join("、")}
                          >
                            +{more}
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}

              {/* Assistant message footer: save status + actions */}
              {msg.role === "assistant" ? (
                <div className="flex items-center gap-1.5 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {formatTime(msg.createdAt)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onCopyMessage(msg.content, msg.id)}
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
                  {/* Save to Vault — only after streaming completes */}
                  {(() => {
                    if (!onSaveMessageToVault) return null;
                    const status: VaultSaveStatus = messageSaveStatusMap?.get(msg.id) ?? "unsaved";
                    if (status === "saving") {
                      return (
                        <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] select-none">
                          <span className="inline-block w-2.5 h-2.5 border-2 border-[var(--text-muted)] border-t-transparent rounded-full animate-spin" />
                          保存中…
                        </span>
                      );
                    }
                    if (status === "saved") {
                      return (
                        <span className="flex items-center gap-0.5 text-[11px] text-green-600 select-none">
                          <CircleCheck size={11} />
                          已存入知识库
                        </span>
                      );
                    }
                    if (status === "failed") {
                      return (
                        <span className="flex items-center gap-0.5 text-[11px] text-red-500 select-none">
                          <AlertCircle size={11} />
                          保存失败
                        </span>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={() => onSaveMessageToVault(msg.id, msg.content)}
                        className="flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-transparent border-none p-0 cursor-pointer transition-colors"
                        title="保存到知识库"
                      >
                        <Archive size={11} />
                        存入知识库
                      </button>
                    );
                  })()}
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
                    title={msg.isPinned ? "取消任务" : "设为任务"}
                  >
                    <Target size={12} fill={msg.isPinned ? "currentColor" : "none"} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopyMessage(msg.content, msg.id)}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-transparent border-none p-0"
                  >
                    {copiedMessageId === msg.id ? "已复制" : "复制"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    },
    [copiedMessageId, onCopyMessage, onBookmarkMessage, onPinMessage, vaultReferences, onVaultReferenceClick, onSaveMessageToVault, messageSaveStatusMap, onBlockSavedToVault],
  );

  // --- Auto-scroll to latest when at bottom ---
  const scrollToLatest = useCallback(() => {
    if (!isAtBottom) return;
    virtuosoRef.current?.scrollToIndex({
      index: virtualItems.length - 1,
      align: "end",
      behavior: "smooth",
    });
  }, [isAtBottom, virtualItems.length]);

  // Trigger auto-scroll when virtualItems change (new message or streaming update)
  const prevItemCount = useRef(virtualItems.length);
  useMemo(() => {
    if (virtualItems.length > prevItemCount.current) {
      // New items added — scroll if at bottom
      scrollToLatest();
    } else if (virtualItems.length === prevItemCount.current && streaming && isAtBottom) {
      // Streaming update — keep scrolling
      scrollToLatest();
    }
    prevItemCount.current = virtualItems.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [virtualItems.length, streaming, streamingContent]);

  // --- Empty state ---
  if (messages.length === 0 && !streaming) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh] py-6">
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
    );
  }

  // --- Normal state with messages ---
  return (
    <div className="flex-1 flex flex-col">
      {/* Current Task Bar — shows only the latest pinned user message */}
      {(() => {
        const currentTaskMsg = pinnedMessages
          .filter((m) => m.role === "user")
          .slice(-1)[0];
        if (!currentTaskMsg) return null;
        const taskText = currentTaskMsg.content.replace(/\n/g, " ").trim();
        const truncated = taskText.length > 60 ? taskText.slice(0, 60) + "…" : taskText;
        return (
          <div className="mx-12 mt-3 flex-shrink-0">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--content-bg)] border border-[var(--content-border)] rounded-md shadow-sm text-[11px]">
              <Target size={11} className="text-[var(--accent)] flex-shrink-0" />
              <span className="font-medium text-[var(--text-secondary)] flex-shrink-0 select-none">
                当前任务
              </span>
              <button
                type="button"
                onClick={() => onPinnedMessageClick(currentTaskMsg.id)}
                className="text-[var(--text-primary)] truncate flex-1 min-w-0 text-left bg-transparent border-none p-0 cursor-pointer hover:text-[var(--accent)] transition-colors"
                title="点击滚动到该消息"
              >
                {truncated}
              </button>
              <button
                type="button"
                onClick={() => onPinMessage(currentTaskMsg.id, false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] bg-transparent border-none p-0 cursor-pointer flex-shrink-0 transition-colors"
                title="取消当前任务"
              >
                <X size={11} />
              </button>
            </div>
          </div>
        );
      })()}

      <Virtuoso
        ref={virtuosoRef}
        style={{ flex: 1 }}
        data={virtualItems}
        itemContent={renderItem}
        followOutput="smooth"
        atBottomStateChange={(atBottom) => setIsAtBottom(atBottom)}
        atBottomThreshold={150}
        overscan={200}
      />
    </div>
  );
});