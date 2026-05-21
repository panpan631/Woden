/**
 * Row types for AI Conversation Repository.
 * Extracted from aiConversationRepository.ts — do NOT import AIConversationRepository class.
 */

export interface ConversationRow {
  id: string;
  workspaceId: number | null;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
  isPinned: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalCostUsd: number;
}

export interface MessageRow {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  createdAt: string;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  estimatedCostUsd: number | null;
  // Phase AI-Chat-Enhanced Sprint 3: Message bookmark / pin
  isBookmarked: number;
  isPinned: number;
}