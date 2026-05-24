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
import { ContextMenu } from "../../ui/ContextMenu";
import type { ContextMenuItem } from "../../ui/ContextMenu";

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
  /** Subtle one-line context hint rendered above the composer */
  contextHint?: string;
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
    contextHint,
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

  const contextMenuItems: ContextMenuItem[] = [
    {
      label: "剪切",
      action: () => handleContextAction("cut"),
      disabled: !hasSelection,
    },
    {
      label: "复制",
      action: () => handleContextAction("copy"),
      disabled: !hasSelection,
    },
    {
      label: "粘贴",
      action: () => handleContextAction("paste"),
      disabled: false,
    },
    {
      label: "全选",
      action: () => handleContextAction("selectAll"),
      disabled: !composerValue,
    },
  ];

  return (
    <>
      {/* Render context menu when active */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={closeContextMenu}
        />
      )}

    <div
      className={cn(
        "shrink-0 px-4 py-3 pb-5 transition-all",
        dragOver && "ring-2 ring-[var(--accent)] ring-inset rounded-lg"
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

      {/* Context hint — subtle one-line status above composer */}
      {contextHint && (
        <div className="text-[10px] text-[var(--text-muted)] text-center mb-2 max-w-4xl mx-auto">
          {contextHint}
        </div>
      )}

      {/* Centered composer container – GPT-style */}
      <div className="max-w-[760px] mx-auto">
        <div
          className={cn(
            "rounded-3xl border border-[var(--content-border)] bg-[var(--content-bg)] shadow-sm",
            dragOver && "ring-2 ring-[var(--accent)] ring-inset"
          )}
        >
          {/* Attachment bar */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-3 pt-3 pb-1">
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
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent border-none p-0 cursor-pointer"
                    title="移除附件"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input row */}
          <div className="flex items-end gap-2 px-3 py-2.5">
            <button
              type="button"
              onClick={onPickFiles}
              className="shrink-0 rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] transition-colors bg-transparent border-none cursor-pointer"
              title="添加附件"
            >
              <Paperclip size={16} />
            </button>
            <textarea
              ref={textareaRef}
              value={composerValue}
              onChange={(e) => onComposerChange(e.target.value)}
              onKeyDown={onKeyDown}
              onContextMenu={handleContextMenu}
              placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
              rows={1}
              className="flex-1 resize-none text-sm bg-transparent outline-none border-0 shadow-none appearance-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] min-h-[24px] max-h-[120px] py-0.5 focus:outline-none focus:ring-0 focus-visible:ring-0"
              style={{ fieldSizing: "content" }}
            />
            {streaming ? (
              <button
                type="button"
                onClick={onStopGeneration}
                className="shrink-0 rounded-lg bg-red-500 p-1.5 text-white hover:bg-red-600 transition-colors border-none cursor-pointer"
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
                className="shrink-0 rounded-lg p-1.5 transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] disabled:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:hover:bg-transparent border-none cursor-pointer bg-transparent"
                title="发送"
                aria-label="发送消息"
              >
                <Send size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}