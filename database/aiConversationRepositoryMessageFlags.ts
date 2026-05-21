/**
 * Message bookmark and pin helpers for AI Conversation Repository.
 * Phase AI-Chat-Enhanced Sprint 3.
 *
 * Accept narrow parameters: db, persist callback.
 * All write functions call persist after the UPDATE.
 */

import type { Database } from "sql.js";
import type { AIConversationMessage } from "../shared/types";
import type { MessageRow } from "./aiConversationRepositoryTypes";
import { rowToMessage } from "./aiConversationRepositoryMappers";

/**
 * Bookmark a message (set isBookmarked = 1).
 */
export function bookmarkMessage(
  db: Database,
  persist: () => Promise<void>,
  messageId: string
): void {
  db.run(
    "UPDATE ai_conversation_messages SET isBookmarked = 1 WHERE id = ?",
    [messageId]
  );
  void persist();
}

/**
 * Remove bookmark from a message (set isBookmarked = 0).
 */
export function unbookmarkMessage(
  db: Database,
  persist: () => Promise<void>,
  messageId: string
): void {
  db.run(
    "UPDATE ai_conversation_messages SET isBookmarked = 0 WHERE id = ?",
    [messageId]
  );
  void persist();
}

/**
 * Pin a message (set isPinned = 1).
 */
export function pinMessage(
  db: Database,
  persist: () => Promise<void>,
  messageId: string
): void {
  db.run(
    "UPDATE ai_conversation_messages SET isPinned = 1 WHERE id = ?",
    [messageId]
  );
  void persist();
}

/**
 * Unpin a message (set isPinned = 0).
 */
export function unpinMessage(
  db: Database,
  persist: () => Promise<void>,
  messageId: string
): void {
  db.run(
    "UPDATE ai_conversation_messages SET isPinned = 0 WHERE id = ?",
    [messageId]
  );
  void persist();
}

/**
 * Get all bookmarked messages in a conversation.
 */
export function getBookmarkedMessages(
  db: Database,
  conversationId: string
): AIConversationMessage[] {
  const stmt = db.prepare(
    "SELECT * FROM ai_conversation_messages WHERE conversationId = ? AND isBookmarked = 1 ORDER BY createdAt ASC"
  );
  stmt.bind([conversationId]);
  const rows: MessageRow[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as unknown as MessageRow;
    rows.push(row);
  }
  stmt.free();
  return rows.map(rowToMessage);
}

/**
 * Get all pinned messages in a conversation.
 */
export function getPinnedMessages(
  db: Database,
  conversationId: string
): AIConversationMessage[] {
  const stmt = db.prepare(
    "SELECT * FROM ai_conversation_messages WHERE conversationId = ? AND isPinned = 1 ORDER BY createdAt ASC"
  );
  stmt.bind([conversationId]);
  const rows: MessageRow[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as unknown as MessageRow;
    rows.push(row);
  }
  stmt.free();
  return rows.map(rowToMessage);
}