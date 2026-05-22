/**
 * AIWorkspaceComposer — bottom input area for AI workspace.
 * Handles text input, file attachment display, stop/send buttons.
 * Pure presentational component. All state and handlers are passed as props.
 * No IPC, no internal state.
 */

import { Send, Square, Paperclip, X } from "lucide-react";
import { useRef, useCallback, useState, useEffect } from "react";
import { cn } from "../../../lib/utils";
import type { Attachment } from "./types";
import type { SlashCommand } from "./slash/slashCommands";
import { AIWorkspaceSlashMenu } from "./slash/AIWorkspaceSlashMenu";

interface AIWorkspaceComposerProps {
  streaming: boolean;
  sending: boolean;
  composerValue: string;
  attachments: Attachment[];
  dragOver: boolean;
  canAcceptImages: boolean;
  slashMenuOpen: boolean;
  slashCommands: SlashCommand[];
  activeSlashIndex: number;
  onSlashSelect: (id: string) => void;
  onComposerChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onStopGeneration: () => void;
  onSend: () => void;
  onPickFiles: () => void;
  onRemoveAttachment: (index: number) => void;
}

export function AIWorkspaceComposer(props: AIWorkspaceComposerProps) {
  const {
    streaming,
    sending,
    composerValue,
    attachments,
    dragOver,
    canAcceptImages,
    slashMenuOpen,
    slashCommands,
    activeSlashIndex,
    onSlashSelect,
    onComposerChange,
    onKeyDown,
    onStopGeneration,
    onSend,
    onPickFiles,
    onRemoveAttachment,
  } = props;

  const canSend = composerValue.trim().length > 0 || attachments.length > 0;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  // Close context menu on any click outside
  useEffect(() => {
    if (!contextMenu) return;
    const handler = () => closeContextMenu();
    window.addEventListener("click", handler);
    return () => window.removeEventListener("click", handler);
  }, [contextMenu, closeContextMenu]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const handleContextAction = useCallback(
    (action: "cut" | "copy" | "paste" | "selectAll") => {
      const el = textareaRef.current;
      if (!el) return;

      switch (action) {
        case "cut":
          navigator.clipboard.writeText(el.value.substring(el.selectionStart, el.selectionEnd));
          document.execCommand("delete");
          break;
        case "copy":
          navigator.clipboard.writeText(el.value.substring(el.selectionStart, el.selectionEnd));
          break;
        case "paste":
          navigator.clipboard.readText().then((text) => {
            if (text) {
              const start = el.selectionStart;
              const end = el.selectionEnd;
              const newVal = el.value.substring(0, start) + text + el.value.substring(end);
              onComposerChange(newVal);
              // Restore cursor position after React re-renders
              requestAnimationFrame(() => {
                const pos = start + text.length;
                el.setSelectionRange(pos, pos);
                el.focus();
              });
            }
          });
          break;
        case "selectAll":
          el.select();
          el.focus();
          break;
      }
      closeContextMenu();
    },
    [closeContextMenu, onComposerChange]
  );

  const hasSelection = typeof document !== "undefined"
    ? (() => {
        const el = textareaRef.current;
        return el ? el.selectionStart !== el.selectionEnd : false;
      })()
    : false;

  const contextMenuItems = [
    { label: "剪切", action: "cut" as const, disabled: !hasSelection },
    { label: "复制", action: "copy" as const, disabled: !hasSelection },
    { label: "粘贴", action: "paste" as const, disabled: false },
    { label: "全选", action: "selectAll" as const, disabled: !composerValue },
  ];

  return (
    <div
      className={cn(
        "border-t border-[var(--content-border)] bg-white px-4 py-3 shrink-0 transition-all relative",
        dragOver && "ring-2 ring-[var(--accent)] ring-inset bg-[var(--accent)]/5"
      )}
    >
      {/* Drag-over hint */}
      {dragOver && (
        <div className="mb-2 text-center text-xs text-[var(--accent)] font-medium">
          松开以上传文件
        </div>
      )}

      {/* Slash Command Menu */}
      <AIWorkspaceSlashMenu
        open={slashMenuOpen}
        commands={slashCommands}
        activeIndex={activeSlashIndex}
        onSelect={onSlashSelect}
      />

      {/* Attachment bar */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {attachments.map((a, i) => (
            <div
              key={`${a.name}-${i}`}
              className="flex items-center gap-1 bg-[var(--sidebar-active)] text-[var(--text-primary)] text-xs rounded px-2 py-1"
            >
              <Paperclip size={11} />
              <span className="max-w-[140px] truncate">{a.name}</span>
              <button
                type="button"
                onClick={() => onRemoveAttachment(i)}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                title="移除附件"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end gap-2 py-2">
        <button
          type="button"
          onClick={onPickFiles}
          className="shrink-0 rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] transition-colors"
          title="添加附件"
        >
          <Paperclip size={16} />
        </button>
        <textarea
          value={composerValue}
          onChange={(e) => onComposerChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
          rows={1}
          className="flex-1 resize-none text-sm bg-transparent outline-none border-0 shadow-none appearance-none text-[var(--text-primary)] placeholder:text-[#9ca3af] min-h-[24px] max-h-[120px] py-0.5 focus:outline-none focus:ring-0 focus-visible:ring-0"
          style={{ fieldSizing: "content" }}
        />
        {streaming ? (
          <button
            type="button"
            onClick={onStopGeneration}
            className="shrink-0 rounded-lg bg-red-500 p-1.5 text-white hover:bg-red-600 transition-colors"
            title="停止生成"
            aria-label="停止生成"
          >
            <Square size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend || sending}
            className="shrink-0 rounded-lg p-1.5 transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] disabled:text-[#d1d5db] disabled:cursor-not-allowed disabled:hover:bg-transparent"
            title="发送"
            aria-label="发送消息"
          >
            <Send size={16} />
          </button>
        )}
      </div>
    </div>
  );
}