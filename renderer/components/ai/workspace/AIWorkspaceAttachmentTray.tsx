import {
  File,
  FileText,
  FileImage,
  FileSpreadsheet,
  FileType as FilePresentationIcon,
  AlertTriangle,
  X,
} from "lucide-react";
import type { Attachment } from "./types";

interface AIWorkspaceAttachmentTrayProps {
  attachments: Attachment[];
  onRemove: (index: number) => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatFileSize(bytes: number | undefined): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getCategoryIcon(category: Attachment["category"]) {
  switch (category) {
    case "image":
      return <FileImage size={14} />;
    case "text":
      return <FileText size={14} />;
    case "data":
      return <FileSpreadsheet size={14} />;
    case "pdf":
      return <FileText size={14} />;
    case "docx":
      return <File size={14} />;
    case "pptx":
      return <FilePresentationIcon size={14} />;
    case "unsupported":
      return <AlertTriangle size={14} />;
    default:
      return <File size={14} />;
  }
}

function getStatusBadge(
  status: Attachment["status"],
  error?: string
): { text: string; className: string } | null {
  switch (status) {
    case "ready":
      return null;
    case "parsing":
      return { text: "解析中...", className: "text-[var(--text-secondary)]" };
    case "failed":
      return { text: error ?? "解析失败", className: "text-red-500" };
    case "unsupported":
      return { text: "不支持的格式", className: "text-[#9ca3af]" };
    default:
      return null;
  }
}

/**
 * AIWorkspaceAttachmentTray
 * Horizontal row of enriched attachment chips above the input area.
 * Pure display; no IPC, no internal state — onRemove is a callback prop.
 */
export function AIWorkspaceAttachmentTray({
  attachments,
  onRemove,
}: AIWorkspaceAttachmentTrayProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 px-4 py-2">
      {attachments.map((att, idx) => {
        const statusBadge = getStatusBadge(att.status, att.error);

        return (
          <div
            key={idx}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sidebar-hover)] text-[var(--sidebar-text)] text-[11px] px-2.5 py-1 max-w-[200px]"
          >
            <span className="shrink-0 opacity-60">{getCategoryIcon(att.category)}</span>
            <span className="max-w-[100px] truncate">{att.name}</span>
            {att.sizeBytes != null && (
              <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                {formatFileSize(att.sizeBytes)}
              </span>
            )}
            {statusBadge && (
              <span className={`text-[10px] shrink-0 ${statusBadge.className}`}>
                {statusBadge.text}
              </span>
            )}
            <button
              type="button"
              onClick={() => onRemove(idx)}
              className="shrink-0 text-[var(--text-secondary)] hover:text-red-500 ml-0.5"
              aria-label={`移除 ${att.name}`}
            >
              <X size={11} />
            </button>
          </div>
        );
      })}
    </div>
  );
}