import { File as FileIcon, X } from "lucide-react";
import type { Attachment } from "./types";

interface AIWorkspaceAttachmentTrayProps {
  attachments: Attachment[];
  onRemove: (index: number) => void;
}

/**
 * AIWorkspaceAttachmentTray
 * Horizontal row of attachment chips above the input area.
 * Pure display; no IPC, no internal state — onRemove is a callback prop.
 */
export function AIWorkspaceAttachmentTray({ attachments, onRemove }: AIWorkspaceAttachmentTrayProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 px-4 pb-2">
      {attachments.map((att, idx) => (
        <div
          key={idx}
          className="flex items-center gap-1.5 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-2.5 py-1.5 text-xs text-[var(--sidebar-text)]"
        >
          <FileIcon size={12} />
          <span className="max-w-[120px] truncate">{att.name}</span>
          <button
            type="button"
            onClick={() => onRemove(idx)}
            className="text-[var(--text-secondary)] hover:text-red-500 ml-0.5"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}