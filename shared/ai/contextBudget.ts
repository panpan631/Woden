/**
 * Context Budget Calculator
 *
 * Phase AI-Chat-Enhanced Sprint 1: File Upload Enhancement
 *
 * Estimates available budget for file attachments within a model's
 * context window, accounting for system prompt and conversation history.
 *
 * Phase Dynamic History Budget Step 1: Model-aware history trimming
 * Replaces hardcoded `slice(-20)` with token-budget-aware history selection.
 *
 * Rules:
 * - No Node.js, Electron, or React imports
 * - Pure functions only
 */

import type { AIMessage } from "./types";

const TRUNCATION_NOTICE = "[Content truncated due to context limit]";

/**
 * Rough token estimate: chars / 4.
 * Same approximation used in contextBuilder.ts.
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export interface ContextBudget {
  totalBudget: number;
  attachmentBudget: number;
  isOverBudget: boolean;
}

/**
 * Calculate how many characters of attachment content can fit
 * within the model's context window, after reserving space for
 * system prompt, conversation history, and model output.
 *
 * @param contextWindow - model's context window in tokens, or null
 * @param existingMessagesChars - total characters in existing messages
 * @param systemPromptChars - characters in the system prompt
 */
export function calculateContextBudget(
  contextWindow: number | null,
  existingMessagesChars: number,
  systemPromptChars: number
): ContextBudget {
  const effectiveWindow = contextWindow ?? 32000;
  const totalBudget = effectiveWindow;

  // Reserve 20% for model output
  const outputReserve = Math.floor(effectiveWindow * 0.2);

  // Reserve 30% for system prompt + conversation history
  const promptReserve = Math.floor(effectiveWindow * 0.3);

  // Remaining 50% available for attachments
  const attachmentTokenBudget = Math.max(
    0,
    effectiveWindow - outputReserve - promptReserve
  );

  // Convert tokens to characters (rough: tokens ≈ chars / 4)
  const attachmentBudget = attachmentTokenBudget * 4;

  const existingTokens = Math.ceil(
    (existingMessagesChars + systemPromptChars) / 4
  );
  const isOverBudget = existingTokens > promptReserve;

  return {
    totalBudget: totalBudget * 4, // in chars
    attachmentBudget,
    isOverBudget,
  };
}

/**
 * Truncate attachment content to fit within the character budget.
 * Appends a truncation notice if the content is cut.
 *
 * @param content - the full text content of an attachment
 * @param maxChars - maximum allowed characters
 */
export function truncateAttachmentContent(
  content: string,
  maxChars: number
): string {
  if (content.length <= maxChars) {
    return content;
  }

  const truncated = content.slice(0, maxChars);
  return truncated + "\n\n" + TRUNCATION_NOTICE;
}

/**
 * Build a model-aware history budget by selecting as many recent messages
 * as fit within the model's context window.
 *
 * Budget breakdown:
 *   - 15% reserved for model output (response)
 *   - System prompt (passed separately to provider as `system` role)
 *   - Current user message (including any attachment text)
 *   - Remainder allocated to recent conversation history
 *
 * Messages are consumed newest-first. If the budget can't even fit
 * one message pair, we force-include the last user+assistant pair
 * as a minimum guarantee.
 *
 * @param historyMessages - existing conversation messages (oldest → newest)
 * @param systemPrompt - the system prompt text (already assembled)
 * @param userContent - the current user message text, including attachments
 * @param contextWindow - model's context window in tokens, or null for fallback (32K)
 * @returns a suffix of historyMessages that fits within the budget
 */
export function buildHistoryBudget(
  historyMessages: AIMessage[],
  systemPrompt: string,
  userContent: string,
  contextWindow: number | null
): AIMessage[] {
  const window = contextWindow ?? 32000;

  // Reserve 15% for model's response
  const responseReserve = Math.floor(window * 0.15);

  // Tokens consumed by system prompt (sent separately by provider)
  const systemTokens = estimateTokens(systemPrompt);

  // Tokens consumed by the current user message (with attachments)
  const userTokens = estimateTokens(userContent);

  // Remaining budget available for conversation history
  const availableForHistory = window - responseReserve - systemTokens - userTokens;

  // Build from most recent backward
  const result: AIMessage[] = [];
  let accumulated = 0;

  for (let i = historyMessages.length - 1; i >= 0; i--) {
    const msgTokens = estimateTokens(historyMessages[i].content);
    if (accumulated + msgTokens <= availableForHistory) {
      result.unshift(historyMessages[i]);
      accumulated += msgTokens;
    } else {
      break; // older messages won't fit
    }
  }

  // Minimum guarantee: at least the last user+assistant pair when available
  if (result.length === 0 && historyMessages.length >= 2) {
    return historyMessages.slice(-2);
  }

  return result;
}