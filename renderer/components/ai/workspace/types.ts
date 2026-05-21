import type { AIConversation, AIConversationMessage } from "../../../../shared/types";

// ── Attachment ────────────────────────────────────────────────────────────────

export interface Attachment {
  id: string;
  name: string;
  path: string;
  mimeType?: string;
  extension?: string;
  category: "text" | "data" | "pdf" | "docx" | "pptx" | "image" | "unsupported";
  sizeBytes?: number;
  status: "ready" | "failed" | "unsupported" | "parsing";
  parsedText?: string;
  previewText?: string;
  base64Data?: string;
  error?: string;
}

// ── Conversation list item (view model combining conversation + messages) ─────

export interface ConversationListItem {
  conversation: AIConversation;
  messages: AIConversationMessage[];
}

// ── Export format ─────────────────────────────────────────────────────────────

export type ExportFormat = "md" | "txt" | "json";