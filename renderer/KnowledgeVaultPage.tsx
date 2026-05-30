/**
 * KnowledgeVaultPage — Knowledge Base V2.
 *
 * Positioning: Long-term Knowledge and AI Memory
 * NOT file storage.
 *
 * V2 changes:
 * - Header now emphasizes knowledge, not storage
 * - Add dialog reorganized into "Knowledge" and "Import Sources"
 * - Empty state feels like a knowledge center, not a file browser
 * - Knowledge Type cards shown when list is empty
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Star,
  StickyNote,
  Tag,
  Trash2,
  X,
  MoreHorizontal
} from "lucide-react";
import type { VaultItem, VaultSearchResult, VaultSearchOptions } from "../shared/types";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { cn } from "./lib/utils";
import { ContentPreview } from "./components/vault/ContentPreview";
import { DocumentViewerDialog } from "./components/vault/DocumentViewerDialog";
import { ExpandedNoteEditor } from "./components/vault/ExpandedNoteEditor";
import { highlightText } from "./components/vault/highlightText";
import { MoreDropdown, MoreMenuItem } from "./components/vault/MoreDropdown";
import { NoteEditor } from "./components/vault/NoteEditor";
import { TagEditorDialog } from "./components/vault/TagEditorDialog";
import { AddItemDialog } from "./components/vault/AddItemDialog";
import { KnowledgeHomePanel } from "./components/vault/KnowledgeHomePanel";
import { formatDate, typeIcon, typeLabel, truncate } from "./components/vault/vaultUtils";

type TabType = "all" | VaultItem["type"];

export function KnowledgeVaultPage({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<TabType>("all");
  const [selectedItem, setSelectedItem] = useState<VaultItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addingItem, setAddingItem] = useState<string | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [showTagEditor, setShowTagEditor] = useState(false);
  const [searchResults, setSearchResults] = useState<VaultSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiExtractionSummary, setAiExtractionSummary] = useState<{
    summary: string;
    warnings: string[];
    canAnalyze: boolean;
    totalParts: number;
    supportedParts: number;
    skippedParts: number;
  } | null>(null);
  const [showAiDialog, setShowAiDialog] = useState(false);
  const [aiUserRequest, setAiUserRequest] = useState("");
  const [aiDialogError, setAiDialogError] = useState<string | null>(null);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [noteEditorTitle, setNoteEditorTitle] = useState("");
  const [noteEditorContent, setNoteEditorContent] = useState("");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [noteEditorMode, setNoteEditorMode] = useState<"create" | "edit">("create");
  const [expandedEditorOpen, setExpandedEditorOpen] = useState(false);
  const [expandedEditorTitle, setExpandedEditorTitle] = useState("");
  const [expandedEditorContent, setExpandedEditorContent] = useState("");
  const [showUrlDialog, setShowUrlDialog] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [urlInputError, setUrlInputError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  // ── Favorites & recently viewed (localStorage-backed) ────────────────────

  const [favoritedIds, setFavoritedIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem("kb_favorited_ids");
      return stored ? new Set(JSON.parse(stored) as string[]) : new Set<string>();
    } catch { return new Set<string>(); }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("kb_recently_viewed");
      return stored ? (JSON.parse(stored) as string[]) : [];
    } catch { return []; }
  });

  function toggleFavorite(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    setFavoritedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      try { localStorage.setItem("kb_favorited_ids", JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  }

  // ── Load ──────────────────────────────────────────────────────────────────

  async function loadItems() {
    setLoading(true);
    try {
      const vaultItems = await window.workspace.vaultList();
      setItems(vaultItems);
      // Re-sync selectedItem with the reloaded list to keep it from going stale
      setSelectedItem((prev) => {
        if (!prev) return null;
        const match = vaultItems.find((i) => i.id === prev.id);
        return match ?? null;
      });
      setSearchResults(null);
    } catch (err) {
      console.error("Failed to load vault items:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadItems(); }, []);

  // ── Derived display list ──────────────────────────────────────────────────
  // Single display pipeline: base items → type filter → tag filter → local keyword filter.
  //
  // When searchResults are active they take precedence over filteredItems.
  // However, if the user changes a filter (type tab or tag) while searchResults are
  // visible, we clear searchResults so the local filter pipeline updates immediately.
  // This avoids stale searchResults blocking filter changes.

  const filteredItems = useMemo(() => {
    let list = items;
    if (activeTab !== "all") list = list.filter((i) => i.type === activeTab);
    if (filterTag) list = list.filter((i) => i.tags.includes(filterTag));
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.extractedText.toLowerCase().includes(q) ||
          i.tags.some((t) => t.includes(q))
      );
    }
    return list;
  }, [items, activeTab, filterTag, query]);

  // ── Search ────────────────────────────────────────────────────────────────

  async function handleSearch() {
    if (!query.trim()) { setSearchResults(null); return; }
    setSearching(true);
    try {
      const opts: VaultSearchOptions = { query, limit: 20 };
      if (activeTab !== "all") opts.type = activeTab;
      if (filterTag) opts.tags = [filterTag];
      const results = await window.workspace.vaultSearch(opts);
      setSearchResults(results);
    } catch (err) {
      console.error("Vault search failed:", err);
    } finally {
      setSearching(false);
    }
  }

  // ── Select item ───────────────────────────────────────────────────────────

  function selectItem(item: VaultItem) {
    if (hasUnsavedChanges) {
      if (!window.confirm("有未保存的更改，确定要切换条目吗？")) return;
    }
    setSelectedItem(item);
    setAiResponse(null);
    setHasUnsavedChanges(false);
    setRecentlyViewedIds((prev) => {
      const next = [item.id, ...prev.filter((id) => id !== item.id)].slice(0, 20);
      try { localStorage.setItem("kb_recently_viewed", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  // ── Multi-select ──────────────────────────────────────────────────────────

  function toggleSelectItem(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function selectAllFiltered() {
    const ids = displayItems
      .map((entry) => ("item" in entry ? (entry as VaultSearchResult).item?.id : (entry as VaultItem).id))
      .filter(Boolean) as string[];
    setSelectedIds(new Set(ids));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  // ── Bulk delete ───────────────────────────────────────────────────────────

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    const confirmed = window.confirm(
      `确定要删除选中的 ${selectedIds.size} 个条目吗？此操作不可恢复。`
    );
    if (!confirmed) return;
    const ids = Array.from(selectedIds);
    for (const id of ids) {
      try {
        await window.workspace.vaultDelete(id);
      } catch (err) {
        console.error(`Delete ${id} failed:`, err);
      }
    }
    setItems((prev) => prev.filter((i) => !selectedIds.has(i.id)));
    if (selectedItem && selectedIds.has(selectedItem.id)) {
      setSelectedItem(null);
    }
    setSelectedIds(new Set());
  }

  // ── Tags ──────────────────────────────────────────────────────────────────

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    items.forEach((i) => i.tags.forEach((t) => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }, [items]);

  // ── Add operations ────────────────────────────────────────────────────────

  async function handleAddFile() {
    setAddingItem("file");
    setShowAddDialog(false);
    try {
      const paths = await window.workspace.pickFiles();
      if (!paths || paths.length === 0) { setAddingItem(null); return; }
      let imported = 0;
      let skipped = 0;
      const skippedExts: string[] = [];
      for (const filePath of paths) {
        const item = await window.workspace.vaultAddFile(filePath);
        if (item === null) {
          skipped++;
          const parts = filePath.split(".");
          const ext = parts.length > 1 ? parts.pop()! : "";
          if (ext) skippedExts.push(`.${ext}`);
        } else {
          imported++;
          setItems((prev) => [item, ...prev]);
        }
      }
      if (skipped > 0 && imported === 0) {
        const exts = [...new Set(skippedExts)].join("、");
        setToast(`不支持的文件类型，已跳过：${exts}`);
      } else if (skipped > 0) {
        setToast(`已导入 ${imported} 个文件，跳过 ${skipped} 个不支持的文件`);
      }
    } catch (err) {
      console.error("Add file failed:", err);
    } finally {
      setAddingItem(null);
    }
  }

  async function handleAddFolder() {
    setAddingItem("folder");
    setShowAddDialog(false);
    try {
      const folderPath = await window.workspace.pickFolder();
      if (!folderPath) { setAddingItem(null); return; }
      const result = await window.workspace.vaultAddFolder(folderPath);
      const { items: newItems, skippedCount, skippedNames } = result;
      if (newItems.length > 0) {
        setItems((prev) => [...newItems, ...prev]);
      }
      if (skippedCount > 0) {
        const exts = [...new Set(skippedNames.map((name: string) => {
          const parts = name.split(".");
          return parts.length > 1 ? `.${parts.pop()!}` : "";
        }).filter(Boolean))];
        const extSuffix = exts.length > 0 ? `：${exts.join("、")}` : "";
        setToast(`已导入 ${newItems.length} 个文件，跳过 ${skippedCount} 个不支持的文件${extSuffix}`);
      }
    } catch (err) {
      console.error("Add folder failed:", err);
    } finally {
      setAddingItem(null);
    }
  }

  function handleAddUrl() {
    setShowAddDialog(false);
    setUrlInput("");
    setUrlInputError(null);
    setShowUrlDialog(true);
  }

  async function handleSaveUrl() {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setUrlInputError("请输入有效的 URL");
      return;
    }
    // Normalize: if no protocol, prefix https://
    let normalized = trimmed;
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = "https://" + normalized;
    }
    // Basic URL validation
    try {
      new URL(normalized);
    } catch {
      setUrlInputError("请输入有效的 URL");
      return;
    }
    setAddingItem("url");
    setUrlInputError(null);
    try {
      const item = await window.workspace.vaultAddUrl(normalized);
      if (item) setItems((prev) => [item, ...prev]);
      setShowUrlDialog(false);
      setUrlInput("");
    } catch (err) {
      console.error("Add URL failed:", err);
      setUrlInputError("添加链接失败，请重试。");
    } finally {
      setAddingItem(null);
    }
  }

  function handleAddNote() {
    setShowAddDialog(false);
    setNoteEditorMode("create");
    setNoteEditorTitle("");
    setNoteEditorContent("");
    setNoteEditorOpen(true);
  }

  function handleEditNote(item: VaultItem) {
    setNoteEditorMode("edit");
    setNoteEditorTitle(item.title);
    setNoteEditorContent(item.extractedText);
    setHasUnsavedChanges(false);
    setNoteEditorOpen(true);
  }

  function handleExpandedEditNote(item: VaultItem) {
    setExpandedEditorTitle(item.title);
    setExpandedEditorContent(item.extractedText);
    setExpandedEditorOpen(true);
  }

  async function handleSaveNewNote(title: string, content: string) {
    try {
      const item = await window.workspace.vaultAddNote(title, content);
      if (item) {
        setItems((prev) => [item, ...prev]);
        setSelectedItem(item);
        setHasUnsavedChanges(false);
        setSaveError(null);
        setNoteEditorOpen(false);
      }
    } catch (err) {
      console.error("Save note failed:", err);
      setSaveError("笔记保存失败，请重试。");
      throw err;
    }
  }

  async function handleUpdateNote(id: string, title: string, content: string) {
    try {
      const updated = await window.workspace.vaultUpdateNote(id, title, content);
      setItems((prev) =>
        prev.map((i) =>
          i.id === id ? { ...i, title: updated.title, extractedText: updated.extractedText } : i
        )
      );
      if (selectedItem?.id === id) {
        setSelectedItem((prev) =>
          prev ? { ...prev, title: updated.title, extractedText: updated.extractedText } : null
        );
      }
      setHasUnsavedChanges(false);
      setSaveError(null);
      setNoteEditorOpen(false);
    } catch (err) {
      console.error("Update note failed:", err);
      setSaveError("笔记保存失败，请重试。");
      throw err;
    }
  }

  async function handleExpandedNoteSave(title: string, content: string) {
    if (selectedItem?.type !== "note") return;

    const noteId = selectedItem.id;

    try {
      const updated = await window.workspace.vaultUpdateNote(noteId, title, content);
      setItems((prev) =>
        prev.map((i) =>
          i.id === noteId ? { ...i, title: updated.title, extractedText: updated.extractedText } : i
        )
      );
      setSelectedItem((prev) =>
        prev?.id === noteId ? { ...prev, title: updated.title, extractedText: updated.extractedText } : prev
      );
      setHasUnsavedChanges(false);
      setSaveError(null);
      setExpandedEditorOpen(false);
    } catch (err) {
      console.error("Update note failed:", err);
      setSaveError("笔记保存失败，请重试。");
      throw err;
    }
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  async function handleDelete(item: VaultItem) {
    const confirmed = window.confirm(`确定要删除「${item.title}」吗？此操作不可恢复。`);
    if (!confirmed) return;
    try {
      await window.workspace.vaultDelete(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      if (selectedItem?.id === item.id) setSelectedItem(null);
    } catch (err) {
      console.error("Delete failed:", err);
    }
  }

  // ── Ask AI ────────────────────────────────────────────────────────────────

  const aiStreamCleanupRef = useRef<(() => void) | null>(null);
  const aiStreamIdRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      // Cleanup stream listener on unmount
      aiStreamCleanupRef.current?.();
    };
  }, []);

  async function handleAskAi(item: VaultItem) {
    setAiLoading(true);
    setAiResponse(null);
    setAiExtractionSummary(null);

    // Cleanup any previous stream listener
    aiStreamCleanupRef.current?.();

    try {
      const { streamId } = await window.workspace.vaultAskAiStream(item.id, aiUserRequest.trim() || undefined);
      aiStreamIdRef.current = streamId;

      // Listen for streaming chunks from the vault:askAiStream handler
      const cleanup = window.workspace.ai.onStreamChunk((chunk) => {
        if (chunk.streamId !== streamId) return;

        // Capture extraction summary metadata
        if ("extractionSummary" in chunk && chunk.extractionSummary) {
          setAiExtractionSummary(chunk.extractionSummary as any);
          return;
        }

        if (chunk.error) {
          setAiResponse(`错误：${chunk.error}`);
          setAiLoading(false);
          aiStreamIdRef.current = null;
          return;
        }

        if (chunk.done) {
          const finalContent = chunk.fullContent ?? "";
          setAiResponse(finalContent);
          setAiLoading(false);
          aiStreamIdRef.current = null;
        } else {
          setAiResponse((prev) => (prev ?? "") + (chunk.content ?? ""));
        }
      });
      aiStreamCleanupRef.current = cleanup;
    } catch (err) {
      setAiResponse(`错误：${err instanceof Error ? err.message : String(err)}`);
      setAiLoading(false);
    }
  }
  // ── AI Analysis Dialog ────────────────────────────────────────────────

  function handleAiDialogAnalyze() {
    if (!selectedItem) return;
    if (!aiUserRequest.trim()) {
      setAiDialogError("请输入分析需求");
      return;
    }
    setShowAiDialog(false);
    void handleAskAi(selectedItem);
  }

  // ── Tags save ─────────────────────────────────────────────────────────────

  async function handleSaveTags(tags: string[]): Promise<void> {
    if (!selectedItem) return;
    try {
      await window.workspace.vaultUpdate(selectedItem.id, { tags });
      const updated = { ...selectedItem, tags };
      setItems((prev) =>
        prev.map((i) => (i.id === updated.id ? updated : i))
      );
      setSelectedItem(updated);
    } catch (err) {
      console.error("Save tags failed:", err);
      // Rethrow so TagEditorDialog can catch and keep dialog open
      throw err;
    }
  }

  // ── Open URL ──────────────────────────────────────────────────────────────

  function openUrl(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // ── Counts ────────────────────────────────────────────────────────────────

  const counts = useMemo(() => {
    const c: Record<TabType, number> = { all: items.length, file: 0, url: 0, note: 0 };
    items.forEach((i) => { if (i.type in c) c[i.type as keyof typeof c]++; });
    return c;
  }, [items]);

  // ── Single display source ─────────────────────────────────────────────────
  // Prefer searchResults when active, otherwise fall through to local filters.
  // Whenever a filter changes (type tab, tag chip) we setSearchResults(null)
  // so the local filteredItems pipeline takes effect immediately.

  const displayItems: (VaultItem | VaultSearchResult)[] = searchResults ?? filteredItems;

  // ── Tag chip component (neutral, pill-style) ──────────────────────────

  function TagChip({
    tag,
    active,
    onClick,
    maxWidth,
    small,
  }: {
    tag: string;
    active?: boolean;
    onClick?: (e: React.MouseEvent) => void;
    maxWidth?: number;
    small?: boolean;
  }) {
    return (
      <button
        onClick={onClick}
        className={cn(
          "inline-flex items-center gap-0.5 rounded-full border font-medium transition-colors",
          small
            ? "px-1.5 py-px text-[9px] leading-none"
            : "px-2 py-0.5 text-[10px] leading-tight",
          active
            ? "border-zinc-400 bg-zinc-200 text-zinc-700"
            : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-700",
          maxWidth && `max-w-[${maxWidth}px]`
        )}
        style={maxWidth ? { maxWidth } : undefined}
        title={tag}
      >
        <span className={cn("truncate", maxWidth ? `max-w-[${maxWidth - 12}px]` : "")}
          style={maxWidth ? { maxWidth: maxWidth - 12, display: "inline-block" } : undefined}>
          {tag}
        </span>
      </button>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {/* ── Header ── */}
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-6 py-3.5">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-zinc-500">
            <ChevronRight size={15} className="rotate-180" />
          </Button>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-[#6b7280]">
            <BookOpen size={15} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">知识库</h2>
            <p className="text-[11px] text-zinc-400">存储一次，永久复用。</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => setShowAddDialog(true)} disabled={!!addingItem}>
            {addingItem ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            添加知识
          </Button>
        </div>
      </div>

      {filterTag && (
        <div className="flex shrink-0 items-center gap-2 border-b border-zinc-100 bg-zinc-50 px-3 py-2">
          <span className="text-[11px] font-medium text-zinc-500">筛选：</span>
          <TagChip tag={filterTag} active onClick={() => { setFilterTag(null); setSearchResults(null); }} small />
          <button
            onClick={() => { setFilterTag(null); setSearchResults(null); }}
            className="ml-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 transition-colors"
          >
            清除
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* ── Side panel ── */}
        <div className="flex w-[360px] shrink-0 flex-col border-r border-[var(--color-border)]/60">
          {/* Search */}
          <div className="flex items-center gap-2 border-b border-zinc-100 bg-zinc-50/50 px-3 py-2.5">
            <Search size={14} className="shrink-0 text-zinc-400" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setSearchResults(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") void handleSearch(); }}
              placeholder="搜索知识库 (Enter 检索)…"
              className="min-w-0 flex-1 border-0 bg-transparent text-xs text-zinc-700 outline-none placeholder:text-zinc-300"
            />
            {searching && <Loader2 size={13} className="animate-spin text-zinc-400" />}
            {query.trim() && !searching && (
              <button onClick={() => { setQuery(""); setSearchResults(null); }} className="text-zinc-300 hover:text-zinc-500">
                <X size={13} />
              </button>
            )}
          </div>

          {/* Type tabs */}
          <div className="flex gap-1 border-b border-zinc-100 px-3 py-2">
            {(["all", "file", "url", "note"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  // Clear search results so local filter pipeline takes effect immediately
                  setSearchResults(null);
                }}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                  activeTab === tab
                    ? "bg-zinc-100 text-zinc-900 shadow-sm"
                    : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700"
                )}
              >
                {tab === "all" ? "全部" : typeLabel(tab)}{" "}
                <span className="opacity-60">({counts[tab]})</span>
              </button>
            ))}
          </div>

          {/* Bulk action bar */}
          {selectedIds.size > 0 && (
            <div className="flex shrink-0 items-center gap-2 border-b border-zinc-100 bg-zinc-50 px-3 py-2">
              <span className="text-[11px] font-medium text-zinc-700">
                已选择 {selectedIds.size} 项
              </span>
              <div className="flex-1" />
              <Button variant="ghost" size="sm" onClick={selectAllFiltered} className="text-[10px]">
                全选当前列表
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSelection} className="text-[10px]">
                取消选择
              </Button>
              <Button variant="danger" size="sm" onClick={() => void handleBulkDelete()} className="text-[10px]">
                <Trash2 size={11} /> 删除选中
              </Button>
            </div>
          )}

          {/* Item list */}
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 size={18} className="animate-spin text-zinc-400" />
              </div>
            ) : displayItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-zinc-400 px-8">
                <BookOpen size={32} className="mb-4 text-zinc-200" />
                {items.length === 0 ? (
                  <>
                    <p className="font-medium text-zinc-500">暂无知识内容</p>
                    <p className="mt-1">点击右上角「添加知识」开始建立你的知识库</p>
                  </>
                ) : (
                  <>
                    <p className="font-medium text-zinc-500">无匹配结果</p>
                    <p className="mt-1">尝试不同的关键词，或清除筛选条件</p>
                  </>
                )}
              </div>
            ) : (
              <div className="grid gap-0.5 p-2">
                {searchResults && (
                  <p className="border-b border-zinc-50 px-3 py-2 text-[11px] text-zinc-400">
                    找到 {searchResults.length} 条结果
                  </p>
                )}
                {displayItems.map((entry) => {
                  const item = "item" in entry ? (entry as VaultSearchResult).item : entry as VaultItem;
                  const snippet = "snippet" in entry ? (entry as VaultSearchResult).snippet : "";
                  const score = "score" in entry ? (entry as VaultSearchResult).score : 0;
                  const isChecked = selectedIds.has(item.id);
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => selectItem(item)}
                      onKeyDown={(e) => { if (e.key === "Enter") selectItem(item); }}
                      className={cn(
                        "group flex w-full items-start gap-2 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer",
                        isSelected
                          ? "bg-zinc-100"
                          : "hover:bg-zinc-50"
                      )}
                    >
                      {/* Checkbox */}
                      <div
                        className="shrink-0 pt-0.5"
                        onClick={(e) => { e.stopPropagation(); toggleSelectItem(item.id); }}
                      >
                        <div
                          className={cn(
                            "flex h-[18px] w-[18px] items-center justify-center rounded border-2 transition-colors",
                            isChecked
                              ? "border-zinc-500 bg-zinc-500"
                              : "border-zinc-300 opacity-0 group-hover:opacity-100 hover:border-zinc-400"
                          )}
                        >
                          {isChecked && (
                            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                              <path d="M2 5l2 2 4-4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </div>
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="shrink-0 text-zinc-400">{typeIcon(item.type)}</span>
                          <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-zinc-900">
                            {query.trim() ? highlightText(item.title, query) : item.title}
                          </span>
                          {/* Star / favorite */}
                          <button
                            type="button"
                            aria-label={favoritedIds.has(item.id) ? "取消收藏" : "收藏"}
                            onClick={(e) => toggleFavorite(item.id, e)}
                            className={cn(
                              "shrink-0 flex h-5 w-5 items-center justify-center rounded bg-transparent border-none p-0 cursor-pointer transition-opacity",
                              favoritedIds.has(item.id)
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100"
                            )}
                          >
                            <Star
                              size={12}
                              className={
                                favoritedIds.has(item.id)
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-zinc-400 hover:text-amber-400"
                              }
                            />
                          </button>
                          {score > 0 && (
                            <span className="shrink-0 text-[10px] font-medium text-zinc-400">
                              {(score * 100).toFixed(0)}%
                            </span>
                          )}
                          <span className="shrink-0 flex items-center gap-1 text-[10px] text-zinc-400">
                            <Clock size={10} /> {formatDate(item.updatedAt)}
                          </span>
                        </div>
                        {(snippet || item.extractedText) && (
                          <p className="mt-1 truncate text-[11px] leading-relaxed text-zinc-400">
                            {query.trim()
                              ? highlightText(snippet || truncate(item.extractedText, 120), query)
                              : truncate(snippet || item.extractedText, 100)}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center gap-1.5">
                          {/* Type badge — distinct neutral style */}
                          <Badge
                            variant={item.type === "file" ? "file" : item.type === "url" ? "url" : "note"}
                            className="shrink-0"
                          >
                            {typeLabel(item.type)}
                          </Badge>
                          {/* User tags — chip style, max 2 +N */}
                          {item.tags.length > 0 && (
                            <div className="flex items-center gap-1 overflow-hidden">
                              {item.tags.slice(0, 2).map((tag) => (
                                <TagChip
                                  key={tag}
                                  tag={tag}
                                  active={filterTag === tag}
                                  onClick={(e) => { e.stopPropagation(); setFilterTag(filterTag === tag ? null : tag); setSearchResults(null); }}
                                  small
                                  maxWidth={80}
                                />
                              ))}
                              {item.tags.length > 2 && (
                                <span className="text-[9px] font-medium text-zinc-400 leading-none shrink-0">
                                  +{item.tags.length - 2}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Preview pane ── */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--message-area-bg)]">
          {selectedItem ? (
            <>
              {/* Preview header */}
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-zinc-400">{typeIcon(selectedItem.type, 16)}</span>
                  <h3 className="truncate text-sm font-semibold text-zinc-900">{selectedItem.title}</h3>
                  <Badge variant={selectedItem.type === "file" ? "file" : selectedItem.type === "url" ? "url" : "note"}>
                    {typeLabel(selectedItem.type)}
                  </Badge>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {/* Type-specific primary actions */}
                  {selectedItem.type === "url" && (
                    <Button variant="secondary" size="sm" onClick={() => openUrl(selectedItem.pathOrUrl)}>
                      <ExternalLink size={12} /> 打开
                    </Button>
                  )}
                  {selectedItem.type === "note" && (
                    <Button variant="ghost" size="sm" onClick={() => handleExpandedEditNote(selectedItem)}>
                      编辑
                    </Button>
                  )}

                  {/* AI Analysis — opens dialog to collect user intent */}
                  <Button variant="ghost" size="sm" onClick={() => { setShowAiDialog(true); setAiUserRequest(""); setAiDialogError(null); }} disabled={aiLoading} className="text-zinc-500">
                    {aiLoading ? <Loader2 size={12} className="animate-spin" /> : <MessageSquare size={12} />}
                    {aiLoading ? "分析中…" : "AI 分析"}
                  </Button>

                  {/* More menu — secondary actions */}
                  <MoreDropdown>
                    <MoreMenuItem onClick={() => setShowTagEditor(true)}>
                      <Tag size={12} /> 标签
                    </MoreMenuItem>
                    <MoreMenuItem variant="danger" onClick={() => void handleDelete(selectedItem)}>
                      <Trash2 size={12} /> 删除
                    </MoreMenuItem>
                  </MoreDropdown>
                </div>
              </div>

              {/* Preview body */}
              <div className="min-h-0 flex-1 overflow-auto bg-white">
                {/* Detail header tags — all tags, neutral style */}
                {selectedItem.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-50 px-5 py-2.5">
                    <Tag size={11} className="text-zinc-400 shrink-0" />
                    {selectedItem.tags.map((tag) => (
                      <TagChip
                        key={tag}
                        tag={tag}
                        active={filterTag === tag}
                        onClick={() => {
                          setFilterTag(filterTag === tag ? null : tag);
                          setSearchResults(null);
                        }}
                        small
                      />
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-4 border-b border-zinc-50 px-5 py-2 text-[10px] text-zinc-400">
                  <span className="flex items-center gap-1">
                    <Clock size={10} /> 更新于 {formatDate(selectedItem.updatedAt)}
                  </span>
                  {selectedItem.pathOrUrl && (
                    <span className="flex min-w-0 items-center gap-1 overflow-hidden">
                      {selectedItem.type === "file" ? <FileText size={10} className="shrink-0" /> : <Globe size={10} className="shrink-0" />}
                      <span className="truncate">{selectedItem.pathOrUrl}</span>
                    </span>
                  )}
                </div>

                <div className="p-5 break-words max-w-full overflow-x-hidden">
                  {selectedItem.extractedText ? (
                    <ContentPreview
                      text={selectedItem.extractedText}
                      query={query}
                      onViewFull={() => setViewerOpen(true)}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-zinc-400">
                      {selectedItem.type === "file" ? (
                        <><FileText size={24} className="mb-2 text-zinc-200" /><p>文件尚未解析</p><p className="mt-1">文件内容将在导入时自动解析</p></>
                      ) : selectedItem.type === "url" ? (
                        <><Globe size={24} className="mb-2 text-zinc-200" /><p>链接内容尚未保存</p><p className="mt-1">当前仅保存链接地址，可稍后打开访问</p></>
                      ) : (
                        <><StickyNote size={24} className="mb-2 text-zinc-200" /><p>笔记内容为空</p><p className="mt-1">点击「编辑」按钮添加笔记内容</p></>
                      )}
                    </div>
                  )}
                </div>

                {/* Extraction summary — shows what content was extracted and what was skipped */}
                {aiExtractionSummary && (
                  <div className="mx-5 mb-3 rounded-lg border border-zinc-200 bg-blue-50/50 p-3">
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600">
                      <FileText size={12} /> 内容提取状态
                    </div>
                    <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-600 font-sans">
                      {aiExtractionSummary.summary}
                    </pre>
                    {aiExtractionSummary.warnings.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {aiExtractionSummary.warnings.map((w, i) => (
                          <p key={i} className="text-[11px] leading-relaxed text-amber-600">{w}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {aiResponse && (
                  <div className="mx-5 mb-5 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600">
                      <MessageSquare size={12} /> AI 分析结果
                    </div>
                    <div className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">
                      {aiResponse.startsWith("错误：") ? <span className="text-red-500">{aiResponse}</span> : aiResponse}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <KnowledgeHomePanel
              items={items}
              favoritedIds={favoritedIds}
              recentlyViewedIds={recentlyViewedIds}
              onSelectItem={selectItem}
              onToggleFavorite={toggleFavorite}
            />
          )}
        </div>
      </div>

      {/* ── Full Content Viewer ── */}
      <DocumentViewerDialog
        open={viewerOpen}
        title="文件全文"
        filename={selectedItem?.title}
        content={selectedItem?.extractedText ?? ""}
        onClose={() => setViewerOpen(false)}
      />

      {/* ── Dialogs ── */}
      <AddItemDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        onAddFile={handleAddFile}
        onAddFolder={handleAddFolder}
        onAddUrl={handleAddUrl}
        onAddNote={handleAddNote}
      />

      <NoteEditor
        open={noteEditorOpen}
        mode={noteEditorMode}
        initialTitle={noteEditorTitle}
        initialContent={noteEditorContent}
        onSave={(title, content) => {
          setSaveError(null);
          if (noteEditorMode === "edit" && selectedItem?.type === "note") {
            return handleUpdateNote(selectedItem.id, title, content);
          } else {
            return handleSaveNewNote(title, content);
          }
        }}
        onClose={() => {
          setNoteEditorOpen(false);
          setHasUnsavedChanges(false);
          setSaveError(null);
          setNoteEditorMode("create");
        }}
      />

      <ExpandedNoteEditor
        open={expandedEditorOpen}
        title={expandedEditorTitle}
        content={expandedEditorContent}
        onSave={async (title, content) => {
          setSaveError(null);
          await handleExpandedNoteSave(title, content);
        }}
        onClose={() => {
          setExpandedEditorOpen(false);
        }}
      />

      {/* URL input dialog */}
      {showUrlDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45">
          <div
            className="flex w-[420px] flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="添加链接"
          >
            <h3 className="text-sm font-semibold text-zinc-900">添加链接</h3>
            <input
              autoFocus
              value={urlInput}
              onChange={(e) => { setUrlInput(e.target.value); setUrlInputError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") void handleSaveUrl(); }}
              placeholder="输入链接 URL（例如 https://example.com）"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-[var(--accent)]"
            />
            {urlInputError && (
              <p className="text-[11px] text-red-500">{urlInputError}</p>
            )}
            <p className="text-[10px] text-zinc-400">输入网页链接的 URL 和标题，保存后可快速访问。</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setShowUrlDialog(false); setUrlInputError(null); }}>
                取消
              </Button>
              <Button variant="primary" size="sm" onClick={() => void handleSaveUrl()} disabled={!!addingItem}>
                {addingItem === "url" ? <Loader2 size={13} className="animate-spin" /> : null}
                保存
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Save error toast */}
      {saveError && (
        <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-lg border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700 shadow-lg">
          <span>{saveError}</span>
          <button
            onClick={() => setSaveError(null)}
            className="ml-3 text-red-400 hover:text-red-600"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Import result toast — card-style surface matching AddItemDialog */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm text-zinc-700 shadow-lg">
          <span>{toast}</span>
          <button
            onClick={() => setToast(null)}
            className="ml-3 text-zinc-400 hover:text-zinc-600"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── AI Analysis Dialog ── */}
      {showAiDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45">
          <div
            className="flex w-[460px] flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="AI 分析"
          >
            <h3 className="text-sm font-semibold text-zinc-900">AI 分析</h3>
            <p className="text-[12px] text-zinc-500">你希望 AI 如何分析这份内容？</p>
            <textarea
              autoFocus
              value={aiUserRequest}
              onChange={(e) => { setAiUserRequest(e.target.value); setAiDialogError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleAiDialogAnalyze(); }}
              placeholder="例如：&#10;总结这份文档&#10;提取关键任务&#10;找出风险项&#10;生成项目周报&#10;分析项目进度"
              rows={4}
              className="w-full resize-none rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-400 placeholder:text-zinc-300"
            />
            {aiDialogError && (
              <p className="text-[11px] text-red-500">{aiDialogError}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowAiDialog(false)}>
                取消
              </Button>
              <Button variant="primary" size="sm" onClick={handleAiDialogAnalyze}>
                <MessageSquare size={12} /> 开始分析
              </Button>
            </div>
          </div>
        </div>
      )}

      <TagEditorDialog
        open={showTagEditor}
        tags={selectedItem?.tags ?? []}
        onSave={handleSaveTags}
        onClose={() => setShowTagEditor(false)}
      />
    </div>
  );
}