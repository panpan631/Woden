/**
 * Usage aggregation helpers for AI Conversation Repository.
 * Extracted from aiConversationRepository.ts — do NOT import AIConversationRepository class.
 *
 * Accept narrow parameters: db, queryRows helper.
 * No SQL statements are changed.
 */

import type { Database } from "sql.js";
import type { ConversationUsageSummary, AIConversation } from "../shared/types";
import type { ConversationRow } from "./aiConversationRepositoryTypes";
import { rowToConversation } from "./aiConversationRepositoryMappers";

/**
 * Recalculate aggregate usage for a conversation from its messages.
 * Updates the ai_conversations row in-place.
 *
 * WARNING: called inside addMessage() and deleteMessage() —
 * preserve call order exactly.
 */
export function recalculateConversationUsage(
  db: Database,
  conversationId: string
): void {
  db.run(
    `UPDATE ai_conversations SET
      totalPromptTokens = (
        SELECT COALESCE(SUM(COALESCE(promptTokens, 0)), 0)
        FROM ai_conversation_messages
        WHERE conversationId = ?
      ),
      totalCompletionTokens = (
        SELECT COALESCE(SUM(COALESCE(completionTokens, 0)), 0)
        FROM ai_conversation_messages
        WHERE conversationId = ?
      ),
      totalTokens = (
        SELECT COALESCE(SUM(COALESCE(totalTokens, 0)), 0)
        FROM ai_conversation_messages
        WHERE conversationId = ?
      ),
      totalCostUsd = (
        SELECT COALESCE(SUM(COALESCE(estimatedCostUsd, 0)), 0)
        FROM ai_conversation_messages
        WHERE conversationId = ?
      )
     WHERE id = ?`,
    [
      conversationId,
      conversationId,
      conversationId,
      conversationId,
      conversationId,
    ]
  );
}

/**
 * Get aggregate usage summary for a conversation.
 */
export function getConversationUsage(
  db: Database,
  queryRows: <T extends object>(sql: string, params?: import("sql.js").SqlValue[]) => T[],
  conversationId: string
): ConversationUsageSummary {
  const rows = queryRows<ConversationRow>(
    "SELECT * FROM ai_conversations WHERE id = ?",
    [conversationId]
  );
  if (rows.length === 0) {
    return {
      totalPromptTokens: 0,
      totalCompletionTokens: 0,
      totalTokens: 0,
      totalCostUsd: 0,
    };
  }
  const conv: AIConversation = rowToConversation(rows[0]);
  return {
    totalPromptTokens: conv.totalPromptTokens,
    totalCompletionTokens: conv.totalCompletionTokens,
    totalTokens: conv.totalTokens,
    totalCostUsd: conv.totalCostUsd,
  };
}