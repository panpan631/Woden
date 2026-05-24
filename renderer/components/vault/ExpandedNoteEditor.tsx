import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";
import { ContextMenu } from "../ui/ContextMenu";
import type { ContextMenuItem } from "../ui/ContextMenu";
import { Maximize2, Minimize2, X, StickyNote } from "lucide-react";

/**
 * ExpandedNoteEditor — full-height overlay for editing long note content.
 *
 * Design decisions:
 * - Full-screen overlay (consistent with existing dialog backdrop style).
 * - Large scrollable textarea for long text editing.
 * - Title shown at top (editable).
 * - Provides 保存, 取消 actions.
 * - Ctrl/Cmd + S to save.
 * - 放大/还原 toggle for maximizing editor space.
 *
 * Safety:
 * - Has unsaved-changes tracking relative to initial values.
 * - Cancel/Close with unsaved changes triggers confirm dialog.
 * - Backdrop click does NOT close (only explicit Cancel/Save).
 */

// ── Size constants ───────────────────────────────────────────────────────
const DEFAULT_WIDTH = "85vw";
const DEFAULT_MAX_WIDTH = "1280px";
const DEFAULT_HEIGHT = "85vh";
const MAXIMIZED_WIDTH = "96vw";
const MAXIMIZED_MAX_WIDTH = "none";
const MAXIMIZED_HEIGHT = "92vh";

export function ExpandedNoteEditor({
  open,
  title: initialTitle,
  content: initialContent,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  content: string;
  onSave: (title: string, content: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [maximized, setMaximized] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const savingRef = useRef(false);

  // Sync state when dialog opens with new data
  useEffect(() => {
    if (open) {
      setTitle(initialTitle);
      setContent(initialContent);
      setMaximized(false);
    }
  }, [initialTitle, initialContent, open]);

  // Auto-focus title input when opened
  useEffect(() => {
    if (open) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => titleRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [open]);

  // Ctrl/Cmd + S to save
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (!savingRef.current) {
          savingRef.current = true;
          onSave(title, content);
          setTimeout(() => { savingRef.current = false; }, 500);
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, title, content, onSave]);

  // ── Context menu for textarea ─────────────────────────────────────────

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const handleTextareaContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const contextMenuItems: ContextMenuItem[] = [
    {
      label: "剪切",
      action: () => {
        const ta = textareaRef.current;
        if (ta) {
          const start = ta.selectionStart;
          const end = ta.selectionEnd;
          if (start !== null && end !== null && start !== end) {
            const selected = ta.value.slice(start, end);
            navigator.clipboard.writeText(selected).catch(console.error);
            setContent(ta.value.slice(0, start) + ta.value.slice(end));
          }
        }
      },
    },
    {
      label: "复制",
      action: () => {
        const ta = textareaRef.current;
        if (ta) {
          const start = ta.selectionStart;
          const end = ta.selectionEnd;
          if (start !== null && end !== null && start !== end) {
            navigator.clipboard.writeText(ta.value.slice(start, end)).catch(console.error);
          }
        }
      },
    },
    {
      label: "粘贴",
      action: () => {
        navigator.clipboard.readText().then((text) => {
          const ta = textareaRef.current;
          if (ta) {
            const start = ta.selectionStart ?? 0;
            const end = ta.selectionEnd ?? 0;
            const before = ta.value.slice(0, start);
            const after = ta.value.slice(end);
            setContent(before + text + after);
            // Restore cursor position after state update
            requestAnimationFrame(() => {
              const pos = start + text.length;
              ta.setSelectionRange(pos, pos);
              ta.focus();
            });
          }
        }).catch(() => {
          // Fallback for browsers that block clipboard read
          const ta = textareaRef.current;
          if (ta) {
            ta.focus();
            document.execCommand("paste");
          }
        });
      },
    },
    {
      label: "全选",
      action: () => {
        const ta = textareaRef.current;
        if (ta) {
          ta.focus();
          ta.select();
        }
      },
    },
  ];

  // Track unsaved changes relative to initial values
  const hasChanges = title !== initialTitle || content !== initialContent;

  function handleCancel() {
    if (hasChanges) {
      const confirmed = window.confirm("有未保存的更改，确定要放弃吗？");
      if (!confirmed) return;
    }
    onClose();
  }

  function toggleMaximized() {
    setMaximized((prev) => !prev);
  }

  if (!open) return null;

  return (
    // Backdrop — intentionally NO onClick to prevent accidental close
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-zinc-950/45 pt-6">
      <div
        className="flex flex-col rounded-xl border border-zinc-200 bg-white shadow-xl transition-all duration-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="展开编辑"
        style={{
          width: maximized ? MAXIMIZED_WIDTH : DEFAULT_WIDTH,
          maxWidth: maximized ? MAXIMIZED_MAX_WIDTH : DEFAULT_MAX_WIDTH,
          height: maximized ? MAXIMIZED_HEIGHT : DEFAULT_HEIGHT,
        }}
      >
        {/* ── Header ── */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <StickyNote size={16} className="text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-900">
              {maximized ? "展开编辑（放大）" : "展开编辑"}
            </h3>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleMaximized}
              className="text-zinc-400 hover:text-zinc-600"
              title={maximized ? "还原" : "放大"}
            >
              {maximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </Button>
            <Button variant="ghost" size="sm" onClick={handleCancel} className="text-zinc-400 hover:text-zinc-600">
              <X size={15} />
            </Button>
          </div>
        </div>

        {/* ── Title input ── */}
        <div className="shrink-0 px-5 pt-4 pb-2">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="笔记标题"
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-900 outline-none focus:border-zinc-400"
          />
        </div>

        {/* ── Content textarea (scrollable) ── */}
        <div className="min-h-0 flex-1 px-5 pb-2">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onContextMenu={handleTextareaContextMenu}
            placeholder="笔记内容（支持 Markdown 格式）…"
            className="h-full w-full resize-none rounded-lg border border-zinc-200 px-3 py-2.5 font-mono text-xs leading-relaxed text-zinc-700 outline-none focus:border-zinc-400"
            style={{ minHeight: maximized ? "40vh" : "300px" }}
          />
          {contextMenu && (
            <ContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              items={contextMenuItems}
              onClose={closeContextMenu}
            />
          )}
        </div>

        {/* ── Footer / actions ── */}
        <div className="flex shrink-0 items-center justify-between border-t border-zinc-100 px-5 py-3">
          <span className="text-[10px] text-zinc-400">
            按 Ctrl/Cmd + S 快速保存
            {hasChanges && <span className="ml-2 text-amber-500">有未保存的更改</span>}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleCancel}>
              取消
            </Button>
            <Button variant="primary" size="sm" onClick={() => onSave(title, content)}>
              保存
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}