/**
 * Schema initialization and safe migrations for AI Conversation Repository.
 * Extracted from aiConversationRepository.ts — do NOT import AIConversationRepository class.
 *
 * All functions accept narrow parameters: db, query function.
 * No SQL statements are changed.
 */

import type { Database, SqlValue } from "sql.js";
import { createAttachmentsTable } from "./aiConversationRepositoryAttachments";

export function initializeSchema(db: Database): void {
  // Conversations table
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_conversations (
      id TEXT PRIMARY KEY,
      workspaceId INTEGER,
      title TEXT NOT NULL DEFAULT '新对话',
      model TEXT NOT NULL DEFAULT 'deepseek-chat',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      lastOpenedAt TEXT NOT NULL,
      isPinned INTEGER NOT NULL DEFAULT 0
    )
  `);

  // Messages table (child of conversations)
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_conversation_messages (
      id TEXT PRIMARY KEY,
      conversationId TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL,
      FOREIGN KEY (conversationId) REFERENCES ai_conversations(id) ON DELETE CASCADE
    )
  `);

  // Indexes for performance
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_conv_workspace
      ON ai_conversations(workspaceId)
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_conv_lastOpened
      ON ai_conversations(lastOpenedAt)
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_msg_conversation
      ON ai_conversation_messages(conversationId)
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_msg_createdAt
      ON ai_conversation_messages(createdAt)
  `);

  // Phase AI-Chat-Enhanced Sprint 1: file attachments table
  createAttachmentsTable(db);
}

/**
 * Run safe ALTER TABLE migrations for Phase 2-D-2 columns.
 * Uses IF NOT EXISTS pattern via PRAGMA table_info, so existing databases
 * continue to work and no data is lost.
 */
export function runSafeMigrations(
  db: Database,
  queryFn: (sql: string, params?: SqlValue[]) => Array<{ name: string }>
): void {
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversation_messages",
    "promptTokens",
    "INTEGER NULL"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversation_messages",
    "completionTokens",
    "INTEGER NULL"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversation_messages",
    "totalTokens",
    "INTEGER NULL"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversation_messages",
    "estimatedCostUsd",
    "REAL NULL"
  );

  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversations",
    "totalPromptTokens",
    "INTEGER NOT NULL DEFAULT 0"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversations",
    "totalCompletionTokens",
    "INTEGER NOT NULL DEFAULT 0"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversations",
    "totalTokens",
    "INTEGER NOT NULL DEFAULT 0"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversations",
    "totalCostUsd",
    "REAL NOT NULL DEFAULT 0"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversations",
    "isPinned",
    "INTEGER NOT NULL DEFAULT 0"
  );
  // Phase AI-Chat-Enhanced Sprint 3: Message bookmark / pin
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversation_messages",
    "isBookmarked",
    "INTEGER NOT NULL DEFAULT 0"
  );
  addColumnIfNotExists(
    db,
    queryFn,
    "ai_conversation_messages",
    "isPinned",
    "INTEGER NOT NULL DEFAULT 0"
  );
}

/**
 * Add a column only if it does not already exist.
 * Uses PRAGMA table_info to check.
 */
function addColumnIfNotExists(
  db: Database,
  queryFn: (sql: string, params?: SqlValue[]) => Array<{ name: string }>,
  table: string,
  column: string,
  definition: string
): void {
  const columns = queryFn(`PRAGMA table_info(${table})`, []);
  const exists = columns.some((c) => c.name === column);
  if (!exists) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}