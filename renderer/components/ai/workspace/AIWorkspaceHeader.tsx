/**
 * AIWorkspaceHeader — chat header bar for AI workspace.
 * Pure presentational component. All state and handlers are passed as props.
 * No IPC, no internal state.
 */

import {
  Bookmark,
  Bot,
  Check,
  ChevronRight,
  Download,
  FolderOpen,
  Loader2,
  SlidersHorizontal,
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
  } = props;

  const activeTitle = activeConversationId
    ? conversations.find((c) => c.conversation.id === activeConversationId)?.conversation.title ?? label
    : label;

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
        <div className="flex items-center gap-2">
          <Bot size={18} className="text-[var(--text-secondary)]" />
          <h1 className="text-sm font-semibold text-[var(--text-primary)]">
            {activeTitle}
          </h1>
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

        {/* Sprint 6: Context Toggle Menu */}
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
              <div className="absolute right-0 top-full mt-1 w-52 bg-white border border-[var(--content-border)] rounded-lg shadow-lg z-50 py-1">
                <button
                  type="button"
                  onClick={onToggleWorkspaceContext}
                  className="w-full flex items-center justify-between text-left px-3 py-2 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                >
                  <span>工作区信息</span>
                  {includeWorkspaceContext ? (
                    <Check size={14} className="text-[var(--accent)]" />
                  ) : (
                    <span className="w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onToggleVaultContext}
                  className="w-full flex items-center justify-between text-left px-3 py-2 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                >
                  <span>知识库引用</span>
                  {includeVaultContext ? (
                    <Check size={14} className="text-[var(--accent)]" />
                  ) : (
                    <span className="w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onToggleHistoryContext}
                  className="w-full flex items-center justify-between text-left px-3 py-2 text-xs text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                >
                  <span>对话历史</span>
                  {includeHistoryContext ? (
                    <Check size={14} className="text-[var(--accent)]" />
                  ) : (
                    <span className="w-3.5" />
                  )}
                </button>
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