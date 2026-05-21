/**
 * Last-active helpers for AI Conversation Repository.
 * Extracted from aiConversationRepository.ts — do NOT import AIConversationRepository class.
 *
 * Accept narrow parameters: db, queryRows, persistDb.
 */

import type { Database, SqlValue } from "sql.js";
import type { AIConversation } from "../shared/types";
import type { ConversationRow } from "./aiConversationRepositoryTypes";
import { normalizeWorkspaceId, rowToConversation } from "./aiConversationRepositoryMappers";
import { persistDb } from "./aiConversationRepositoryInternals";

export function getLastActiveConversation(
  db: Database,
  queryRows: <T extends object>(sql: string, params?: SqlValue[]) => T[],
  workspaceId: number | null
): AIConversation | null {
  const normalizedWsId = normalizeWorkspaceId(workspaceId);
  let rows: ConversationRow[];
  if (normalizedWsId === null) {
    rows = queryRows<ConversationRow>(
      `SELECT * FROM ai_conversations
       WHERE workspaceId IS NULL
       ORDER BY lastOpenedAt DESC
       LIMIT 1`,
      []
    );
  } else {
    rows = queryRows<ConversationRow>(
      `SELECT * FROM ai_conversations
       WHERE workspaceId = ?
       ORDER BY lastOpenedAt DESC
       LIMIT 1`,
      [normalizedWsId]
    );
  }
  return rows.length > 0 ? rowToConversation(rows[0]) : null;
}

export async function touchConversation(
  db: Database,
  persistFn: typeof persistDb,
  dbPath: string | undefined,
  id: string
): Promise<void> {
  const now = new Date().toISOString();
  db.run(
    "UPDATE ai_conversations SET lastOpenedAt = ?, updatedAt = ? WHERE id = ?",
    [now, now, id]
  );
  await persistFn(db, dbPath);
}