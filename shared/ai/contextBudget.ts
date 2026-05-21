/**
 * Context Budget Calculator
 *
 * Phase AI-Chat-Enhanced Sprint 1: File Upload Enhancement
 *
 * Estimates available budget for file attachments within a model's
 * context window, accounting for system prompt and conversation history.
 *
 * Rules:
 * - No Node.js, Electron, or React imports
 * - Pure functions only
 */

const TRUNCATION_NOTICE = "[Content truncated due to context limit]";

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