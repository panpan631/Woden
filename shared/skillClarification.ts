/**
 * SkillClarification v0 — Protocol-only Clarification Question Layer
 *
 * Deterministic clarification question generation for SkillDraft intake.
 *
 * When intent normalization or SkillDraft creation produces
 * needs_clarification, this layer generates ONE clear, constrained
 * clarification question with actionable options.
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * This is NOT:
 * ══════════════════════════════════════════════════════════════════════════════
 * - a chatbot
 * - AI free-form reasoning
 * - execution
 * - Runtime orchestration
 * - UI
 * - IPC
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * This IS:
 * ══════════════════════════════════════════════════════════════════════════════
 * - a deterministic clarification question generator
 * - protocol-only metadata
 * - a pure function (no side effects, no mutation)
 * - a single-question generator (at most ONE question per call)
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * Boundary Rules
 * ══════════════════════════════════════════════════════════════════════════════
 * Clarification must NOT:
 * - approve execution
 * - create RuntimePlan
 * - create SafeTaskSpec
 * - call RuntimeMapper
 * - call IPC
 * - modify registry/database
 * - touch filesystem
 * - mutate draft/input
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * Ownership: shared/ only
 * ══════════════════════════════════════════════════════════════════════════════
 * Not allowed in: renderer/, main/, scripts/, database/
 */

import type { SkillDraft } from "./skillDraft";
import type {
  SkillIntentNormalizationResult,
  SkillIntentNormalizationConfidence,
} from "./skillIntentNormalizer";

// ── Clarification Question Category ──────────────────────────────────────────

/**
 * Categories for clarification questions.
 *
 * Each category represents a specific class of missing or ambiguous
 * information that requires user input to resolve.
 *
 * - missing_action:       No clear action was detected (e.g. "处理一下")
 * - missing_input_type:  Input file format is unclear or unspecified
 * - missing_output_type: Output/target format is unclear (e.g. "cad转一下")
 * - ambiguous_risk:      The intent could be interpreted as multiple risk levels
 * - vague_goal:          The overall goal is too vague to proceed
 * - unsupported_request: The request cannot be fulfilled by the system
 */
export type SkillClarificationCategory =
  | "missing_action"
  | "missing_input_type"
  | "missing_output_type"
  | "ambiguous_risk"
  | "vague_goal"
  | "unsupported_request";

// ── Clarification Option ─────────────────────────────────────────────────────

/**
 * A single deterministic option presented to the user for clarification.
 *
 * Rules:
 * - Must be short and action-oriented
 * - Must NOT imply execution
 * - Must NOT contain executable language
 * - Must be deterministic (same intent → same options)
 * - Must NOT imply approval of execution
 * - Must NOT imply runtime execution
 *
 * Avoided labels: Run, Execute, Install, Publish, Deploy, Auto-fix
 * Preferred labels: View, Convert, Rename, Delete request, Export, Ask me later,
 *                   Provide target format, etc.
 */
export interface SkillClarificationOption {
  /** Short, deterministic label for the option (e.g. "View", "Convert to PDF"). */
  readonly label: string;

  /** Brief description of what this option means. */
  readonly description: string;

  /** The action value that this option maps to (for intent resolution). */
  readonly actionValue: string;

  /** Whether selecting this option would immediately resolve the clarification. */
  readonly resolvesClarification: boolean;
}

// ── Clarification Reason ─────────────────────────────────────────────────────

/**
 * The reason why clarification is needed.
 *
 * Provides a structured explanation of what is missing or ambiguous.
 */
export interface SkillClarificationReason {
  /** Human-readable explanation of why clarification is needed. */
  readonly message: string;

  /** The specific fields or aspects that are missing/ambiguous. */
  readonly missingFields: readonly string[];

  /** The normalization issues that triggered clarification. */
  readonly triggeredBy: readonly string[];
}

// ── Clarification Question ───────────────────────────────────────────────────

/**
 * A single deterministic clarification question.
 *
 * At most ONE question is generated per call. The question includes
 * a set of actionable, non-executable options for the user.
 */
export interface SkillClarificationQuestion {
  /** The question text to present to the user (e.g. "What action would you like to perform?"). */
  readonly question: string;

  /** The category of clarification needed. */
  readonly category: SkillClarificationCategory;

  /** Deterministic options for the user to choose from. */
  readonly options: readonly SkillClarificationOption[];

  /** The reason why this question is being asked. */
  readonly reason: SkillClarificationReason;

  /** Whether this question blocks runtime mapping from proceeding. */
  readonly blocksRuntimeMapping: boolean;
}

// ── Clarification Result ─────────────────────────────────────────────────────

/**
 * The complete result of the clarification analysis.
 *
 * Contains at most ONE question (or null if no clarification is needed).
 *
 * All fields are protocol-only metadata:
 * - No execution fields
 * - No runtime plans
 * - No IPC calls
 * - No database references
 */
export interface SkillClarificationResult {
  /** The clarification question, or null if no clarification is needed. */
  readonly question: SkillClarificationQuestion | null;

  /** The derived confidence level from normalization. */
  readonly confidence: SkillIntentNormalizationConfidence;

  /** Whether the intent is vague and needs clarification. */
  readonly needsClarification: boolean;

  /** The recommended next step as a deterministic label. */
  readonly recommendedNextStep: string;

  /** Whether runtime mapping is blocked by this clarification. */
  readonly blocksRuntimeMapping: boolean;
}

// ── Option templates ─────────────────────────────────────────────────────────
// Immutable, deterministic option sets for each clarification category.

const ACTION_OPTIONS: readonly SkillClarificationOption[] = Object.freeze([
  {
    label: "View",
    description: "Preview or display the file contents",
    actionValue: "view",
    resolvesClarification: true,
  },
  {
    label: "Convert",
    description: "Change the file format",
    actionValue: "convert",
    resolvesClarification: true,
  },
  {
    label: "Rename",
    description: "Rename the file or folder",
    actionValue: "rename",
    resolvesClarification: true,
  },
  {
    label: "Delete request",
    description: "Request deletion of files or folders",
    actionValue: "delete",
    resolvesClarification: true,
  },
  {
    label: "Summarize",
    description: "Generate a summary or report",
    actionValue: "summarize",
    resolvesClarification: true,
  },
  {
    label: "Ask me later",
    description: "Skip this request for now",
    actionValue: "defer",
    resolvesClarification: false,
  },
]);

const OUTPUT_FORMAT_OPTIONS: readonly SkillClarificationOption[] = Object.freeze([
  {
    label: "PDF",
    description: "Export as PDF document",
    actionValue: "pdf",
    resolvesClarification: true,
  },
  {
    label: "PNG",
    description: "Export as PNG image",
    actionValue: "png",
    resolvesClarification: true,
  },
  {
    label: "JPG",
    description: "Export as JPG image",
    actionValue: "jpg",
    resolvesClarification: true,
  },
  {
    label: "DXF",
    description: "Export as DXF CAD format",
    actionValue: "dxf",
    resolvesClarification: true,
  },
  {
    label: "DWG",
    description: "Export as DWG CAD format",
    actionValue: "dwg",
    resolvesClarification: true,
  },
  {
    label: "Provide target format",
    description: "Specify a different output format",
    actionValue: "other",
    resolvesClarification: true,
  },
]);

const INPUT_TYPE_OPTIONS: readonly SkillClarificationOption[] = Object.freeze([
  {
    label: "DXF",
    description: "DXF CAD drawing file",
    actionValue: "dxf",
    resolvesClarification: true,
  },
  {
    label: "PDF",
    description: "PDF document",
    actionValue: "pdf",
    resolvesClarification: true,
  },
  {
    label: "CSV",
    description: "CSV spreadsheet data",
    actionValue: "csv",
    resolvesClarification: true,
  },
  {
    label: "Image",
    description: "Image file (PNG, JPG, etc.)",
    actionValue: "image",
    resolvesClarification: true,
  },
  {
    label: "Text",
    description: "Text or markdown file",
    actionValue: "text",
    resolvesClarification: true,
  },
  {
    label: "Provide file type",
    description: "Specify a different file type",
    actionValue: "other",
    resolvesClarification: true,
  },
]);

const VAGUE_GOAL_OPTIONS: readonly SkillClarificationOption[] = Object.freeze([
  {
    label: "Preview",
    description: "Preview or view the contents",
    actionValue: "preview",
    resolvesClarification: true,
  },
  {
    label: "Analysis",
    description: "Analyze or summarize the contents",
    actionValue: "analyze",
    resolvesClarification: true,
  },
  {
    label: "Ask me later",
    description: "Skip this request for now",
    actionValue: "defer",
    resolvesClarification: false,
  },
]);

const UNSUPPORTED_OPTIONS: readonly SkillClarificationOption[] = Object.freeze([
  {
    label: "Ask me later",
    description: "Skip this request for now",
    actionValue: "defer",
    resolvesClarification: false,
  },
]);

// ── Deterministic clarity checks ─────────────────────────────────────────────

/**
 * Check if options contain any forbidden execution labels.
 *
 * Forbidden labels: Run, Execute, Install, Publish, Deploy, Auto-fix
 *
 * @param options - The options to check
 * @returns An array of forbidden labels found (empty if none)
 */
function findForbiddenOptionLabels(
  options: readonly SkillClarificationOption[]
): string[] {
  const forbidden = ["Run", "Execute", "Install", "Publish", "Deploy", "Auto-fix"];
  const found: string[] = [];

  for (const opt of options) {
    for (const label of forbidden) {
      if (
        opt.label.includes(label) ||
        opt.description.includes(label) ||
        opt.actionValue.toLowerCase().includes(label.toLowerCase())
      ) {
        if (!found.includes(label)) {
          found.push(label);
        }
      }
    }
  }

  return found;
}

// ── Categories that block runtime mapping ─────────────────────────────────────

function doesCategoryBlockMapping(category: SkillClarificationCategory): boolean {
  switch (category) {
    case "missing_action":
    case "missing_output_type":
    case "missing_input_type":
    case "ambiguous_risk":
    case "vague_goal":
    case "unsupported_request":
      return true;
    default:
      return true;
  }
}

// ── Question generators ──────────────────────────────────────────────────────

/**
 * Generate a clarification question for missing action.
 */
function generateMissingActionQuestion(): SkillClarificationQuestion {
  return {
    question: "What action would you like to perform?",
    category: "missing_action",
    options: Object.freeze([...ACTION_OPTIONS]),
    reason: {
      message: "The request does not specify what action to take",
      missingFields: ["detectedAction"],
      triggeredBy: ["vague_intent_detected", "concrete_action_or_format"],
    },
    blocksRuntimeMapping: true,
  };
}

/**
 * Generate a clarification question for missing output type.
 *
 * Uses the detectedInputTypes to tailor the question when available.
 */
function generateMissingOutputTypeQuestion(
  detectedInputTypes: readonly string[]
): SkillClarificationQuestion {
  const inputHint =
    detectedInputTypes.length > 0
      ? ` for ${detectedInputTypes[0].toUpperCase()}`
      : "";

  return {
    question: `What output format would you like${inputHint}?`,
    category: "missing_output_type",
    options: Object.freeze([...OUTPUT_FORMAT_OPTIONS]),
    reason: {
      message: `The request indicates a conversion or export but the target output format is not specified${inputHint}`,
      missingFields: ["output_format"],
      triggeredBy: ["output_format", "target_files_or_formats"],
    },
    blocksRuntimeMapping: true,
  };
}

/**
 * Generate a clarification question for missing input type.
 */
function generateMissingInputTypeQuestion(): SkillClarificationQuestion {
  return {
    question: "What type of file would you like to work with?",
    category: "missing_input_type",
    options: Object.freeze([...INPUT_TYPE_OPTIONS]),
    reason: {
      message: "The request does not specify what type of file to process",
      missingFields: ["detectedInputTypes"],
      triggeredBy: ["target_files_or_formats"],
    },
    blocksRuntimeMapping: true,
  };
}

/**
 * Generate a clarification question for vague goal.
 *
 * Differentiates between "preview/view" and "analysis/summary" intentions.
 */
function generateVagueGoalQuestion(): SkillClarificationQuestion {
  return {
    question: "Would you like to preview/view the content or get an analysis/summary?",
    category: "vague_goal",
    options: Object.freeze([...VAGUE_GOAL_OPTIONS]),
    reason: {
      message: "The request is too vague to determine the intended action",
      missingFields: ["intent"],
      triggeredBy: ["vague_intent_detected"],
    },
    blocksRuntimeMapping: true,
  };
}

/**
 * Generate a clarification question for unsupported request.
 *
 * This is a safe rejection/clarification path that does not imply
 * the system will attempt to fulfill the request.
 */
function generateUnsupportedRequestQuestion(reason: string): SkillClarificationQuestion {
  return {
    question: `This request cannot be processed: ${reason}. What would you like to do?`,
    category: "unsupported_request",
    options: Object.freeze([...UNSUPPORTED_OPTIONS]),
    reason: {
      message: reason,
      missingFields: [],
      triggeredBy: ["unsupported_request"],
    },
    blocksRuntimeMapping: true,
  };
}

/**
 * Generate a clarification question for ambiguous risk.
 */
function generateAmbiguousRiskQuestion(
  riskType: string,
  detectedAction: string
): SkillClarificationQuestion {
  return {
    question: `The request appears to be a "${detectedAction}" operation but the risk level (${riskType}) is unclear. Please confirm how you want to proceed.`,
    category: "ambiguous_risk",
    options: Object.freeze([
      {
        label: "Preview only",
        description: "Only preview — do not modify anything",
        actionValue: "preview_only",
        resolvesClarification: true,
      },
      {
        label: "Proceed with caution",
        description: "Perform the action but require confirmation before each step",
        actionValue: "proceed_cautious",
        resolvesClarification: true,
      },
      {
        label: "Ask me later",
        description: "Skip this request for now",
        actionValue: "defer",
        resolvesClarification: false,
      },
    ]),
    reason: {
      message: `The "${detectedAction}" action has an unclear risk classification (${riskType})`,
      missingFields: ["riskType"],
      triggeredBy: ["ambiguous_risk"],
    },
    blocksRuntimeMapping: true,
  };
}

// ── Category Derivation ──────────────────────────────────────────────────────

/**
 * Derive the clarification category from a normalization result.
 *
 * Priority ordering:
 * 1. If normalization has low confidence → vague_goal (if action unknown) or missing_*
 * 2. If detectedAction is "unknown" → missing_action
 * 3. If missingInfo includes "output_format" or action is convert/export without output → missing_output_type
 * 4. If missingInfo includes "target_files_or_formats" and no input types → missing_input_type
 * 5. If riskType is "unknown" → ambiguous_risk
 * 6. If the intent is vague → vague_goal
 * 7. Default → vague_goal
 */
function deriveCategory(
  result: SkillIntentNormalizationResult,
  riskType?: string
): SkillClarificationCategory {
  // Low confidence with unknown action
  if (result.confidence === "low" && result.detectedAction === "unknown") {
    return "vague_goal";
  }

  // Unknown action
  if (result.detectedAction === "unknown") {
    return "missing_action";
  }

  // Missing output format for convert/export-like actions
  if (
    (result.detectedAction === "convert" ||
     result.detectedAction === "export") &&
    result.detectedOutputTypes.length === 0
  ) {
    return "missing_output_type";
  }

  // Explicitly in missing info
  if (result.missingInfo.includes("output_format")) {
    return "missing_output_type";
  }

  // Missing input types
  if (
    result.missingInfo.includes("target_files_or_formats") &&
    result.detectedInputTypes.length === 0
  ) {
    return "missing_input_type";
  }

  // Unknown risk with non-trivial action
  if (riskType === "unknown" && result.detectedAction !== "view") {
    return "ambiguous_risk";
  }

  // Vague intent
  if (result.isVague) {
    return "vague_goal";
  }

  return "vague_goal";
}

// ── Recommended next step derivation ─────────────────────────────────────────

/**
 * Derive a deterministic recommended next step label.
 *
 * Rules:
 * - If no question → "Proceed to review"
 * - If missing_action → "Select an action to proceed"
 * - If missing_output_type → "Provide target output format"
 * - If missing_input_type → "Specify input file type"
 * - If ambiguous_risk → "Clarify risk preference"
 * - If vague_goal → "Clarify your goal"
 * - If unsupported_request → "Request cannot be processed"
 */
function deriveRecommendedNextStep(
  category: SkillClarificationCategory | null
): string {
  switch (category) {
    case null:
      return "Proceed to review";
    case "missing_action":
      return "Select an action to proceed";
    case "missing_output_type":
      return "Provide target output format";
    case "missing_input_type":
      return "Specify input file type";
    case "ambiguous_risk":
      return "Clarify risk preference";
    case "vague_goal":
      return "Clarify your goal";
    case "unsupported_request":
      return "Request cannot be processed";
    default:
      return "Provide more information";
  }
}

// ── Main Entry Point ─────────────────────────────────────────────────────────

/**
 * Generate a deterministic clarification question for a SkillDraft and/or
 * intent normalization result.
 *
 * This is the primary entry point for the clarification layer. It:
 * 1. Analyzes the normalization result for missing/ambiguous fields
 * 2. Derives the clarification category
 * 3. Generates at most ONE clarification question with actionable options
 * 4. Ensures options comply with the deterministic option rules
 * 5. Verifies protocol-only boundary (no execution fields)
 *
 * ════════════════════════════════════════════════════════════════════
 * Determinism Guarantee
 * ════════════════════════════════════════════════════════════════════
 * - Same input → same output (always)
 * - No randomness: no Math.random(), no Date.now(), no crypto
 * - No AI calls: no LLM, no embeddings, no vector DB
 * - No network: no fetch, no HTTP, no API calls
 * - No filesystem: no read/write to disk
 * - No input mutation: inputs are NOT modified
 *
 * ════════════════════════════════════════════════════════════════════
 * Core Rules
 * ════════════════════════════════════════════════════════════════════
 * - Generates at most ONE question
 * - Does NOT generate multi-turn plans
 * - Does NOT generate open-ended assistant behavior
 * - Does NOT generate execution commands
 * - Options are deterministic, short, action-oriented, non-executable
 *
 * @param draft - Optional SkillDraft to analyze for clarification needs
 * @param normalizationResult - Required normalization result from intent normalizer
 * @returns A deterministic SkillClarificationResult with at most one question
 */
export function generateClarificationQuestion(
  draft: SkillDraft | null,
  normalizationResult: SkillIntentNormalizationResult
): SkillClarificationResult {
  let question: SkillClarificationQuestion | null = null;
  let category: SkillClarificationCategory | null = null;
  let blocksRuntimeMapping = false;

  // ── Step 1: Determine if clarification is needed ──────────────────

  // An input should be considered "not clear" if the normalizer indicates
  // missing info that maps to a clarification category. We derive the
  // category first to check whether clarification is actually required.

  // Check for convert/export without output types — this is NOT clear
  // even if confidence is high, because the output format is missing.
  const isConvertWithoutOutput =
    (normalizationResult.detectedAction === "convert" ||
     normalizationResult.detectedAction === "export") &&
    normalizationResult.detectedOutputTypes.length === 0;

  const isDraftClear =
    draft !== null &&
    draft.reviewStatus === "draft" &&
    draft.missingInfo.length === 0;

  const isNormalizationClear =
    normalizationResult.confidence !== "low" &&
    normalizationResult.detectedAction !== "unknown" &&
    !normalizationResult.isVague &&
    normalizationResult.missingInfo.length === 0 &&
    !isConvertWithoutOutput;

  // Quick clear path — no clarification needed
  if (isDraftClear || isNormalizationClear) {
    return {
      question: null,
      confidence: normalizationResult.confidence,
      needsClarification: false,
      recommendedNextStep: "Proceed to review",
      blocksRuntimeMapping: false,
    };
  }

  // ── Step 2: Derive the category from normalization result ─────────
  const draftRiskType = draft?.riskType;
  category = deriveCategory(normalizationResult, draftRiskType);
  blocksRuntimeMapping = doesCategoryBlockMapping(category);

  // ── Step 3: Generate the single clarification question ────────────
  switch (category) {
    case "missing_action":
      question = generateMissingActionQuestion();
      break;

    case "missing_output_type":
      question = generateMissingOutputTypeQuestion(normalizationResult.detectedInputTypes);
      break;

    case "missing_input_type":
      question = generateMissingInputTypeQuestion();
      break;

    case "ambiguous_risk":
      question = generateAmbiguousRiskQuestion(
        draftRiskType ?? "unknown",
        normalizationResult.detectedAction
      );
      break;

    case "vague_goal":
      question = generateVagueGoalQuestion();
      break;

    case "unsupported_request":
      question = generateUnsupportedRequestQuestion(
        normalizationResult.missingInfo.join("; ") || "Unsupported request type"
      );
      break;

    default:
      question = generateVagueGoalQuestion();
      break;
  }

  // ── Step 4: Verify options do not contain forbidden labels ────────
  if (question) {
    const forbiddenFound = findForbiddenOptionLabels(question.options);
    // Invariant: options must never contain execution language
    // This is a safety check — the hardcoded option templates don't contain them
    if (forbiddenFound.length > 0) {
      // Fallback to safe options if forbidden labels were found
      question = generateVagueGoalQuestion();
    }
  }

  // ── Step 5: Build the result ───────────────────────────────────────
  const recommendedNextStep = deriveRecommendedNextStep(category);

  return {
    question,
    confidence: normalizationResult.confidence,
    needsClarification: true,
    recommendedNextStep,
    blocksRuntimeMapping,
  };
}

/**
 * Check whether a clarification result requires the user to provide
 * additional information before proceeding.
 *
 * @param result - The clarification result to check
 * @returns true if the user needs to respond to a question
 */
export function requiresUserInput(result: SkillClarificationResult): boolean {
  return result.needsClarification && result.question !== null;
}

/**
 * Check whether clarification options contain any forbidden execution labels.
 *
 * This is an invariant check for testing and validation.
 *
 * @param result - The clarification result to check
 * @returns An array of forbidden labels found (empty if none)
 */
export function findForbiddenExecutionLabels(
  result: SkillClarificationResult
): readonly string[] {
  if (!result.question) {
    return [];
  }
  return findForbiddenOptionLabels(result.question.options);
}

/**
 * Verify that a SkillClarificationResult contains no execution-related fields.
 *
 * This is a compile-time and runtime invariant check.
 *
 * @param result - The clarification result to verify
 * @returns true if the result contains no execution fields
 */
export function isClarificationResultProtocolOnly(
  result: SkillClarificationResult
): boolean {
  const keys = Object.keys(result) as (keyof SkillClarificationResult)[];

  for (const key of keys) {
    const value = result[key];
    if (typeof value === "function") {
      return false;
    }
  }

  // Check for execution-related keys on the result
  const executionKeys = [
    "execute",
    "run",
    "spawn",
    "exec",
    "handler",
    "script",
    "shell",
    "command",
    "process",
    "callback",
    "runtimePlan",
    "safeTaskSpec",
    "mapper",
    "payload",
    "binary",
    "registry",
    "install",
    "publish",
    "deploy",
    "autoFix",
    "auto_fix",
    "ipc",
    "channel",
  ] as const;

  for (const execKey of executionKeys) {
    if (execKey in result) {
      return false;
    }
  }

  // Also check nested question if present
  if (result.question) {
    const questionKeys = Object.keys(result.question) as (keyof SkillClarificationQuestion)[];
    for (const key of questionKeys) {
      const value = result.question[key];
      if (typeof value === "function") {
        return false;
      }
    }

    for (const execKey of executionKeys) {
      if (execKey in result.question) {
        return false;
      }
    }

    // Check options too
    for (const option of result.question.options) {
      const optionKeys = Object.keys(option) as (keyof SkillClarificationOption)[];
      for (const key of optionKeys) {
        const value = option[key];
        if (typeof value === "function") {
          return false;
        }
      }
    }
  }

  return true;
}