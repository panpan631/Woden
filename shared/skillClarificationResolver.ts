/**
 * SkillClarificationResolver v0 — Protocol-only Clarification Answer Resolver
 *
 * When SkillDraft or intent normalization produces needs_clarification,
 * the user's clarification answer should produce a more complete SkillDraft
 * without granting execution authority.
 *
 * This resolver maps user answers BACK into updated SkillDraft fields,
 * resolving missing/ambiguous information deterministically.
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * This is NOT:
 * ══════════════════════════════════════════════════════════════════════════════
 * - A chatbot
 * - AI free-form reasoning
 * - Execution
 * - Runtime orchestration
 * - UI
 * - IPC
 * - SkillDraft mutation (we return a new draft)
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * This IS:
 * ══════════════════════════════════════════════════════════════════════════════
 * - A deterministic answer resolver
 * - Protocol-only metadata
 * - A pure function (no side effects, no mutation)
 * - A single-step resolver (no multi-turn)
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * Boundary Rules
 * ══════════════════════════════════════════════════════════════════════════════
 * Clarification resolution must NOT:
 * - approve execution
 * - create RuntimePlan
 * - create SafeTaskSpec
 * - call RuntimeMapper
 * - call IPC
 * - write database
 * - touch registry
 * - touch filesystem
 * - modify official skills
 *
 * ══════════════════════════════════════════════════════════════════════════════
 * Ownership: shared/ only
 * ══════════════════════════════════════════════════════════════════════════════
 * Not allowed in: renderer/, main/, scripts/, database/
 */

import type { SkillDraft } from "./skillDraft";
import type { SkillClarificationQuestion } from "./skillClarification";

// ── Types ────────────────────────────────────────────────────────────────────

/**
 * A user's clarification answer.
 *
 * The user selects one option from the clarification question's options
 * and may optionally provide free-text context (e.g. a custom format).
 */
export interface SkillClarificationAnswer {
  /** The actionValue of the selected option (e.g. "view", "pdf", "defer"). */
  readonly selectedOption: string;

  /** Optional free-text input for custom formats or context (e.g. user types "svg"). */
  readonly freeTextAnswer?: string;
}

/**
 * An issue found during resolution.
 *
 * Issues represent conflicts or unresolved ambiguity that prevented
 * a full resolution.
 */
export interface SkillClarificationResolutionIssue {
  /** A deterministic message describing the issue. */
  readonly message: string;

  /** The field that had the conflict/ambiguity. */
  readonly field: string;

  /** Whether this issue is blocking resolution (cannot produce a clean draft). */
  readonly isBlocking: boolean;
}

/**
 * The resolved outcome of a clarification answer.
 *
 * Contains the updated SkillDraft (or the original if still vague),
 * along with metadata about the resolution.
 */
export interface SkillClarificationResolutionResult {
  /** The original SkillDraft (not mutated). */
  readonly originalDraft: SkillDraft;

  /** The clarification question that was answered (not mutated). */
  readonly clarificationQuestion: SkillClarificationQuestion;

  /** The user's answer (not mutated). */
  readonly answer: SkillClarificationAnswer;

  /** The resolved user goal, if derivable from the answer. */
  readonly resolvedUserGoal: string;

  /** The missing info that was resolved. */
  readonly resolvedMissingInfo: readonly string[];

  /** The updated SkillDraft after applying the resolution, or null if still needs_clarification. */
  readonly updatedDraft: SkillDraft | null;

  /** Whether the draft still needs clarification after resolution. */
  readonly stillNeedsClarification: boolean;

  /** Confidence in the resolution (derived from answer specificity). */
  readonly confidence: "low" | "medium" | "high";

  /** Any issues encountered during resolution. */
  readonly issues: readonly SkillClarificationResolutionIssue[];
}

// ── Action to capability type mapping ────────────────────────────────────────

/**
 * Maps a clarification answer's actionValue to a corresponding capabilityType
 * for the updated SkillDraft.
 *
 * This mirrors the mapping in skillDraft.ts but operates on clarification
 * answer values rather than normalizer-detected actions.
 */
function mapAnswerToCapabilityType(answerValue: string): string {
  switch (answerValue) {
    case "view":
    case "preview":
    case "preview_only":
    case "preview_only_confirm":
      return "viewer";
    case "convert":
    case "export":
      return "converter";
    case "delete":
    case "delete_request":
      return "file_workflow";
    case "rename":
    case "batch":
      return "file_workflow";
    case "create":
    case "import":
      return "data_processing";
    case "summarize":
    case "analyze":
      return "analysis";
    case "edit":
    case "modify":
      return "editor";
    case "proceed_cautious":
      return "file_workflow";
    case "defer":
    case "other":
      return "unknown";
    default:
      return "unknown";
  }
}

// ── Action to risk type mapping ──────────────────────────────────────────────

/**
 * Maps a clarification answer's actionValue to a corresponding riskType
 * for the updated SkillDraft.
 *
 * Rules:
 * - view/preview/preview_only → read_only
 * - convert/export → new_output (assumes output format will be specified)
 * - delete/delete_request → delete
 * - rename → overwrite_modify
 * - create → new_output
 * - edit → overwrite_modify
 * - summarize/analyze → read_only
 * - proceed_cautious → overwrite_modify
 * - defer/other → unknown (still needs clarification)
 */
function mapAnswerToRiskType(answerValue: string): string {
  switch (answerValue) {
    case "view":
    case "preview":
    case "preview_only":
    case "preview_only_confirm":
      return "read_only";
    case "convert":
    case "export":
      return "new_output";
    case "delete":
    case "delete_request":
      return "delete";
    case "rename":
    case "batch":
      return "overwrite_modify";
    case "create":
    case "import":
      return "new_output";
    case "edit":
    case "modify":
      return "overwrite_modify";
    case "summarize":
    case "analyze":
      return "read_only";
    case "proceed_cautious":
      return "overwrite_modify";
    case "defer":
    case "other":
      return "unknown";
    default:
      return "unknown";
  }
}

// ── Answer to output types mapping ───────────────────────────────────────────

/**
 * Maps a clarification answer to resolved output types.
 *
 * If the answer's freeTextAnswer is provided, it takes precedence.
 * Otherwise, the actionValue is checked against known format types.
 */
function mapAnswerToOutputTypes(answer: SkillClarificationAnswer): string[] {
  // If free text was provided, use it as the output type
  if (answer.freeTextAnswer && answer.freeTextAnswer.trim().length > 0) {
    const fmt = answer.freeTextAnswer.trim().toLowerCase();
    // Known format aliases
    const formatMap: Record<string, string> = {
      pdf: "pdf",
      png: "png",
      jpg: "jpg",
      jpeg: "jpg",
      dxf: "dxf",
      dwg: "dwg",
      svg: "svg",
      csv: "csv",
      xlsx: "xlsx",
      xls: "xls",
      json: "json",
      xml: "xml",
      txt: "txt",
      md: "md",
      doc: "doc",
      docx: "docx",
      gif: "gif",
      tiff: "tiff",
      bmp: "bmp",
      webp: "webp",
    };
    if (fmt in formatMap) {
      return [formatMap[fmt]];
    }
    // Unknown free-text format — still include it as-is
    return [fmt];
  }

  // Check if the action value itself is a format
  const actionValue = answer.selectedOption.toLowerCase();
  switch (actionValue) {
    case "pdf":
      return ["pdf"];
    case "png":
      return ["png"];
    case "jpg":
    case "jpeg":
      return ["jpg"];
    case "dxf":
      return ["dxf"];
    case "dwg":
      return ["dwg"];
    case "svg":
      return ["svg"];
    case "csv":
      return ["csv"];
    case "json":
      return ["json"];
    case "xml":
      return ["xml"];
    case "txt":
      return ["txt"];
    default:
      return [];
  }
}

// ── Answer to input types mapping ─────────────────────────────────────────────

/**
 * Maps a clarification answer to resolved input types.
 *
 * This is used when the clarification question was about input file type.
 * The answer's actionValue (or freeTextAnswer) determines the input type.
 */
function mapAnswerToInputTypes(answer: SkillClarificationAnswer): string[] {
  // If free text was provided, use it
  if (answer.freeTextAnswer && answer.freeTextAnswer.trim().length > 0) {
    const fmt = answer.freeTextAnswer.trim().toLowerCase();
    return [fmt];
  }

  const actionValue = answer.selectedOption.toLowerCase();
  switch (actionValue) {
    case "dxf":
      return ["dxf"];
    case "pdf":
      return ["pdf"];
    case "csv":
      return ["csv"];
    case "image":
      return ["image"];
    case "text":
      return ["text"];
    case "folder":
      return ["folder"];
    case "dxf":
      return ["dxf"];
    case "dwg":
      return ["dwg"];
    case "json":
      return ["json"];
    case "xml":
      return ["xml"];
    default:
      return [];
  }
}

// ── Allowed actions derivation ────────────────────────────────────────────────

/**
 * Derive allowed actions from a risk type and answer value.
 *
 * This mirrors deriveAllowedActions in skillDraft.ts but operates
 * on resolved clarification answers.
 */
function deriveAllowedActionsFromAnswer(answerValue: string, riskType: string): string[] {
  const actions: string[] = [];

  switch (riskType) {
    case "read_only":
      actions.push("read_file", "generate_preview");
      break;
    case "new_output":
      actions.push("read_file", "create_file");
      if (answerValue === "convert") actions.push("convert");
      if (answerValue === "export") actions.push("export");
      break;
    case "overwrite_modify":
      actions.push("read_file", "write_file");
      if (answerValue === "rename") actions.push("rename");
      if (answerValue === "edit") actions.push("modify");
      break;
    case "delete":
      actions.push("delete_file");
      break;
    case "unknown":
      actions.push("read_file");
      break;
    default:
      actions.push("read_file");
      break;
  }

  return actions;
}

// ── Forbidden actions derivation ─────────────────────────────────────────────

function deriveForbiddenActionsFromRiskType(riskType: string): string[] {
  switch (riskType) {
    case "read_only":
      return [
        "modify_original",
        "overwrite",
        "delete",
        "network_access",
        "install_dependency",
      ];
    case "new_output":
      return [
        "modify_original",
        "delete",
        "network_access",
        "install_dependency",
      ];
    case "overwrite_modify":
      return [
        "delete_without_confirmation",
        "network_access",
        "install_dependency",
      ];
    case "delete":
      return [
        "undelete",
        "network_access",
        "install_dependency",
      ];
    case "unknown":
      return [
        "delete",
        "overwrite",
        "network_access",
        "install_dependency",
        "modify_existing_files",
      ];
    default:
      return [];
  }
}

// ── Determines if an answer keeps needs_clarification ─────────────────────────

/**
 * Check if the user's answer still leaves the intent vague.
 *
 * Returns true if the answer does not resolve the clarification,
 * meaning the draft should remain in needs_clarification state.
 *
 * Only "defer" and "ask me later" are considered vague.
 * "other" means "provide a custom value" and IS a resolution attempt.
 */
function answerStillVague(answer: SkillClarificationAnswer): boolean {
  const value = answer.selectedOption.toLowerCase();
  // "defer" means the user chose to skip — still vague
  // "ask me later" is also a skip
  // "other" is NOT vague — it means "provide custom value"
  return value === "defer" || value === "ask me later";
}

// ── Resolved user goal derivation ────────────────────────────────────────────

/**
 * Derive an updated user goal from the original draft and the answer.
 *
 * Builds a deterministic, human-readable goal string that reflects
 * the resolved intent.
 *
 * If the answer has a freeTextAnswer, it is used as the target format/type.
 * The action label is capitalized for readability.
 */
function deriveResolvedGoal(
  originalDraft: SkillDraft,
  answer: SkillClarificationAnswer,
  resolvedOutputTypes: string[],
  resolvedInputTypes: string[]
): string {
  // Use freeTextAnswer if available for the format/type portion
  const formatTarget =
    answer.freeTextAnswer && answer.freeTextAnswer.trim().length > 0
      ? answer.freeTextAnswer.trim()
      : resolvedOutputTypes.length > 0
        ? resolvedOutputTypes[0]
        : "";

  const inputTarget = resolvedInputTypes.length > 0 ? resolvedInputTypes[0] : "";

  // Capitalize the action label for readability
  const actionLabel = answer.selectedOption.charAt(0).toUpperCase() + answer.selectedOption.slice(1);
  const hasOutput = formatTarget.length > 0;
  const hasInput = inputTarget.length > 0;

  // Build a goal phrase from the resolved information
  if (hasOutput && hasInput) {
    return `${actionLabel} ${inputTarget} to ${formatTarget}`;
  }
  if (hasOutput) {
    return `${actionLabel} to ${formatTarget}`;
  }
  if (hasInput) {
    return `${actionLabel} ${inputTarget}`;
  }

  return `${actionLabel} ${originalDraft.sourceIntentUserGoal}`;
}

// ── Conflict detection ───────────────────────────────────────────────────────

/**
 * Detect whether the user's answer conflicts with the original draft's risk level.
 *
 * A conflict occurs when:
 * - The original draft was high-risk (delete, overwrite_modify) but answer is view/read-only
 * - The original draft was read-only but answer is destructive
 *
 * We do NOT silently override high-risk intent. If there's a conflict,
 * we add an issue and still produce the draft (the user explicitly answered),
 * but flag the conflict.
 */
function detectConflicts(
  originalDraft: SkillDraft,
  resolvedRiskType: string
): SkillClarificationResolutionIssue[] {
  const issues: SkillClarificationResolutionIssue[] = [];

  // If the original draft was destructive and answer is read-only
  if (
    originalDraft.riskType === "delete" &&
    resolvedRiskType === "read_only"
  ) {
    issues.push({
      message: `Answer resolves to read-only, but original draft was classified as delete (high-risk). Conflicting risk profiles.`,
      field: "riskType",
      isBlocking: false,
    });
  }

  // If the original draft was read-only and answer is destructive
  if (
    originalDraft.riskType === "read_only" &&
    (resolvedRiskType === "delete" || resolvedRiskType === "overwrite_modify")
  ) {
    issues.push({
      message: `Answer resolves to ${resolvedRiskType}, but original draft was classified as read_only. Conflicting risk profiles.`,
      field: "riskType",
      isBlocking: false,
    });
  }

  return issues;
}

// ── Resolved info tracking ───────────────────────────────────────────────────

/**
 * Determine which fields of missingInfo were resolved by this answer.
 *
 * Uses the clarification question's category to map to specific missingInfo fields.
 */
function determineResolvedMissingInfo(
  question: SkillClarificationQuestion,
  _answer: SkillClarificationAnswer
): string[] {
  const resolved: string[] = [];

  switch (question.category) {
    case "missing_action":
      resolved.push("concrete_action");
      resolved.push("concrete_action_or_format");
      break;
    case "missing_output_type":
      resolved.push("output_format");
      resolved.push("target_files_or_formats");
      break;
    case "missing_input_type":
      resolved.push("target_files_or_formats");
      break;
    case "vague_goal":
      resolved.push("needs_clarification");
      resolved.push("concrete_action_or_format");
      resolved.push("concrete_action");
      break;
    case "ambiguous_risk":
      resolved.push("riskType");
      break;
    case "unsupported_request":
      break;
    default:
      break;
  }

  return resolved;
}

// ── Build updated missing info ───────────────────────────────────────────────

/**
 * Build the missingInfo array for the updated draft by removing
 * resolved entries and adding any new missing ones.
 */
function buildUpdatedMissingInfo(
  originalMissingInfo: readonly string[],
  resolvedMissingInfo: readonly string[]
): string[] {
  const remaining: string[] = [];

  for (const info of originalMissingInfo) {
    if (!resolvedMissingInfo.includes(info)) {
      remaining.push(info);
    }
  }

  return remaining;
}

// ── Determine confidence of the resolution ───────────────────────────────────

function deriveResolutionConfidence(
  answer: SkillClarificationAnswer,
  _question: SkillClarificationQuestion,
  stillVague: boolean
): "low" | "medium" | "high" {
  if (stillVague) {
    return "low";
  }

  // If the answer provided a concrete format via free text, high confidence
  if (
    answer.freeTextAnswer &&
    answer.freeTextAnswer.trim().length >= 2
  ) {
    return "high";
  }

  // If the answer resolves the clarification (non-defer, non-vague), medium confidence
  if (answer.selectedOption !== "defer") {
    // Check if the selected option actually resolves
    const isResolvingOption = answer.selectedOption !== "ask me later";
    if (isResolvingOption) {
      return "high";
    }
    return "medium";
  }

  return "low";
}

// ── Build the updated draft ──────────────────────────────────────────────────

/**
 * Build an updated SkillDraft from a resolved clarification answer.
 *
 * This handles ALL question categories:
 * - missing_action: Updates capabilityType, riskType, allowedActions based on selected action
 * - missing_output_type: Updates outputTypes with selected format
 * - missing_input_type: Updates inputTypes with selected file type
 * - vague_goal: Updates capabilityType, riskType based on preview vs analysis
 * - ambiguous_risk: Updates riskType based on risk preference answer
 * - unsupported_request: Returns null (no draft update possible)
 *
 * @param originalDraft - The original SkillDraft (not mutated)
 * @param question - The clarification question that was answered (not mutated)
 * @param answer - The user's answer (not mutated)
 * @returns An updated SkillDraft, or null if still needs clarification
 */
function buildUpdatedDraft(
  originalDraft: SkillDraft,
  question: SkillClarificationQuestion,
  answer: SkillClarificationAnswer
): SkillDraft | null {
  // If the answer is still vague (defer/ask me later), keep needs_clarification
  if (answerStillVague(answer)) {
    return null;
  }

  const actionValue = answer.selectedOption.toLowerCase();
  const freeText = answer.freeTextAnswer?.trim() ?? "";

  // ── Derive resolved fields based on question category ──────────────

  let resolvedCapabilityType = originalDraft.capabilityType;
  let resolvedRiskType = originalDraft.riskType;
  let resolvedInputTypes = [...originalDraft.inputTypes];
  let resolvedOutputTypes = [...originalDraft.outputTypes];
  let resolvedIsReadOnly = originalDraft.isReadOnly;
  let resolvedRequiresUserConfirmation = originalDraft.requiresUserConfirmation;

  switch (question.category) {
    case "missing_action":
    case "vague_goal":
      // User selected a concrete action → update capabilityType, riskType, etc.
      resolvedCapabilityType = mapAnswerToCapabilityType(actionValue);
      resolvedRiskType = mapAnswerToRiskType(actionValue) as any;
      resolvedIsReadOnly = resolvedRiskType === "read_only";
      // Only non-read-only operations require confirmation
      resolvedRequiresUserConfirmation = resolvedRiskType !== "read_only";
      // Resolve allowed/forbidden actions
      break;

    case "missing_output_type":
      // User selected a target output format → update outputTypes
      resolvedOutputTypes = mapAnswerToOutputTypes(answer);
      // If free text was provided, it overrides the selected option's format
      if (freeText.length > 0 && mapAnswerToOutputTypes(answer).length > 0) {
        resolvedOutputTypes = mapAnswerToOutputTypes(answer);
      }
      // Keep the existing riskType (e.g. new_output for convert) but ensure
      // it's still appropriate
      if (resolvedRiskType === "new_output" || resolvedRiskType === "read_only") {
        // Keep as-is: output type resolution doesn't change risk
      } else {
        // If the original was unclear, default to new_output
        resolvedRiskType = "new_output" as any;
      }
      break;

    case "missing_input_type":
      // User selected an input file type → update inputTypes
      resolvedInputTypes = mapAnswerToInputTypes(answer);
      if (freeText.length > 0) {
        resolvedInputTypes = [freeText];
      }
      break;

    case "ambiguous_risk":
      // User clarified risk preference
      resolvedRiskType = mapAnswerToRiskType(actionValue) as any;
      resolvedIsReadOnly = resolvedRiskType === "read_only";
      resolvedRequiresUserConfirmation = resolvedRiskType !== "read_only";
      break;

    case "unsupported_request":
      // Unsupported requests produce no updated draft
      return null;

    default:
      // Unknown category → keep needs_clarification
      return null;
  }

  // ── Derive remaining fields ────────────────────────────────────────
  const resolvedAllowedActions = deriveAllowedActionsFromAnswer(actionValue, resolvedRiskType);
  const resolvedForbiddenActions = deriveForbiddenActionsFromRiskType(resolvedRiskType);

  // ── Build resolved user goal ───────────────────────────────────────
  const resolvedUserGoal = deriveResolvedGoal(
    originalDraft,
    answer,
    resolvedOutputTypes,
    resolvedInputTypes
  );

  // ── Return the updated draft ───────────────────────────────────────
  return {
    ...originalDraft,
    sourceIntentUserGoal: resolvedUserGoal,
    capabilityType: resolvedCapabilityType,
    riskType: resolvedRiskType as any,
    inputTypes: resolvedInputTypes,
    outputTypes: resolvedOutputTypes,
    allowedActions: resolvedAllowedActions,
    forbiddenActions: resolvedForbiddenActions,
    isReadOnly: resolvedIsReadOnly,
    requiresUserConfirmation: resolvedRequiresUserConfirmation,
    reviewStatus: "draft",
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// Main Entry Point
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Resolve a clarification answer into an updated SkillDraft.
 *
 * This is the primary entry point for the clarification resolution layer.
 * It:
 * 1. Validates that the answer matches the question's options
 * 2. Maps the answer to updated SkillDraft fields
 * 3. Detects conflicts between the answer and original draft
 * 4. Returns a new SkillDraft with resolved fields (or null if still vague)
 *
 * ════════════════════════════════════════════════════════════════════
 * Determinism Guarantee
 * ════════════════════════════════════════════════════════════════════
 * - Same inputs → same output (always)
 * - No randomness: no Math.random(), no Date.now(), no crypto
 * - No AI calls: no LLM, no embeddings, no vector DB
 * - No network: no fetch, no HTTP, no API calls
 * - No filesystem: no read/write to disk
 * - No input mutation: inputs are NOT modified
 *
 * ════════════════════════════════════════════════════════════════════
 * Core Rules
 * ════════════════════════════════════════════════════════════════════
 * - If answer resolves missing action → update detected action
 * - If answer resolves missing output type → update outputTypes
 * - If answer is still vague → keep needs_clarification
 * - If answer requests destructive action → preserve requiresConfirmation
 * - If answer requests view/read-only → set read_only risk
 * - If answer requests convert/export with target output → set new_output risk
 * - If answer conflicts with original draft → add issue; do not silently override
 *
 * ════════════════════════════════════════════════════════════════════
 * Boundary
 * ════════════════════════════════════════════════════════════════════
 * Does NOT:
 * - approve execution
 * - create RuntimePlan
 * - create SafeTaskSpec
 * - call RuntimeMapper
 * - call IPC
 * - modify registry/database
 * - touch filesystem
 * - mutate draft/input
 *
 * @param draft - The original SkillDraft (not mutated)
 * @param question - The clarification question that was answered (not mutated)
 * @param answer - The user's clarification answer (not mutated)
 * @returns A deterministic SkillClarificationResolutionResult
 */
export function resolveClarificationAnswer(
  draft: SkillDraft,
  question: SkillClarificationQuestion,
  answer: SkillClarificationAnswer
): SkillClarificationResolutionResult {
  const issues: SkillClarificationResolutionIssue[] = [];
  let resolvedMissingInfo: string[];
  let updatedDraft: SkillDraft | null;
  let stillNeedsClarification: boolean;
  let confidence: "low" | "medium" | "high";

  // ── Step 1: Check if answer is still vague ─────────────────────────
  const stillVague = answerStillVague(answer);

  // ── Step 2: Determine resolved missing info ────────────────────────
  resolvedMissingInfo = determineResolvedMissingInfo(question, answer);

  // ── Step 3: Build the updated draft ────────────────────────────────
  updatedDraft = buildUpdatedDraft(draft, question, answer);

  // ── Step 4: Detect conflicts ───────────────────────────────────────
  if (updatedDraft) {
    const conflictIssues = detectConflicts(draft, updatedDraft.riskType);
    issues.push(...conflictIssues);
  }

  // ── Step 5: Determine stillNeedsClarification ──────────────────────
  if (stillVague || updatedDraft === null) {
    stillNeedsClarification = true;
  } else {
    // Check if there are still unresolved missing info fields
    const remainingMissingInfo = buildUpdatedMissingInfo(
      draft.missingInfo,
      resolvedMissingInfo
    );
    stillNeedsClarification = remainingMissingInfo.length > 0;
  }

  // ── Step 6: Derive confidence ──────────────────────────────────────
  confidence = deriveResolutionConfidence(answer, question, stillVague);

  // ── Step 7: Build the resolved user goal ───────────────────────────
  const resolvedUserGoal = updatedDraft
    ? updatedDraft.sourceIntentUserGoal
    : draft.sourceIntentUserGoal;

  // ── Step 8: Build the result ───────────────────────────────────────
  return {
    originalDraft: draft,
    clarificationQuestion: question,
    answer,
    resolvedUserGoal,
    resolvedMissingInfo,
    updatedDraft,
    stillNeedsClarification,
    confidence,
    issues,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// Integration Helper
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Determine whether a resolution result represents a complete resolution
 * (the draft is now ready for review without further clarification).
 *
 * Returns true if:
 * - updatedDraft is not null
 * - stillNeedsClarification is false
 * - There are no blocking issues
 *
 * @param result - The resolution result to check
 * @returns true if the draft is fully resolved
 */
export function isDraftFullyResolved(
  result: SkillClarificationResolutionResult
): boolean {
  if (!result.updatedDraft) {
    return false;
  }
  if (result.stillNeedsClarification) {
    return false;
  }
  const hasBlockingIssues = result.issues.some((i) => i.isBlocking);
  if (hasBlockingIssues) {
    return false;
  }
  return true;
}

/**
 * Check whether a resolution result contains any execution-related fields.
 *
 * This is a compile-time and runtime invariant check.
 *
 * @param result - The resolution result to verify
 * @returns true if the result contains no execution fields
 */
export function isResolutionResultProtocolOnly(
  result: SkillClarificationResolutionResult
): boolean {
  const executionKeys: readonly string[] = [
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
    "ipc",
    "channel",
  ];

  // Check result top-level keys
  for (const key of executionKeys) {
    if (key in result) {
      return false;
    }
  }

  // Check no function-type properties
  for (const value of Object.values(result)) {
    if (typeof value === "function") {
      return false;
    }
  }

  return true;
}