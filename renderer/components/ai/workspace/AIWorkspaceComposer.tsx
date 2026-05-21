/**
 * AIWorkspaceComposer — bottom input area for AI workspace.
 * Handles text input, file attachment display, stop/send buttons.
 * Pure presentational component. All state and handlers are passed as props.
 * No IPC, no internal state.
 */

import { Send, Square, Paperclip, X } from "lucide-react";
import { Button } from "../../ui/button";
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

  const busy = sending || streaming;
  const canSend = composerValue.trim().length > 0 || attachments.length > 0;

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
      <div className="flex items-end gap-2 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-[var(--accent)]/20 transition-colors">
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={onPickFiles}
            className="shrink-0 rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--sidebar-hover)] transition-colors"
            title="添加附件"
          >
            <Paperclip size={16} />
          </button>
          {!canAcceptImages && (
            <span className="text-[9px] text-[var(--text-secondary)] mt-0.5 leading-tight text-center">
              当前模型不支持图片
            </span>
          )}
        </div>
        <textarea
          value={composerValue}
          onChange={(e) => onComposerChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
          rows={1}
          className="flex-1 resize-none text-sm bg-transparent outline-none text-[var(--text-primary)] placeholder:text-[#9ca3af] min-h-[24px] max-h-[120px]"
          style={{ fieldSizing: "content" }}
        />
        {streaming ? (
          <button
            type="button"
            onClick={onStopGeneration}
            className="shrink-0 rounded-lg bg-red-500 p-1.5 text-white hover:bg-red-600 transition-colors"
            title="停止生成"
          >
            <Square size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend || sending}
            className="shrink-0 rounded-lg bg-[var(--button-primary-bg)] p-1.5 text-[var(--button-primary-text)] hover:bg-[#1f2937] disabled:bg-[#d1d5db] disabled:cursor-not-allowed transition-colors"
            title="发送"
          >
            <Send size={16} />
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[10px] text-[var(--text-secondary)] text-center">
        AI 回复仅供参考，请验证重要信息
      </p>
    </div>
  );
}