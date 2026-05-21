/**
 * File Attachments Repository — CRUD for file_attachments table.
 *
 * Phase AI-Chat-Enhanced Sprint 1: File upload foundation.
 * Stores metadata, parsed text, and base64 data for files attached
 * to AI conversation messages.
 */

import type { Database, SqlValue } from "sql.js";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FileAttachmentRow {
  id: string;
  conversationId: string;
  messageId: string | null;
  name: string;
  filePath: string | null;
  mimeType: string | null;
  extension: string | null;
  category: string;
  sizeBytes: number | null;
  parsedText: string | null;
  previewText: string | null;
  base64Data: string | null;
  status: string;
  error: string | null;
  createdAt: string;
}

export interface FileAttachmentInput {
  id: string;
  conversationId: string;
  messageId?: string | null;
  name: string;
  filePath?: string | null;
  mimeType?: string | null;
  extension?: string | null;
  category: string;
  sizeBytes?: number | null;
  parsedText?: string | null;
  previewText?: string | null;
  base64Data?: string | null;
  status?: string;
  error?: string | null;
  createdAt: string;
}

// ── Schema ────────────────────────────────────────────────────────────────────

/**
 * Create the file_attachments table (idempotent).
 */
export function createAttachmentsTable(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS file_attachments (
      id TEXT PRIMARY KEY,
      conversationId TEXT NOT NULL,
      messageId TEXT,
      name TEXT NOT NULL,
      filePath TEXT,
      mimeType TEXT,
      extension TEXT,
      category TEXT NOT NULL,
      sizeBytes INTEGER,
      parsedText TEXT,
      previewText TEXT,
      base64Data TEXT,
      status TEXT NOT NULL DEFAULT 'ready',
      error TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (conversationId)
        REFERENCES ai_conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (messageId)
        REFERENCES ai_conversation_messages(id) ON DELETE SET NULL
    )
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_file_attachments_conversationId
      ON file_attachments(conversationId)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_file_attachments_messageId
      ON file_attachments(messageId)
  `);
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

/**
 * Add a file attachment record.
 */
export function addAttachment(
  db: Database,
  attachment: FileAttachmentInput
): FileAttachmentRow {
  db.run(
    `INSERT INTO file_attachments
      (id, conversationId, messageId, name, filePath, mimeType, extension,
       category, sizeBytes, parsedText, previewText, base64Data, status, error, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      attachment.id,
      attachment.conversationId,
      attachment.messageId ?? null,
      attachment.name,
      attachment.filePath ?? null,
      attachment.mimeType ?? null,
      attachment.extension ?? null,
      attachment.category,
      attachment.sizeBytes ?? null,
      attachment.parsedText ?? null,
      attachment.previewText ?? null,
      attachment.base64Data ?? null,
      attachment.status ?? "ready",
      attachment.error ?? null,
      attachment.createdAt,
    ]
  );

  return {
    id: attachment.id,
    conversationId: attachment.conversationId,
    messageId: attachment.messageId ?? null,
    name: attachment.name,
    filePath: attachment.filePath ?? null,
    mimeType: attachment.mimeType ?? null,
    extension: attachment.extension ?? null,
    category: attachment.category,
    sizeBytes: attachment.sizeBytes ?? null,
    parsedText: attachment.parsedText ?? null,
    previewText: attachment.previewText ?? null,
    base64Data: attachment.base64Data ?? null,
    status: attachment.status ?? "ready",
    error: attachment.error ?? null,
    createdAt: attachment.createdAt,
  };
}

/**
 * List attachments for a conversation, optionally filtered by messageId.
 */
export function listAttachments(
  db: Database,
  queryFn: (sql: string, params?: SqlValue[]) => FileAttachmentRow[],
  conversationId: string,
  messageId?: string | null
): FileAttachmentRow[] {
  if (messageId) {
    return queryFn(
      "SELECT * FROM file_attachments WHERE conversationId = ? AND messageId = ? ORDER BY createdAt ASC",
      [conversationId, messageId]
    );
  }
  return queryFn(
    "SELECT * FROM file_attachments WHERE conversationId = ? ORDER BY createdAt ASC",
    [conversationId]
  );
}

/**
 * Delete a single attachment by ID.
 */
export function deleteAttachment(db: Database, id: string): void {
  db.run("DELETE FROM file_attachments WHERE id = ?", [id]);
}

/**
 * Delete all attachments for a specific message.
 */
export function deleteAttachmentsForMessage(db: Database, messageId: string): void {
  db.run("DELETE FROM file_attachments WHERE messageId = ?", [messageId]);
}

/**
 * Delete all attachments for a conversation.
 */
export function deleteAttachmentsForConversation(db: Database, conversationId: string): void {
  db.run("DELETE FROM file_attachments WHERE conversationId = ?", [conversationId]);
}