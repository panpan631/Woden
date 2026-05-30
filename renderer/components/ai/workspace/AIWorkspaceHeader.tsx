/**
 * AIWorkspaceHeader — chat header bar for AI workspace.
 * Pure presentational component. All state and handlers are passed as props.
 * No IPC, no internal state.
 */

import { useEffect, useCallback } from "react";
import {
  Archive,
  BarChart3,
  Bookmark,
  Check,
  ChevronRight,
  Download,
  FolderOpen,
  Loader2,
  SlidersHorizontal,
  Target,
  X,
} from "lucide-react";
import type {
  AIConversationMessage,
  ConversationUsageSummary,
  VaultItem,
} from "../../../../shared/types";
import { formatTokenCount, formatCost } from "../../../../shared/ai/costCalculator";
import { ModelSelector } from "../../ai/ModelSelector";
import { Button } from "../../ui/button";
import { cn } from "../../../lib/utils";
import type { ExportFormat } from "./types";
import type { ConversationListItem } from "./types";
import type { AIModelOption } from "../../../../shared/ai/modelCatalog";

interface AIWorkspaceHeaderProps {
  sidebarOpen: boolean;
  activeConversationId: string | null;
  conversations: ConversationListItem[];
  conversationUsage: ConversationUsageSummary | null;
  label: string;
  selectedModel: string;
  configuredModels: AIModelOption[];
  messagesCount: number;
  exporting: boolean;
  exportMenuOpen: boolean;
  bookmarkPanelOpen: boolean;
  bookmarkedMessages: AIConversationMessage[];
  onToggleSidebar: () => void;
  onModelChange: (model: string) => void;
  onExportMenuToggle: () => void;
  onExport: (format: ExportFormat) => void;
  exportMenuRef: React.RefObject<HTMLDivElement | null>;
  onOpenBookmarkPanel: () => void;
  onCloseBookmarkPanel: () => void;
  onBookmarkItemClick: (messageId: string) => void;
  // Phase AI-Chat-Enhanced Sprint 6: Context toggles
  includeWorkspaceContext: boolean;
  includeVaultContext: boolean;
  includeHistoryContext: boolean;
  onToggleWorkspaceContext: () => void;
  onToggleVaultContext: () => void;
  onToggleHistoryContext: () => void;
  contextMenuOpen: boolean;
  onContextMenuToggle: () => void;
  contextMenuRef: React.RefObject<HTMLDivElement | null>;
  // Current task text (derived from latest pinned user message)
  currentTask: string | null;
  // Knowledge Vault Reference Picker
  vaultPickerOpen: boolean;
  vaultItemsForPicker: VaultItem[];
  loadingVaultPicker: boolean;
  selectedVaultItemIds: string[];
  vaultPickerRef: React.RefObject<HTMLDivElement | null>;
  onCloseVaultPicker: () => void;
  onToggleVaultItem: (itemId: string) => void;
  onClearAllVaultItems: () => void;
}

export function AIWorkspaceHeader(props: AIWorkspaceHeaderProps) {
  const {
    sidebarOpen,
    activeConversationId,
    conversations,
    conversationUsage,
    label,
    selectedModel,
    configuredModels,
    messagesCount,
    exporting,
    exportMenuOpen,
    bookmarkPanelOpen,
    bookmarkedMessages,
    onToggleSidebar,
    onModelChange,
    onExportMenuToggle,
    onExport,
    exportMenuRef,
    onOpenBookmarkPanel,
    onCloseBookmarkPanel,
    onBookmarkItemClick,
    includeWorkspaceContext,
    includeVaultContext,
    includeHistoryContext,
    onToggleWorkspaceContext,
    onToggleVaultContext,
    onToggleHistoryContext,
    contextMenuOpen,
    onContextMenuToggle,
    contextMenuRef,
    currentTask,
    vaultPickerOpen,
    vaultItemsForPicker,
    loadingVaultPicker,
    selectedVaultItemIds,
    vaultPickerRef,
    onCloseVaultPicker,
    onToggleVaultItem,
    onClearAllVaultItems,
  } = props;

  const activeConv = activeConversationId
    ? conversations.find((c) => c.conversation.id === activeConversationId)
    : null;
  const activeTitle = activeConv?.conversation.title ?? label;

  // ── Context boundary status ──────────────────────────────────────────────
  const CONTEXT_LIMIT = 200;
  const contextBoundaryStatus: "normal" | "warning" | "danger" =
    messagesCount < 160 ? "normal" : messagesCount < 190 ? "warning" : "danger";

  const boundaryColors = {
    normal: "text-[var(--text-secondary)]",
    warning: "text-amber-500",
    danger: "text-red-500",
  };

  const modelLabel = configuredModels.find((m) => m.model === selectedModel)?.label ?? selectedModel;

  // Close vault picker on click outside
  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (
        vaultPickerRef?.current &&
        !vaultPickerRef.current.contains(e.target as Node)
      ) {
        onCloseVaultPicker();
      }
    },
    [vaultPickerRef, onCloseVaultPicker]
  );

  // Close vault picker on Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseVaultPicker();
      }
    },
    [onCloseVaultPicker]
  );

  useEffect(() => {
    if (!vaultPickerOpen) return;
    document.addEventListener("mousedown", handleClickOutside, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [vaultPickerOpen, handleClickOutside, handleKeyDown]);

  return (
    <>
      {/* Top bar: 3-zone layout — left(task) | middle(status chips) | right(model+export) */}
      <header className="flex items-center gap-3 border-b border-[var(--content-border)] bg-[var(--content-bg)] px-4 py-2 shrink-0">
        {/* ── LEFT: sidebar toggle + current task / conversation title ── */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!sidebarOpen && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleSidebar}
              className="h-6 w-6 p-0 text-[var(--text-muted)] hover:text-[var(--text-primary)] flex-shrink-0"
              title="展开侧栏"
            >
              <ChevronRight size={14} />
            </Button>
          )}
          <h1 className="text-sm font-medium text-[var(--text-primary)] truncate">
            {currentTask ?? activeTitle}
          </h1>
        </div>

        {/* ── MIDDLE: compact status chips ── */}
        {activeConversationId && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Context chip */}
            <div className="relative" ref={contextMenuRef}>
              <button
                type="button"
                onClick={onContextMenuToggle}
                className="inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent hover:border-[var(--content-border)] transition-colors bg-transparent appearance-none cursor-pointer"
              >
                <SlidersHorizontal size={11} />
                上下文
              </button>
              {contextMenuOpen && (
                <div className="absolute left-0 top-full mt-1 w-64 bg-[var(--color-dropdown-bg)] border border-[var(--content-border)] rounded-lg shadow-lg z-50">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--content-border)]">
                    <div className="flex items-center gap-1.5">
                      <BarChart3 size={13} className="text-[var(--text-secondary)]" />
                      <span className="text-xs font-semibold text-[var(--text-primary)]">当前上下文</span>
                    </div>
                    <button
                      type="button"
                      onClick={onContextMenuToggle}
                      className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent border-none p-0 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div className="px-3 py-2 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--text-secondary)]">当前模型</span>
                      <span className="text-[11px] font-medium text-[var(--text-primary)] truncate max-w-[140px]">
                        {modelLabel}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[var(--text-secondary)]">上下文用量</span>
                        <span className={cn("text-[11px] font-mono", boundaryColors[contextBoundaryStatus])}>
                          {messagesCount} / {CONTEXT_LIMIT} 条消息
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full bg-[var(--sidebar-hover)] rounded-full overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            contextBoundaryStatus === "normal" && "bg-[var(--accent)]",
                            contextBoundaryStatus === "warning" && "bg-amber-500",
                            contextBoundaryStatus === "danger" && "bg-red-500"
                          )}
                          style={{ width: `${Math.min((messagesCount / CONTEXT_LIMIT) * 100, 100)}%` }}
                        />
                      </div>
                      {contextBoundaryStatus !== "normal" && (
                        <p className={cn("text-[10px] mt-1", boundaryColors[contextBoundaryStatus])}>
                          {contextBoundaryStatus === "warning" ? "接近上下文上限" : "即将超出上下文上限"}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--text-secondary)]">知识库引用</span>
                      <span className="text-[11px] text-[var(--text-primary)]">
                        {selectedVaultItemIds.length > 0
                          ? `${selectedVaultItemIds.length} 项`
                          : "未关联"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--text-secondary)]">工作模式</span>
                      <span className="text-[11px] text-[var(--text-primary)]">普通聊天</span>
                    </div>
                  </div>
                  <div className="border-t border-[var(--content-border)] py-2 px-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--text-secondary)]">工作区上下文</span>
                      <span className="text-[11px] font-medium text-[var(--text-primary)]">
                        {includeWorkspaceContext ? "已启用" : "未启用"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--text-secondary)]">对话历史</span>
                      <span className="text-[11px] font-medium text-[var(--text-primary)]">
                        {includeHistoryContext ? "动态历史窗口已启用" : "未启用"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Vault chip */}
            <div className="relative" ref={vaultPickerRef}>
              <button
                type="button"
                onClick={onToggleVaultContext}
                className="inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent hover:border-[var(--content-border)] transition-colors bg-transparent appearance-none cursor-pointer"
              >
                <FolderOpen size={11} />
                知识库 {selectedVaultItemIds.length}
              </button>
              {vaultPickerOpen && (
                <div className="absolute right-0 top-full mt-1 w-64 bg-[var(--color-dropdown-bg)] border border-[var(--content-border)] rounded-lg shadow-lg z-50">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--content-border)]">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">知识库引用</span>
                    <div className="flex items-center gap-1">
                      {selectedVaultItemIds.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearAllVaultItems}
                          className="text-[10px] text-[var(--accent)] hover:underline bg-transparent border-none p-0 cursor-pointer"
                        >
                          清除全部
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onCloseVaultPicker}
                        className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent border-none p-0 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {loadingVaultPicker ? (
                      <div className="flex items-center justify-center py-6">
                        <Loader2 size={16} className="animate-spin text-[var(--text-secondary)]" />
                      </div>
                    ) : vaultItemsForPicker.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)] px-3 py-6 text-center">
                        知识库暂无可引用内容
                      </p>
                    ) : (
                      vaultItemsForPicker.map((item) => {
                        const isSelected = selectedVaultItemIds.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              if (!isSelected && selectedVaultItemIds.length >= 5) return;
                              onToggleVaultItem(item.id);
                            }}
                            disabled={!isSelected && selectedVaultItemIds.length >= 5}
                            className={`
                              w-full flex items-start gap-2 text-left px-3 py-2
                              text-xs border-b border-[var(--content-border)] last:border-b-0
                              bg-transparent border-x-0 border-t-0 cursor-pointer
                              transition-colors
                              ${isSelected
                                ? "bg-[var(--accent)]/10 hover:bg-[var(--accent)]/15"
                                : "hover:bg-[var(--sidebar-hover)]"
                              }
                              ${(!isSelected && selectedVaultItemIds.length >= 5)
                                ? "opacity-40 cursor-not-allowed"
                                : ""
                              }
                            `}
                          >
                            <div className="flex-shrink-0 mt-0.5">
                              {isSelected ? (
                                <Check size={14} className="text-[var(--accent)]" />
                              ) : (
                                <div className="w-3.5 h-3.5 rounded border border-[var(--content-border)]" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-[var(--text-primary)] truncate">
                                {item.title}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[var(--text-secondary)]">
                                <span>{item.type}</span>
                                {item.updatedAt && (
                                  <span>{new Date(item.updatedAt).toLocaleDateString("zh-CN")}</span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                  <div className="px-3 py-1.5 border-t border-[var(--content-border)] text-[10px] text-[var(--text-secondary)]">
                    最多选择 5 项 · 已选 {selectedVaultItemIds.length}/5
                  </div>
                </div>
              )}
            </div>

            {/* Dynamic History chip */}
            <button
              type="button"
              onClick={onToggleHistoryContext}
              className={cn(
                "inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] border border-transparent hover:border-[var(--content-border)] transition-colors bg-transparent appearance-none cursor-pointer",
                includeHistoryContext
                  ? "bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] line-through"
              )}
            >
              动态历史
            </button>
          </div>
        )}

        {/* ── RIGHT: model selector + export ── */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {activeConversationId && (
            <ModelSelector value={selectedModel} onChange={onModelChange} models={configuredModels} />
          )}

          {/* Save conversation button */}
          {activeConversationId && messagesCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('save-conversation-to-vault'));
              }}
              className="h-7 text-xs gap-1.5"
              title="将整个对话保存到知识库"
            >
              <Archive size={13} />
              <span className="hidden sm:inline text-[11px]">保存对话</span>
            </Button>
          )}

          {/* Export Button */}
          {activeConversationId && messagesCount > 0 && (
            <div className="relative" ref={exportMenuRef}>
              <Button
                variant="ghost"
                size="sm"
                onClick={onExportMenuToggle}
                disabled={exporting}
                className="h-7 text-xs gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                title="导出对话"
              >
                <Download size={13} />
                <span className="hidden sm:inline text-[11px]">导出</span>
              </Button>
              {exportMenuOpen && (
                <div className="absolute right-0 top-full mt-1 w-36 bg-[var(--color-dropdown-bg)] border border-[var(--content-border)] rounded-lg shadow-lg z-50 py-1">
                  <button
                    type="button"
                    onClick={() => onExport("md")}
                    className="w-full text-left px-3 py-1.5 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                  >
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => onExport("txt")}
                    className="w-full text-left px-3 py-1.5 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                  >
                    纯文本 (.txt)
                  </button>
                  <button
                    type="button"
                    onClick={() => onExport("json")}
                    className="w-full text-left px-3 py-1.5 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                  >
                    JSON (.json)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Sprint 3: Bookmarked Messages Panel */}
      {bookmarkPanelOpen && (
        <div className="absolute right-4 top-12 w-80 bg-[var(--color-dropdown-bg)] border border-[var(--content-border)] rounded-lg shadow-xl z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--content-border)]">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              收藏的消息 ({bookmarkedMessages.length})
            </h3>
            <button
              type="button"
              onClick={onCloseBookmarkPanel}
              className="h-6 w-6 flex items-center justify-center rounded hover:bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent border-none p-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {bookmarkedMessages.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] px-4 py-6 text-center">
                暂无收藏的消息
              </p>
            ) : (
              bookmarkedMessages.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => {
                    onBookmarkItemClick(bm.id);
                    onCloseBookmarkPanel();
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-[var(--sidebar-hover)] border-b border-[var(--content-border)] last:border-b-0 bg-transparent border-t-0 border-x-0 cursor-pointer"
                >
                  <p className="text-[10px] font-medium text-[var(--accent)] mb-0.5">
                    {bm.role === "user" ? "用户" : "助手"}
                  </p>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed truncate">
                    {bm.content.length > 80
                      ? bm.content.slice(0, 80) + "..."
                      : bm.content}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}