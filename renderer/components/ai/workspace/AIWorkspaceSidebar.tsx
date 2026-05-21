/**
 * AIWorkspaceSidebar — conversation list sidebar for AI workspace.
 * Pure presentational component. All state and handlers are passed as props.
 * No IPC, no internal state.
 *
 * Phase AI-Chat-Enhanced Sprint 2: search input + search results rendering.
 */

import {
  MessageSquare,
  Plus,
  ChevronLeft,
  Pin,
  Search,
  X,
  Loader2,
  Hash,
} from "lucide-react";
import { Button } from "../../ui/button";
import { cn } from "../../../lib/utils";
import type { ConversationListItem, ExportFormat } from "./types";
import type { ConversationSearchResult } from "../../../../shared/types";
import { formatTime } from "./utils";

interface AIWorkspaceSidebarProps {
  sidebarOpen: boolean;
  loadingConversations: boolean;
  conversations: ConversationListItem[];
  pinnedConversations: ConversationListItem[];
  recentConversations: ConversationListItem[];
  activeConversationId: string | null;
  renamingId: string | null;
  renameValue: string;
  openConversationMenuId: string | null;
  conversationExportMenuId: string | null;
  exporting: boolean;
  searchQuery: string;
  searchResults: ConversationSearchResult[];
  isSearching: boolean;
  onSearchInput: (query: string) => void;
  onSearchResultClick: (convId: string) => void;
  onToggleSidebar: () => void;
  onNewConversation: () => void;
  onSwitchConversation: (convId: string) => void;
  onStartRename: (e: React.MouseEvent, convId: string, currentTitle: string) => void;
  onRenameValueChange: (value: string) => void;
  onRenameKeyDown: (e: React.KeyboardEvent, convId: string) => void;
  onConfirmRename: (convId: string) => void;
  onDeleteConfirm: (convId: string) => void;
  onTogglePin: (e: React.MouseEvent, convId: string, isPinned: boolean) => void;
  onOpenMenu: (convId: string) => void;
  onCloseConversationMenu: () => void;
  onExport: (format: ExportFormat, conversationId?: string) => void;
  renameInputRef: React.RefObject<HTMLInputElement | null>;
}

export function AIWorkspaceSidebar(props: AIWorkspaceSidebarProps) {
  const {
    sidebarOpen,
    loadingConversations,
    conversations,
    pinnedConversations,
    recentConversations,
    activeConversationId,
    renamingId,
    renameValue,
    openConversationMenuId,
    conversationExportMenuId,
    exporting,
    searchQuery,
    searchResults,
    isSearching,
    onSearchInput,
    onSearchResultClick,
    onToggleSidebar,
    onNewConversation,
    onSwitchConversation,
    onStartRename,
    onRenameValueChange,
    onRenameKeyDown,
    onConfirmRename,
    onDeleteConfirm,
    onTogglePin,
    onOpenMenu,
    onCloseConversationMenu,
    onExport,
    renameInputRef,
  } = props;

  const isSearchingActive = searchQuery.trim().length > 0;

  const renderConversationItem = (item: ConversationListItem) => {
    const conv = item.conversation;
    const isActive = conv.id === activeConversationId;

    return (
      <div
        key={conv.id}
        className={cn(
          "relative flex items-start gap-2 rounded-xl px-3 py-2 cursor-pointer transition-colors group",
          isActive
            ? "bg-[var(--sidebar-active)] text-[var(--text-primary)] shadow-none"
            : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
        )}
        onClick={() => onSwitchConversation(conv.id)}
      >
        {conv.isPinned && (
          <Pin size={11} className="shrink-0 mt-0.5 text-[var(--text-secondary)] opacity-60" />
        )}
        {!conv.isPinned && (
          <MessageSquare size={13} className="shrink-0 mt-0.5 opacity-60" />
        )}
        <div className="min-w-0 flex-1">
          {renamingId === conv.id ? (
            <input
              ref={renameInputRef}
              type="text"
              value={renameValue}
              onChange={(e) => onRenameValueChange(e.target.value)}
              onKeyDown={(e) => onRenameKeyDown(e, conv.id)}
              onBlur={() => onConfirmRename(conv.id)}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "w-full text-xs bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-1 py-0.5",
                "focus:outline-none focus:border-[var(--accent)]"
              )}
            />
          ) : (
            <>
              <p className="truncate text-xs font-medium leading-tight text-[var(--text-primary)]">
                {conv.title}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {formatTime(conv.updatedAt)}
                {conv.workspaceId === null && (
                  <span className="ml-1 text-[var(--text-secondary)] opacity-70">· 全局</span>
                )}
              </p>
            </>
          )}
        </div>
        {/* ··· button + dropdown menu */}
        <div className="relative overflow-visible">
          <button
            type="button"
            data-conv-btn={conv.id}
            onClick={(e) => {
              e.stopPropagation();
              openConversationMenuId === conv.id ? onCloseConversationMenu() : onOpenMenu(conv.id);
            }}
            className={cn(
              "h-7 w-7 flex items-center justify-center rounded-md text-[18px] font-bold leading-none text-[var(--text-secondary)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)]",
              isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            )}
            title="更多操作"
          >
            <span>···</span>
          </button>
          {openConversationMenuId === conv.id && (
            <div
              data-conv-menu={conv.id}
              className="absolute right-0 top-9 z-[9999] w-32 rounded-lg border border-[var(--content-border)] bg-[var(--content-bg)] p-1 shadow-xl"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseConversationMenu();
                  onStartRename(e, conv.id, conv.title);
                }}
                className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)]"
              >
                重命名
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseConversationMenu();
                  onTogglePin(e, conv.id, !conv.isPinned);
                }}
                className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)]"
              >
                {conv.isPinned ? "取消收藏" : "收藏"}
              </button>
              {conversationExportMenuId === conv.id && (
                <div className="border-t border-[var(--content-border)] mt-1 pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseConversationMenu();
                      onExport("md", conv.id);
                    }}
                    disabled={exporting}
                    className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] disabled:opacity-50"
                  >
                    Markdown
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseConversationMenu();
                      onExport("txt", conv.id);
                    }}
                    disabled={exporting}
                    className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] disabled:opacity-50"
                  >
                    纯文本
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseConversationMenu();
                      onExport("json", conv.id);
                    }}
                    disabled={exporting}
                    className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] disabled:opacity-50"
                  >
                    JSON
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseConversationMenu();
                  onDeleteConfirm(conv.id);
                }}
                className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
              >
                删除
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <aside
      className={cn(
        "flex flex-col border-r border-[var(--content-border)] bg-white transition-all duration-200 shrink-0",
        sidebarOpen ? "w-64" : "w-0 overflow-hidden"
      )}
    >
      {/* Sidebar Header */}
      <div className="flex items-center justify-between border-b border-[var(--content-border)] px-3 py-3">
        <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
          {"对话"}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleSidebar}
          className="h-6 w-6 p-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          title="收起侧栏"
        >
          <ChevronLeft size={14} />
        </Button>
      </div>

      {/* Search Input */}
      <div className="px-2 pt-1 pb-0">
        <div className="relative flex items-center">
          <Search size={13} className="absolute left-2.5 text-[var(--text-secondary)] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchInput(e.target.value)}
            placeholder="搜索对话..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg text-[var(--text-primary)] placeholder:text-[#9ca3af] focus:outline-none focus:border-[var(--accent)]"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => onSearchInput("")}
              className="absolute right-1.5 p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="清除搜索"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* New Conversation Button */}
      <div className="px-2 py-2">
        <Button
          variant="primary"
          size="sm"
          onClick={onNewConversation}
          className="w-full justify-start gap-1.5 text-xs"
        >
          <Plus size={13} />
          {"新建对话"}
        </Button>
      </div>

      {/* Conversation List / Search Results */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
        {isSearchingActive ? (
          /* ── Search results mode ── */
          <>
            {isSearching && (
              <div className="px-2 py-3 flex items-center justify-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Loader2 size={12} className="animate-spin" />
                <span>搜索中...</span>
              </div>
            )}
            {!isSearching && searchResults.length === 0 && (
              <div className="px-2 py-8 text-center">
                <Search size={20} className="mx-auto mb-2 text-[var(--text-secondary)] opacity-60" />
                <p className="text-xs text-[var(--text-secondary)]">无匹配结果</p>
              </div>
            )}
            {searchResults.map((result) => (
              <div
                key={result.conversationId}
                className="relative flex flex-col gap-0.5 rounded-xl px-3 py-2 cursor-pointer transition-colors text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)]"
                onClick={() => onSearchResultClick(result.conversationId)}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {result.isPinned ? (
                    <Pin size={11} className="shrink-0 text-[var(--text-secondary)] opacity-60" />
                  ) : (
                    <Hash size={13} className="shrink-0 opacity-60" />
                  )}
                  <span className="truncate text-xs font-medium leading-tight text-[var(--text-primary)]">
                    {result.title}
                  </span>
                  {result.matchCount > 0 && (
                    <span className="shrink-0 ml-auto text-[10px] font-medium text-[var(--text-secondary)] bg-[var(--content-border)] px-1.5 py-0.5 rounded-full">
                      {result.matchCount}
                    </span>
                  )}
                </div>
                {result.snippet && (
                  <p className="text-[11px] text-[var(--text-secondary)] truncate pl-5 pr-1 leading-tight">
                    {result.snippet}
                  </p>
                )}
              </div>
            ))}
          </>
        ) : loadingConversations && conversations.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <p className="text-xs text-[var(--text-secondary)]">{"加载中…"}</p>
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <MessageSquare size={20} className="mx-auto mb-2 text-[var(--text-secondary)] opacity-60" />
            <p className="text-xs text-[var(--text-secondary)]">{"暂无对话"}</p>
            <p className="text-[11px] text-[var(--text-secondary)] opacity-70 mt-1">
              {"点击上方按钮创建"}
            </p>
          </div>
        ) : (
          <>
            {pinnedConversations.length > 0 && (
              <>
                <p className="px-2 pb-1 pt-2 text-[10px] font-medium text-[var(--text-secondary)]">已收藏</p>
                {pinnedConversations.map(renderConversationItem)}
              </>
            )}
            {recentConversations.length > 0 && (
              <>
                <p className="px-2 pb-1 pt-2 text-[10px] font-medium text-[var(--text-secondary)]">最近</p>
                {recentConversations.map(renderConversationItem)}
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}