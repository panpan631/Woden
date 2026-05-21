import type { AIConversation, AIConversationMessage } from "../../../../shared/types";

// ── Attachment ────────────────────────────────────────────────────────────────

export interface Attachment {
  name: string;
  path: string;
  content: string;
}

// ── Conversation list item (view model combining conversation + messages) ─────

export interface ConversationListItem {
  conversation: AIConversation;
  messages: AIConversationMessage[];
}

// ── Export format ─────────────────────────────────────────────────────────────

export type ExportFormat = "md" | "txt" | "json";