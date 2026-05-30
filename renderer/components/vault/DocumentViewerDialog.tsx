import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Copy, Search, X } from "lucide-react";
import { cn } from "../../lib/utils";

/**
 * DocumentViewerDialog — fullscreen read-only viewer for extracted document text.
 *
 * Reusable: accepts any text content with a title + filename label.
 * Suitable for PDFs, DOCX, PPTX, TXT, MD, XLSX extraction results,
 * AI reports, and saved conversations.
 *
 * Features:
 * - In-document search with match counter and prev/next navigation
 * - Scroll to active match
 * - Copy selected text (native selection)
 * - Keyboard: Escape → close, Ctrl/Cmd+F → focus search
 * - Read-only (no editing)
 */
export function DocumentViewerDialog({
  open,
  title,
  filename,
  content,
  onClose,
}: {
  open: boolean;
  title: string;
  filename?: string;
  content: string;
  onClose: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [copyFeedback, setCopyFeedback] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setSearchQuery("");
      setActiveMatchIdx(0);
      // Delay focus so the element is mounted
      const t = setTimeout(() => searchInputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Reset active match when query changes
  useEffect(() => {
    setActiveMatchIdx(0);
  }, [searchQuery]);

  // Global keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "f") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === "Enter" && document.activeElement === searchInputRef.current) {
        e.preventDefault();
        if (e.shiftKey) {
          setActiveMatchIdx((i) => (i - 1 + matchCount) % Math.max(matchCount, 1));
        } else {
          setActiveMatchIdx((i) => (i + 1) % Math.max(matchCount, 1));
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose]);

  // Count matches
  const matchCount = useMemo(() => {
    if (!searchQuery.trim()) return 0;
    const escaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return (content.match(new RegExp(escaped, "gi")) ?? []).length;
  }, [content, searchQuery]);

  // Scroll to active match whenever it changes
  useEffect(() => {
    if (matchCount === 0 || !scrollRef.current) return;
    const el = scrollRef.current.querySelector(`[data-match-idx="${activeMatchIdx}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeMatchIdx, matchCount]);

  // Build rendered content with highlighted matches
  const renderedContent = useMemo(() => {
    if (!searchQuery.trim() || matchCount === 0) {
      return <>{content}</>;
    }
    const escaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escaped})`, "gi");
    const parts = content.split(regex);
    let matchCounter = 0;
    return (
      <>
        {parts.map((part, i) => {
          if (i % 2 === 1) {
            const idx = matchCounter++;
            const isActive = idx === activeMatchIdx;
            return (
              <mark
                key={i}
                data-match-idx={String(idx)}
                className={cn(
                  "rounded-sm px-[1px]",
                  isActive
                    ? "bg-orange-400 text-white"
                    : "bg-yellow-200 text-zinc-900"
                )}
              >
                {part}
              </mark>
            );
          }
          return <span key={i}>{part}</span>;
        })}
      </>
    );
  }, [content, searchQuery, activeMatchIdx, matchCount]);

  const goNext = useCallback(() => {
    setActiveMatchIdx((i) => (i + 1) % Math.max(matchCount, 1));
  }, [matchCount]);

  const goPrev = useCallback(() => {
    setActiveMatchIdx((i) => (i - 1 + Math.max(matchCount, 1)) % Math.max(matchCount, 1));
  }, [matchCount]);

  const handleCopyFull = useCallback(() => {
    navigator.clipboard.writeText(content).then(() => {
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    }).catch(console.error);
  }, [content]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white"
      role="dialog"
      aria-label={title}
      aria-modal="true"
    >
      {/* ── Header ── */}
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-5 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
          {filename && (
            <p className="mt-0.5 truncate text-[11px] text-zinc-400">{filename}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Search bar */}
          <div className="flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5">
            <Search size={12} className="shrink-0 text-zinc-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="在文档中搜索…"
              className="w-44 bg-transparent text-xs text-zinc-700 placeholder:text-zinc-400 outline-none"
              aria-label="搜索文档内容"
            />
            {searchQuery.trim() !== "" && (
              <span className="min-w-[36px] text-right text-[10px] text-zinc-400">
                {matchCount === 0
                  ? "无结果"
                  : `${activeMatchIdx + 1}/${matchCount}`}
              </span>
            )}
            {matchCount > 0 && (
              <div className="flex items-center gap-0.5 ml-0.5">
                <button
                  type="button"
                  onClick={goPrev}
                  className="flex h-5 w-5 items-center justify-center rounded text-zinc-500 hover:bg-zinc-200 bg-transparent border-none p-0 cursor-pointer"
                  aria-label="上一个匹配"
                >
                  <ChevronUp size={12} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="flex h-5 w-5 items-center justify-center rounded text-zinc-500 hover:bg-zinc-200 bg-transparent border-none p-0 cursor-pointer"
                  aria-label="下一个匹配"
                >
                  <ChevronDown size={12} />
                </button>
              </div>
            )}
          </div>

          {/* Copy full text */}
          <button
            type="button"
            onClick={handleCopyFull}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs bg-transparent border-none cursor-pointer transition-colors",
              copyFeedback
                ? "text-emerald-600 bg-emerald-50"
                : "text-zinc-500 hover:bg-zinc-100"
            )}
            aria-label="复制全文"
          >
            <Copy size={12} />
            {copyFeedback ? "已复制全文" : "复制全文"}
          </button>

          {/* Close */}
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 bg-transparent border-none cursor-pointer"
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* ── Content ── */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto px-8 py-6"
      >
        <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-zinc-700 select-text">
          {renderedContent}
        </pre>
      </div>

      {/* ── Footer ── */}
      <div className="flex shrink-0 items-center justify-between border-t border-zinc-100 px-5 py-2 text-[10px] text-zinc-400">
        <span>{content.length.toLocaleString("zh-CN")} 个字符</span>
        <span>Esc 关闭 · Ctrl+F 搜索 · Enter 跳转下一个</span>
      </div>
    </div>
  );
}
