/**
 * AIWorkspaceHeader — chat header bar for AI workspace.
 * Pure presentational component. All state and handlers are passed as props.
 * No IPC, no internal state.
 */

import { useEffect, useCallback } from "react";
import {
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
    <header className="flex items-center justify-between border-b border-[var(--content-border)] bg-white px-4 py-3 shrink-0">
      <div className="flex items-center gap-3">
        {!sidebarOpen && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleSidebar}
            className="h-6 w-6 p-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="展开侧栏"
          >
            <ChevronRight size={14} />
          </Button>
        )}
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] text-[var(--text-muted)] leading-none">当前任务</span>
          <div className="flex items-center gap-1.5">
            {currentTask ? (
              <Target size={13} className="text-[var(--accent)] flex-shrink-0" />
            ) : null}
            <h1 className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {currentTask ?? `${activeTitle} · 未设定任务`}
            </h1>
          </div>
        </div>
        {activeConversationId && conversationUsage && (conversationUsage.totalTokens !== null && conversationUsage.totalTokens > 0) && (
          <div className="hidden sm:flex items-center gap-2 ml-2 text-[10px] text-[var(--text-secondary)] border-l border-[var(--content-border)] pl-3">
            <span>
              {formatTokenCount(conversationUsage.totalTokens) + " tokens"}
            </span>
            {conversationUsage.totalCostUsd !== null && conversationUsage.totalCostUsd > 0 && (
              <span>{formatCost(conversationUsage.totalCostUsd)}</span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Sprint 3: Bookmark Panel Trigger */}
        {activeConversationId && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenBookmarkPanel}
            className="h-7 text-xs gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] relative"
            title="收藏的消息"
          >
            <Bookmark size={13} />
            <span className="hidden sm:inline">收藏</span>
            {bookmarkedMessages.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-semibold text-white px-1">
                {bookmarkedMessages.length}
              </span>
            )}
          </Button>
        )}

        {/* Phase 2-D-3: Model Selector */}
        {activeConversationId && (
          <ModelSelector value={selectedModel} onChange={onModelChange} models={configuredModels} />
        )}

        {/* Sprint 6: Context Toggle Menu + Current Context Panel */}
        {activeConversationId && (
          <div className="relative" ref={contextMenuRef}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onContextMenuToggle}
              className="h-7 text-xs gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="上下文设置"
            >
              <SlidersHorizontal size={13} />
              <span className="hidden sm:inline">上下文</span>
            </Button>
            {contextMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-[var(--content-border)] rounded-lg shadow-lg z-50">
                {/* Panel Header */}
                <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--content-border)]">
                  <div className="flex items-center gap-1.5">
                    <BarChart3 size={13} className="text-[var(--text-secondary)]" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      当前上下文
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onContextMenuToggle}
                    className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--sidebar-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent border-none p-0 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </div>

                {/* Panel Body */}
                <div className="px-3 py-2 space-y-3">
                  {/* Current Model */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-secondary)]">当前模型</span>
                    <span className="text-[11px] font-medium text-[var(--text-primary)] truncate max-w-[140px]">
                      {configuredModels.find((m) => m.model === selectedModel)?.label ?? selectedModel}
                    </span>
                  </div>

                  {/* Context Usage */}
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--text-secondary)]">上下文用量</span>
                      <span className={cn("text-[11px] font-mono", boundaryColors[contextBoundaryStatus])}>
                        {messagesCount} / {CONTEXT_LIMIT} 条消息
                      </span>
                    </div>
                    {/* Usage bar visualization */}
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

                  {/* Vault References */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-secondary)]">知识库引用</span>
                    <span className="text-[11px] text-[var(--text-primary)]">
                      {selectedVaultItemIds.length > 0
                        ? `${selectedVaultItemIds.length} 项`
                        : "未引用"}
                    </span>
                  </div>

                  {/* Skill Result References */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-secondary)]">技能引用</span>
                    <span className="text-[11px] text-[var(--text-muted)]">Not attached</span>
                  </div>

                  {/* Work Mode */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-secondary)]">工作模式</span>
                    <span className="text-[11px] text-[var(--text-primary)]">Normal Chat</span>
                  </div>
                </div>

                {/* Panel Footer: Read-only context info sections */}
                <div className="border-t border-[var(--content-border)] py-2 px-3 space-y-2">
                  {/* Workspace Context */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-secondary)]">工作区上下文</span>
                    <span className="text-[11px] font-medium text-[var(--text-primary)]">
                      {includeWorkspaceContext ? "已启用" : "未启用"}
                    </span>
                  </div>
                  {/* Conversation History */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-secondary)]">对话历史</span>
                    <span className="text-[11px] font-medium text-[var(--text-primary)]">
                      {includeHistoryContext ? "最近 20 条" : "未启用"}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Knowledge Vault Reference Picker */}
        {activeConversationId && (
          <div className="relative" ref={vaultPickerRef}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleVaultContext}
              className="h-7 text-xs gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="知识库引用"
            >
              <FolderOpen size={13} />
              <span className="hidden sm:inline">
                {selectedVaultItemIds.length > 0
                  ? `已引用 ${selectedVaultItemIds.length} 项`
                  : "知识库引用"}
              </span>
            </Button>
            {vaultPickerOpen && (
              <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-[var(--content-border)] rounded-lg shadow-lg z-50">
                {/* Header */}
                <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--content-border)]">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    知识库引用
                  </span>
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
                {/* Item list */}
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
                {/* Footer hint */}
                <div className="px-3 py-1.5 border-t border-[var(--content-border)] text-[10px] text-[var(--text-secondary)]">
                  最多选择 5 项 · 已选 {selectedVaultItemIds.length}/5
                </div>
              </div>
            )}
          </div>
        )}

        {/* Phase 2-D-4: Export Button */}
        {activeConversationId && messagesCount > 0 && (
          <div className="relative" ref={exportMenuRef}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onExportMenuToggle}
              disabled={exporting}
              className="h-7 text-xs gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="导出对话"
            >
              <Download size={13} />
              <span className="hidden sm:inline">导出</span>
            </Button>
            {exportMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-[var(--content-border)] rounded-lg shadow-lg z-50 py-1">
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

      {/* Sprint 3: Bookmarked Messages Panel */}
      {bookmarkPanelOpen && (
        <div className="absolute right-4 top-12 w-80 bg-white border border-[var(--content-border)] rounded-lg shadow-xl z-50">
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
    </header>
  );
}