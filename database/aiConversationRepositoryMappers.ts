/**
 * Pure mapping functions for AI Conversation Repository.
 * Imports types from ./aiConversationRepositoryTypes and shared/types.ts only.
 * Do NOT import AIConversationRepository class.
 */

import type { AIConversation, AIConversationMessage } from "../shared/types";
import type { ConversationRow, MessageRow } from "./aiConversationRepositoryTypes";

export function rowToConversation(row: ConversationRow): AIConversation {
  return {
    id: row.id,
    workspaceId: row.workspaceId ?? null,
    title: row.title,
    model: row.model,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastOpenedAt: row.lastOpenedAt,
    isPinned: row.isPinned === 1,
    totalPromptTokens: row.totalPromptTokens,
    totalCompletionTokens: row.totalCompletionTokens,
    totalTokens: row.totalTokens,
    totalCostUsd: row.totalCostUsd,
  };
}

export function rowToMessage(row: MessageRow): AIConversationMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role as "user" | "assistant" | "system",
    content: row.content,
    createdAt: row.createdAt,
    promptTokens: row.promptTokens,
    completionTokens: row.completionTokens,
    totalTokens: row.totalTokens,
    estimatedCostUsd: row.estimatedCostUsd,
    isBookmarked: Boolean(row.isBookmarked),
    isPinned: Boolean(row.isPinned),
  };
}

/**
 * Normalize workspaceId sentinel values.
 * UI may pass -1 to mean "workspace-less" — convert to NULL.
 * Non-negative integers pass through unchanged.
 */
export function normalizeWorkspaceId(workspaceId: number | null): number | null {
  if (workspaceId === null || workspaceId === -1) return null;
  return workspaceId;
}