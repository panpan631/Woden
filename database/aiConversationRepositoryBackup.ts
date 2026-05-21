/**
 * Backup restore helpers for AI Conversation Repository.
 * Extracted from aiConversationRepository.ts — do NOT import AIConversationRepository class.
 *
 * Accept narrow parameters: db, persist helper, normalizeWorkspaceId.
 * No SQL statements are changed.
 *
 * WARNING: The insert/delete/persist order inside upsertFromBackup()
 * must be preserved exactly:
 *   1. conversation upsert
 *   2. old message deletion
 *   3. message insertion loop
 *   4. persist()
 *
 * Do NOT reorder. Do NOT introduce new transaction abstractions.
 * Do NOT split the operation into multiple public calls.
 */

import type { Database } from "sql.js";
import { normalizeWorkspaceId } from "./aiConversationRepositoryMappers";

export async function upsertFromBackup(
  db: Database,
  persistFn: () => Promise<void>,
  conv: {
    conversation: {
      id: string;
      workspaceId: number | null;
      title: string;
      model: string;
      createdAt: string;
      updatedAt: string;
      lastOpenedAt: string;
      isPinned?: boolean | number | null;
      totalPromptTokens: number | null;
      totalCompletionTokens: number | null;
      totalTokens: number | null;
      totalCostUsd: number | null;
    };
    messages: {
      id: string;
      conversationId: string;
      role: string;
      content: string;
      createdAt: string;
      promptTokens: number | null;
      completionTokens: number | null;
      totalTokens: number | null;
      estimatedCostUsd: number | null;
    }[];
  }
): Promise<void> {
  const c = conv.conversation;
  const normalizedWsId = normalizeWorkspaceId(c.workspaceId);

  // 1. Insert or replace conversation
  db.run(
    `INSERT OR REPLACE INTO ai_conversations
      (id, workspaceId, title, model, createdAt, updatedAt, lastOpenedAt,
       isPinned, totalPromptTokens, totalCompletionTokens, totalTokens, totalCostUsd)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      c.id,
      normalizedWsId,
      c.title,
      c.model,
      c.createdAt,
      c.updatedAt,
      c.lastOpenedAt,
      c.isPinned ? 1 : 0,
      c.totalPromptTokens ?? 0,
      c.totalCompletionTokens ?? 0,
      c.totalTokens ?? 0,
      c.totalCostUsd ?? 0,
    ]
  );

  // 2. Delete any existing messages for this conversation
  db.run(
    "DELETE FROM ai_conversation_messages WHERE conversationId = ?",
    [c.id]
  );

  // 3. Insert all messages
  for (const msg of conv.messages) {
    db.run(
      `INSERT OR REPLACE INTO ai_conversation_messages
        (id, conversationId, role, content, createdAt,
         promptTokens, completionTokens, totalTokens, estimatedCostUsd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        msg.id,
        msg.conversationId,
        msg.role,
        msg.content,
        msg.createdAt,
        msg.promptTokens ?? null,
        msg.completionTokens ?? null,
        msg.totalTokens ?? null,
        msg.estimatedCostUsd ?? null,
      ]
    );
  }

  // 4. persist
  await persistFn();
}