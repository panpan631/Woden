/**
 * Skill Creation Conversation v0
 *
 * Multi-turn clarification loop for the Skill Center AI button flow.
 * Wraps simulateSkillCreationTurn to support multiple rounds of
 * clarification before reaching draft_ready.
 *
 * Pure protocol layer. No UI, no IPC, no DB, no real AI, no execution.
 */

import type { SkillCreationState, SkillIntent } from "./skillCreationState";
import type { ParseSkillIntentResult } from "./skillCreationParser";
import { simulateSkillCreationTurn } from "./skillCreationSimulation";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ConversationTurn {
  /** The user's message for this turn. */
  userMessage: string;
  /** The simulated AI response text (raw JSON string). */
  simulatedAiResponse: string;
  /** Result of parsing the AI response. */
  parseResult: ParseSkillIntentResult;
  /** The resulting phase after applying the turn. */
  resultingPhase: string;
}

export interface SkillCreationConversationState {
  /** The current phase in the state machine. */
  currentPhase: SkillCreationState["phase"];
  /** Ordered history of all turns. */
  conversationHistory: ConversationTurn[];
  /** The most recent successfully parsed intent. */
  latestIntent?: SkillIntent;
  /** How many clarification rounds have occurred (clarification_required phases). */
  clarificationCount: number;
  /** Whether the conversation has reached a terminal state (draft_ready or rejected). */
  isComplete: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildInitialConversationState(): SkillCreationConversationState {
  return {
    currentPhase: "idle",
    conversationHistory: [],
    clarificationCount: 0,
    isComplete: false,
  };
}

function computeClarificationCount(history: ConversationTurn[]): number {
  return history.filter(
    (turn) => turn.resultingPhase === "clarification_required"
  ).length;
}

function buildConversationFromStateAndTurn(
  previousConversation: SkillCreationConversationState,
  previousState: SkillCreationState,
  userMessage: string,
  simulatedAiResponse: string,
): SkillCreationConversationState {
  const result = simulateSkillCreationTurn({
    currentState: previousState,
    userMessage,
    simulatedAiResponse,
  });

  const turn: ConversationTurn = {
    userMessage,
    simulatedAiResponse,
    parseResult: result.parseResult,
    resultingPhase: result.nextState.phase,
  };

  const history = [...previousConversation.conversationHistory, turn];

  // Compute latestIntent: only update on successful parse
  const latestIntent =
    result.parseResult.success && result.parseResult.intent
      ? result.parseResult.intent
      : previousConversation.latestIntent;

  const isComplete =
    result.nextState.phase === "draft_ready" ||
    result.nextState.phase === "rejected";

  return {
    currentPhase: result.nextState.phase,
    conversationHistory: history,
    latestIntent,
    clarificationCount: computeClarificationCount(history),
    isComplete,
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Start a new Skill Creation conversation with the first user message
 * and simulated AI response.
 *
 * @param userMessage - The user's initial natural-language request.
 * @param simulatedAiResponse - The simulated AI response as a JSON string.
 * @returns A new SkillCreationConversationState.
 */
export function startSkillCreationConversation(
  userMessage: string,
  simulatedAiResponse: string
): SkillCreationConversationState {
  const initialState: SkillCreationState = { phase: "idle" };
  const initialConversation = buildInitialConversationState();

  return buildConversationFromStateAndTurn(
    initialConversation,
    initialState,
    userMessage,
    simulatedAiResponse,
  );
}

/**
 * Continue an existing Skill Creation conversation with a new user message
 * and simulated AI response.
 *
 * Rules:
 * - If the conversation is already complete (draft_ready or rejected), throws an error.
 * - The conversation state is advanced by one turn.
 * - clarificationCount increments when the resulting phase is clarification_required.
 * - latestIntent updates only on successful parse.
 *
 * @param existingConversation - The current conversation state.
 * @param userMessage - The user's follow-up message.
 * @param simulatedAiResponse - The simulated AI response as a JSON string.
 * @returns A new SkillCreationConversationState (immutable).
 * @throws {Error} If the conversation is already complete.
 */
export function continueSkillCreationConversation(
  existingConversation: SkillCreationConversationState,
  userMessage: string,
  simulatedAiResponse: string
): SkillCreationConversationState {
  if (existingConversation.isComplete) {
    throw new Error(
      "Cannot continue a completed Skill Creation conversation. " +
      `Current phase: ${existingConversation.currentPhase}`
    );
  }

  // Build the underlying state machine state from the conversation history
  // We need to reconstruct the SkillCreationState from the conversation
  const underlyingState = buildUnderlyingState(existingConversation);

  return buildConversationFromStateAndTurn(
    existingConversation,
    underlyingState,
    userMessage,
    simulatedAiResponse,
  );
}

/**
 * Reconstruct a SkillCreationState from a conversation state.
 * This is the inverse mapping: conversation → state machine state.
 * Needed because the conversation module keeps its own tracking format.
 */
function buildUnderlyingState(
  conversation: SkillCreationConversationState
): SkillCreationState {
  const lastTurn =
    conversation.conversationHistory.length > 0
      ? conversation.conversationHistory[conversation.conversationHistory.length - 1]
      : undefined;

  const state: SkillCreationState = {
    phase: conversation.currentPhase,
  };

  if (lastTurn) {
    state.userMessage = lastTurn.userMessage;
  }

  if (conversation.latestIntent) {
    state.lastIntent = conversation.latestIntent;
  }

  // If the last turn had a parse error, carry it forward
  if (lastTurn && !lastTurn.parseResult.success) {
    state.parseError = lastTurn.parseResult.error;
  }

  return state;
}