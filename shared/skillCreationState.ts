/**
 * Skill Creation State Machine v0
 *
 * Pure protocol layer for the Skill Center AI button flow.
 * Defines states, transitions, and the SkillIntent type.
 *
 * No UI, no IPC, no DB, no execution — pure types + pure functions.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export type SkillCreationStateType =
  | "idle"
  | "intent_capture"
  | "clarification_required"
  | "draft_ready"
  | "rejected";

export type CapabilityType =
  | "file_workflow"
  | "data_processing"
  | "viewer"
  | "converter"
  | "network_lookup"
  | "unknown";

export type RiskLevel = "low" | "medium" | "high" | "unknown";

export interface SkillIntent {
  /** Always "create_skill" for this flow. */
  intentType: "create_skill";
  /** The user's original goal, extracted from natural language. */
  userGoal: string;
  /** A suggested name for the skill, if the AI can infer one. */
  proposedSkillName?: string;
  /** Optional domain hint (e.g. "CAD", "finance", "data"). */
  domain?: string;
  /** What kind of capability this skill would provide. */
  capabilityType: CapabilityType;
  /** How risky the skill seems (execution, permissions, etc.). */
  riskLevel: RiskLevel;
  /** Fields the AI knows are missing in order to build a complete draft. */
  missingInfo: string[];
  /** Whether the AI has enough info to proceed to SkillDraft. */
  canProceedToDraft: boolean;
  /** If the request is unsafe/illegal/out-of-scope, explain why. */
  rejectionReason?: string;
}

export interface SkillCreationState {
  /** The current state in the machine. */
  phase: SkillCreationStateType;
  /** The original user message that triggered creation. */
  userMessage?: string;
  /** The most recent parsed intent (may be partial). */
  lastIntent?: SkillIntent;
  /** Human-readable error from a parse failure. */
  parseError?: string;
}

// ── State transition ──────────────────────────────────────────────────────────

export type TransitionInput =
  | { type: "user_message"; text: string }
  | { type: "parsed_intent"; intent: SkillIntent }
  | { type: "parse_error"; error: string }
  | { type: "reset" };

/**
 * Advance the SkillCreationState machine according to pure rules.
 *
 * Rules:
 * - idle + user_message → intent_capture
 * - intent_capture + parsed_intent with missingInfo → clarification_required
 * - intent_capture + parsed_intent with canProceedToDraft=true → draft_ready
 * - intent_capture + parsed_intent with rejected intent → rejected
 * - intent_capture + parse_error → idle (reset for retry)
 * - clarification_required + parsed_intent with no missingInfo & canProceedToDraft → draft_ready
 * - clarification_required + parsed_intent with missingInfo → clarification_required (stays)
 * - clarification_required + parsed_intent rejected → rejected
 * - clarification_required + user_message → intent_capture (re‑capture)
 * - any + reset → idle
 * - draft_ready / rejected + user_message → intent_capture (start over)
 *
 * Returns a new state – never mutates the input.
 */
export function advanceSkillCreationState(
  current: SkillCreationState,
  input: TransitionInput
): SkillCreationState {
  // ── Reset always wins ─────────────────────────────────────────────────────
  if (input.type === "reset") {
    return { phase: "idle" };
  }

  switch (current.phase) {
    // ── idle ────────────────────────────────────────────────────────────────
    case "idle": {
      if (input.type === "user_message") {
        return {
          phase: "intent_capture",
          userMessage: input.text,
        };
      }
      // parsed_intent or parse_error while idle → ignore, stay idle
      return current;
    }

    // ── intent_capture ──────────────────────────────────────────────────────
    case "intent_capture": {
      if (input.type === "user_message") {
        // Overwrite with new message, stay in intent_capture
        return {
          phase: "intent_capture",
          userMessage: input.text,
          lastIntent: current.lastIntent,
          parseError: undefined,
        };
      }
      if (input.type === "parse_error") {
        // Parse failure → back to idle so user can try again
        return { phase: "idle", parseError: input.error };
      }
      if (input.type === "parsed_intent") {
        const intent = input.intent;
        if (intent.rejectionReason) {
          return {
            phase: "rejected",
            userMessage: current.userMessage,
            lastIntent: intent,
          };
        }
        if (!intent.canProceedToDraft || intent.missingInfo.length > 0) {
          return {
            phase: "clarification_required",
            userMessage: current.userMessage,
            lastIntent: intent,
          };
        }
        return {
          phase: "draft_ready",
          userMessage: current.userMessage,
          lastIntent: intent,
        };
      }
      return current;
    }

    // ── clarification_required ──────────────────────────────────────────────
    case "clarification_required": {
      if (input.type === "user_message") {
        // User provides more info → re-capture
        return {
          phase: "intent_capture",
          userMessage: input.text,
        };
      }
      if (input.type === "parsed_intent") {
        const intent = input.intent;
        if (intent.rejectionReason) {
          return {
            phase: "rejected",
            userMessage: current.userMessage ?? current.userMessage,
            lastIntent: intent,
          };
        }
        if (intent.missingInfo.length === 0 && intent.canProceedToDraft) {
          return {
            phase: "draft_ready",
            userMessage: current.userMessage ?? current.userMessage,
            lastIntent: intent,
          };
        }
        // Still missing info → stay in clarification_required with updated intent
        return {
          phase: "clarification_required",
          userMessage: current.userMessage ?? current.userMessage,
          lastIntent: intent,
        };
      }
      if (input.type === "parse_error") {
        // Parse error while clarifying → reset to idle
        return { phase: "idle", parseError: input.error };
      }
      return current;
    }

    // ── draft_ready ─────────────────────────────────────────────────────────
    case "draft_ready": {
      if (input.type === "user_message") {
        // User wants to start over with a new description
        return {
          phase: "intent_capture",
          userMessage: input.text,
        };
      }
      // parsed_intent or parse_error → stay in draft_ready
      return current;
    }

    // ── rejected ────────────────────────────────────────────────────────────
    case "rejected": {
      if (input.type === "user_message") {
        // User can try again with a new description
        return {
          phase: "intent_capture",
          userMessage: input.text,
        };
      }
      // parsed_intent or parse_error → stay in rejected
      return current;
    }

    default:
      return current;
  }
}