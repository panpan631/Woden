import { buildSkillCreationPrompt } from "./skillCreationPrompt";
import {
  type SkillCreationState,
  advanceSkillCreationState,
} from "./skillCreationState";
import {
  type ParseSkillIntentResult,
  parseSkillIntentJson,
} from "./skillCreationParser";

export interface SkillCreationSimulationInput {
  currentState: SkillCreationState;
  userMessage: string;
  simulatedAiResponse: string;
}

export interface SkillCreationSimulationDebugSummary {
  accepted: boolean;
  reason: string;
  capabilityType?: string;
  riskLevel?: string;
  missingInfoCount: number;
}

export interface SkillCreationSimulationResult {
  prompt: string;
  parseResult: ParseSkillIntentResult;
  nextState: SkillCreationState;
  userVisibleMessage: string;
  debugSummary: SkillCreationSimulationDebugSummary;
}

function buildClarificationMessage(missingInfo: string[]): string {
  if (missingInfo.length === 0) {
    return "I need a bit more information before a SkillDraft can be prepared.";
  }

  return `I need a bit more information before a SkillDraft can be prepared. Please clarify: ${missingInfo.join(", ")}.`;
}

function buildDraftReadyMessage(): string {
  return "This request looks structured enough to prepare a SkillDraft next. Nothing has been generated or saved yet.";
}

function buildRejectedMessage(rejectionReason?: string): string {
  if (rejectionReason) {
    return `This request cannot move forward in Skill Creation yet: ${rejectionReason}`;
  }

  return "I couldn't understand the structured skill response well enough to continue. Please try again with a clearer request.";
}

export function simulateSkillCreationTurn(
  input: SkillCreationSimulationInput
): SkillCreationSimulationResult {
  const prompt = buildSkillCreationPrompt(input.userMessage);
  const parseResult = parseSkillIntentJson(input.simulatedAiResponse);
  const captureState = advanceSkillCreationState(input.currentState, {
    type: "user_message",
    text: input.userMessage,
  });

  if (!parseResult.success || !parseResult.intent) {
    return {
      prompt,
      parseResult,
      nextState: {
        phase: "rejected",
        userMessage: input.userMessage,
        parseError: parseResult.error,
      },
      userVisibleMessage: buildRejectedMessage(),
      debugSummary: {
        accepted: false,
        reason: "parse_failed",
        missingInfoCount: 0,
      },
    };
  }

  const nextState = advanceSkillCreationState(captureState, {
    type: "parsed_intent",
    intent: parseResult.intent,
  });

  let userVisibleMessage: string;
  let reason: string;
  let accepted = false;

  switch (nextState.phase) {
    case "draft_ready":
      accepted = true;
      reason = "draft_ready";
      userVisibleMessage = buildDraftReadyMessage();
      break;
    case "clarification_required":
      reason = "clarification_required";
      userVisibleMessage = buildClarificationMessage(parseResult.intent.missingInfo);
      break;
    case "rejected":
      reason = "intent_rejected";
      userVisibleMessage = buildRejectedMessage(parseResult.intent.rejectionReason);
      break;
    default:
      reason = nextState.phase;
      userVisibleMessage = "The request was captured, but more review is needed before preparing a SkillDraft.";
      break;
  }

  return {
    prompt,
    parseResult,
    nextState,
    userVisibleMessage,
    debugSummary: {
      accepted,
      reason,
      capabilityType: parseResult.intent.capabilityType,
      riskLevel: parseResult.intent.riskLevel,
      missingInfoCount: parseResult.intent.missingInfo.length,
    },
  };
}
