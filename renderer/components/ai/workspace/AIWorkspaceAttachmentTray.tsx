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
    <div className="flex flex-wrap gap-2 px-4 pb-2">
      {attachments.map((att, idx) => {
        const statusBadge = getStatusBadge(att.status, att.error);
        const hasThumbnail =
          att.category === "image" && att.base64Data && att.mimeType;

        return (
          <div
            key={idx}
            className="flex items-start gap-2 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-2.5 py-1.5 text-xs text-[var(--sidebar-text)] max-w-[220px]"
          >
            {/* Image thumbnail */}
            {hasThumbnail && (
              <img
                src={`data:${att.mimeType};base64,${att.base64Data}`}
                alt={att.name}
                className="w-12 h-12 rounded object-cover shrink-0"
              />
            )}

            <div className="flex-1 min-w-0">
              {/* File info row */}
              <div className="flex items-center gap-1.5">
                <span className="shrink-0">{getCategoryIcon(att.category)}</span>
                <span className="max-w-[100px] truncate font-medium">
                  {att.name}
                </span>
                {att.sizeBytes != null && (
                  <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                    {formatFileSize(att.sizeBytes)}
                  </span>
                )}
              </div>

              {/* Status badge */}
              {statusBadge && (
                <div className={`mt-0.5 text-[10px] ${statusBadge.className}`}>
                  {statusBadge.text}
                </div>
              )}

              {/* Error message */}
              {att.error && att.status !== "failed" && (
                <div className="mt-0.5 text-[10px] text-red-500 truncate">
                  {att.error}
                </div>
              )}
            </div>

            {/* Remove button */}
            <button
              type="button"
              onClick={() => onRemove(idx)}
              className="shrink-0 text-[var(--text-secondary)] hover:text-red-500 mt-0.5"
            >
              <X size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
}