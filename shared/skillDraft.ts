/**
 * SkillDraft v0
 *
 * Pure shared protocol layer for defining reviewable runtime-intent drafts.
 *
 * SkillDraft is NOT:
 * - an official Skill
 * - an executable script
 * - a runtime protocol
 * - a database entity
 *
 * SkillDraft is a reviewable draft layer between SkillIntent (AI understanding)
 * and SafeTaskSpec (Runtime protocol boundary).
 *
 * SkillDraft v0 covers only:
 * - type definitions
 * - builder (createSkillDraftFromIntent)
 * - validator (validateSkillDraft)
 * - tests
 *
 * Determinism guarantees:
 * - No timestamps
 * - No randomness (except stable ID derived from intent content)
 * - No input mutation
 * - Identical input → identical output
 *
 * Core SkillDraft fields only:
 * - skillName
 * - userGoal
 * - capabilityType
 * - riskType
 * - inputTypes
 * - outputTypes
 * - allowedActions
 * - forbiddenActions
 * - missingInfo
 * - reviewStatus
 * - isReadOnly
 * - requiresConfirmation
 * - requiresPreview
 *
 * Deferred fields (not in v0):
 * - dependencies
 * - networkAccess
 * - vaultSavePolicy
 * - officialSkillId
 * - marketplace/store fields
 * - execution handler fields
 * - script fields
 *
 * ════════════════════════════════════════════════════════════════════
 * Authority Boundary Support
 * ════════════════════════════════════════════════════════════════════
 * SkillDraft explicitly distinguishes:
 * - local_read_only       — read local files only
 * - local_modify          — read/write local files
 * - external_network      — access network resources
 * - dependency_install    — install packages
 * - shell_system_access   — execute system commands
 *
 * ════════════════════════════════════════════════════════════════════
 * Approval Boundary
 * ════════════════════════════════════════════════════════════════════
 * Protocol-only fields (no UI, no runtime enforcement yet):
 * - approvalState: tracks review progress
 * - requiresUserConfirmation: whether user must explicitly approve
 * - requiresPreview: whether a preview must be shown before execution
 *
 * Ownership: shared/ only
 * Not allowed in: renderer/, main/, scripts/, database/
 */

import type { SkillIntent, CapabilityType } from "./skillCreationState";
import {
  type SkillDraftRiskType,
  type AuthorityBoundary,
  classifyRisk,
} from "./skillRiskClassifier";
import {
  type SkillCapabilityCategory,
  classifyCapability,
} from "./skillCapabilityClassifier";
import {
  normalizeUserIntent,
  type SkillIntentNormalizationResult,
} from "./skillIntentNormalizer";

// ── Re-export types from classifiers ─────────────────────────────────────────

export type { SkillDraftRiskType, AuthorityBoundary } from "./skillRiskClassifier";
export type { SkillCapabilityCategory } from "./skillCapabilityClassifier";

// ── Approval State ───────────────────────────────────────────────────────────

/**
 * Protocol-only approval state for SkillDraft.
 *
 * This tracks where the draft is in the review/approval pipeline.
 * No UI enforcement yet — this is a protocol field for future use.
 */
export type SkillDraftApprovalState =
  | "pending_review"
  | "approved"
  | "rejected"
  | "changes_requested";

// ── Review status ────────────────────────────────────────────────────────────

export type SkillDraftReviewStatus =
  | "draft"
  | "needs_clarification"
  | "rejected";

// ── SkillDraft interface ─────────────────────────────────────────────────────

/**
 * SkillDraft: a reviewable, non-executable description of what an AI
 * intends to do on the user's behalf.
 *
 * This is the product-layer contract between AI intent understanding
 * and the Runtime's SafeTaskSpec protocol boundary.
 *
 * SkillDraft fields describe intent only — they do NOT grant authority.
 * Only the resulting SafeTaskSpec (and subsequent RuntimePlan) carry
 * execution authority.
 *
 * Core v0 fields only. Deferred fields are explicitly excluded.
 */
export interface SkillDraft {
  /** Deterministic ID derived from intent content. */
  readonly id: string;

  /** The user's original goal, extracted from natural language. */
  readonly sourceIntentUserGoal: string;

  /** A proposed name for the skill, inferred by the AI. */
  readonly proposedSkillName: string;

  /** Optional domain hint (e.g. "CAD", "finance", "data"). */
  readonly domain: string;

  /** Refined capability category from centralized classifier. */
  readonly capabilityCategory: SkillCapabilityCategory;

  /** Original capability type from the intent. */
  readonly capabilityType: string;

  /** How risky the draft seems after centralized classification. */
  readonly riskType: SkillDraftRiskType;

  /** Authority boundary for this draft (what system resources it can access). */
  readonly authorityBoundary: AuthorityBoundary;

  /** Protocol-only approval state (no UI enforcement yet). */
  readonly approvalState: SkillDraftApprovalState;

  /** Expected input types (e.g. "dxf", "csv", "folder"). */
  readonly inputTypes: readonly string[];

  /** Expected output types (e.g. "preview", "summary", "converted file"). */
  readonly outputTypes: readonly string[];

  /** Actions the draft is allowed to perform. */
  readonly allowedActions: readonly string[];

  /** Actions the draft explicitly forbids. */
  readonly forbiddenActions: readonly string[];

  /** Whether the draft only reads data and does not modify anything. */
  readonly isReadOnly: boolean;

  /** Whether the draft requires user confirmation before proceeding. */
  readonly requiresUserConfirmation: boolean;

  /** Whether a preview must be shown before execution. */
  readonly requiresPreview: boolean;

  /** Fields that the AI knows are missing to complete the draft. */
  readonly missingInfo: readonly string[];

  /** Current review status of the draft. */
  readonly reviewStatus: SkillDraftReviewStatus;
}

// ── Deterministic ID helper ───────────────────────────────────────────────────

/**
 * A simple deterministic string hash suitable for generating stable IDs.
 *
 * This is NOT a cryptographic hash — it is a content-addressed identifier
 * that ensures identical input produces identical output.
 *
 * No randomness, no timestamps, no environment state.
 */
function simpleHash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(hash).toString(16).padStart(8, "0");
}

// ── Derived property helpers ──────────────────────────────────────────────────

function deriveAllowedActions(
  riskType: SkillDraftRiskType,
  intent: SkillIntent
): string[] {
  const actions: string[] = [];
  const goal = intent.userGoal.toLowerCase();

  switch (riskType) {
    case "read_only":
      actions.push("read_file", "generate_preview");
      break;
    case "new_output":
      actions.push("read_file", "create_file");
      if (/\b(convert)\b/.test(goal)) actions.push("convert");
      break;
    case "overwrite_modify":
      actions.push("read_file", "write_file");
      break;
    case "delete":
      actions.push("delete_file");
      break;
    case "dependency_install":
      actions.push("install_dependency", "read_file");
      break;
    case "network_lookup":
      actions.push("network_request");
      break;
    case "unknown":
      actions.push("read_file");
      break;
  }

  return actions;
}

function deriveForbiddenActions(riskType: SkillDraftRiskType): string[] {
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
    case "dependency_install":
      return [
        "modify_existing_files",
        "delete",
        "network_access_beyond_install",
      ];
    case "network_lookup":
      return [
        "modify_local_files",
        "delete",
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

function deriveInputTypes(intent: SkillIntent): string[] {
  const types: string[] = [];
  const goal = intent.userGoal.toLowerCase();
  const name = (intent.proposedSkillName ?? "").toLowerCase();
  const combined = `${goal} ${name}`;

  if (/\b(dxf)\b/.test(combined)) types.push("dxf");
  if (/\b(csv)\b/.test(combined)) types.push("csv");
  if (/\b(json)\b/.test(combined)) types.push("json");
  if (/\b(xml)\b/.test(combined)) types.push("xml");
  if (/\b(pdf)\b/.test(combined)) types.push("pdf");
  if (/\b(image|png|jpg|jpeg|svg|tiff|bmp)\b/.test(combined))
    types.push("image");
  if (/\b(text|txt|markdown|md)\b/.test(combined)) types.push("text");
  if (/\b(folder|directory)\b/.test(combined)) types.push("folder");
  if (/\b(file)\b/.test(combined) && types.length === 0) types.push("file");
  if (/\b(spreadsheet|excel|xlsx|xls)\b/.test(combined))
    types.push("spreadsheet");
  if (/\b(document|word|docx|doc)\b/.test(combined))
    types.push("document");

  return types;
}

function deriveOutputTypes(intent: SkillIntent): string[] {
  const types: string[] = [];
  const goal = intent.userGoal.toLowerCase();
  const name = (intent.proposedSkillName ?? "").toLowerCase();
  const combined = `${goal} ${name}`;

  if (/\b(preview|view|display|show|render)\b/.test(combined))
    types.push("preview");
  if (/\b(convert)\b/.test(combined)) types.push("converted file");
  if (/\b(summary|report|analysis)\b/.test(combined)) types.push("summary");
  if (/\b(export)\b/.test(combined)) types.push("exported file");
  if (/\b(image|png|jpg|svg)\b/.test(combined)) types.push("image");
  if (/\b(csv|spreadsheet)\b/.test(combined)) types.push("csv");
  if (/\b(json)\b/.test(combined)) types.push("json");
  if (/\b(text|txt|markdown|md)\b/.test(combined)) types.push("text");

  if (types.length === 0) types.push("preview");

  return types;
}

// ── createSkillDraftFromIntent ────────────────────────────────────────────────

/**
 * Create a SkillDraft from a SkillIntent.
 *
 * This is the core translation function from AI intent understanding
 * (SkillIntent) to reviewable draft (SkillDraft).
 *
 * Uses centralized classifiers for risk and capability classification
 * to ensure deterministic, consistent results.
 *
 * Rules:
 * - If the intent has a rejectionReason, the draft is marked as "rejected"
 * - If the intent has missingInfo items, the draft is marked as "needs_clarification"
 * - Otherwise the draft is marked as "draft"
 * - The draft is deterministic: identical input → identical output
 * - Input is NOT mutated
 *
 * @param intent - The parsed SkillIntent from AI understanding
 * @returns A deterministic SkillDraft
 */
export function createSkillDraftFromIntent(intent: SkillIntent): SkillDraft {
  // ── Use centralized classifiers ──────────────────────────────────
  const riskResult = classifyRisk(intent);
  const capabilityResult = classifyCapability(intent);

  // ── Build deterministic ID from content ────────────────────────────
  const idInput = [
    intent.userGoal,
    intent.proposedSkillName ?? "",
    intent.capabilityType,
    intent.domain ?? "",
  ].join("|");
  const id = `sd_${simpleHash(idInput)}`;

  // ── Derive remaining properties ────────────────────────────────────
  const inputTypes = deriveInputTypes(intent);
  const outputTypes = deriveOutputTypes(intent);
  const allowedActions = deriveAllowedActions(riskResult.riskType, intent);
  const forbiddenActions = deriveForbiddenActions(riskResult.riskType);

  // ── Determine reviewStatus ─────────────────────────────────────────
  let reviewStatus: SkillDraftReviewStatus;
  if (intent.rejectionReason) {
    reviewStatus = "rejected";
  } else if (intent.missingInfo.length > 0) {
    reviewStatus = "needs_clarification";
  } else {
    reviewStatus = "draft";
  }

  // ── Determine approval state ───────────────────────────────────────
  let approvalState: SkillDraftApprovalState;
  if (intent.rejectionReason) {
    approvalState = "rejected";
  } else if (reviewStatus === "needs_clarification") {
    approvalState = "changes_requested";
  } else {
    approvalState = "pending_review";
  }

  // ── Derive requiresUserConfirmation and requiresPreview ────────────
  const requiresUserConfirmation = riskResult.riskType !== "read_only";
  const requiresPreview =
    riskResult.riskType === "new_output" ||
    riskResult.riskType === "overwrite_modify" ||
    riskResult.riskType === "delete" ||
    riskResult.riskType === "dependency_install" ||
    riskResult.riskType === "network_lookup";

  // ── No mutation of input ───────────────────────────────────────────
  return {
    id,
    sourceIntentUserGoal: intent.userGoal,
    proposedSkillName: intent.proposedSkillName ?? "",
    domain: intent.domain ?? "",
    capabilityCategory: capabilityResult.category,
    capabilityType: intent.capabilityType,
    riskType: riskResult.riskType,
    authorityBoundary: riskResult.authorityBoundary,
    approvalState,
    inputTypes,
    outputTypes,
    allowedActions,
    forbiddenActions,
    isReadOnly: riskResult.isReadOnly,
    requiresUserConfirmation,
    requiresPreview,
    missingInfo: [...intent.missingInfo],
    reviewStatus,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// Intent Normalization → SkillDraft Builder
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Map a normalizer-detected action to the corresponding SkillIntent capability type.
 *
 * This bridges the normalizer's action detection (e.g. "view", "convert", "delete")
 * with the existing SkillIntent capability type system used by the risk classifier.
 */
function mapDetectedActionToCapabilityType(detectedAction: string): CapabilityType {
  switch (detectedAction) {
    case "view":
      return "viewer";
    case "convert":
    case "export":
      return "converter";
    case "delete":
    case "edit":
    case "rename":
    case "batch":
      return "file_workflow";
    case "create":
    case "import":
      return "data_processing";
    default:
      return "unknown";
  }
}

/**
 * Derive a human-readable proposed skill name from the normalization result.
 *
 * Produces names like:
 * - "DXF Viewer" (view action + dxf input)
 * - "CAD to PDF Converter" (convert action + input/output types)
 * - "File Deletion" (delete action)
 * - "Unknown Request" (fallback generic)
 */
function deriveProposedSkillName(normalized: SkillIntentNormalizationResult): string {
  const actionNameMap: Record<string, string> = {
    view: "Viewer",
    convert: "Converter",
    export: "Exporter",
    delete: "Deletion",
    edit: "Editor",
    rename: "Renamer",
    create: "Creator",
    batch: "Batch Processor",
    import: "Importer",
  };

  const actionName = actionNameMap[normalized.detectedAction];

  // For convert/export with known input and output: "Input to Output Converter"
  if (
    (normalized.detectedAction === "convert" || normalized.detectedAction === "export") &&
    normalized.detectedInputTypes.length > 0 &&
    normalized.detectedOutputTypes.length > 0
  ) {
    const inputLabel = normalized.detectedInputTypes[0].toUpperCase();
    const outputLabel = normalized.detectedOutputTypes[0].toUpperCase();
    return `${inputLabel} to ${outputLabel} ${actionName}`;
  }

  // For view with known input types: "Input Viewer"
  if (normalized.detectedAction === "view" && normalized.detectedInputTypes.length > 0) {
    const inputLabel = normalized.detectedInputTypes[0].toUpperCase();
    return `${inputLabel} ${actionName}`;
  }

  // For delete with known input types: "Input Deletion"
  if (normalized.detectedAction === "delete" && normalized.detectedInputTypes.length > 0) {
    const inputLabel = normalized.detectedInputTypes[0].toUpperCase();
    return `${inputLabel} ${actionName}`;
  }

  // Generic action-based name
  if (actionName) {
    if (normalized.detectedInputTypes.length > 0) {
      return `${normalized.detectedInputTypes[0].toUpperCase()} ${actionName}`;
    }
    return `File ${actionName}`;
  }

  // Fallback for unknown actions
  return "Unknown Request";
}

/**
 * Determine the risk level hint for the SkillIntent based on normalizer output.
 *
 * Used to guide the risk classifier toward correct classification.
 */
function deriveRiskLevelFromNormalized(
  normalized: SkillIntentNormalizationResult
): "low" | "medium" | "high" | "unknown" {
  // If low confidence, don't guess risk level
  if (normalized.confidence === "low") {
    return "unknown";
  }

  // Check for destructive hints
  if (
    normalized.detectedAction === "delete" ||
    normalized.detectedRiskHints.some((h) => h === "delete_operation")
  ) {
    return "high";
  }

  // Check for overwrite hints
  if (normalized.detectedRiskHints.some((h) => h === "overwrite_edit")) {
    return "medium";
  }

  // View/read-only is low risk
  if (normalized.detectedAction === "view") {
    return "low";
  }

  // Convert/export is low risk
  if (normalized.detectedAction === "convert" || normalized.detectedAction === "export") {
    return "low";
  }

  return "low";
}

/**
 * Determine the English action keyword that should appear in the proposed skill name
 * to drive the risk classifier's keyword matching.
 *
 * The risk classifier (`classifyRiskType`) checks the combined `userGoal + " " + proposedSkillName`
 * for English keywords like "delete", "remove", "edit", "convert", etc.
 *
 * By embedding the right keyword in the skill name, we guide deterministic classification
 * without modifying the user's original goal text.
 */
function getRiskKeywordForSkillName(detectedAction: string): string {
  switch (detectedAction) {
    case "view":
      return "View";
    case "convert":
      return "Convert";
    case "export":
      return "Export";
    case "delete":
      return "Delete";
    case "edit":
      return "Edit";
    case "rename":
      return "Rename";
    case "create":
      return "Create";
    case "batch":
      return "Batch";
    case "import":
      return "Import";
    default:
      return "Process";
  }
}

/**
 * Create a SkillDraft from a raw user goal string through the Intent Normalizer.
 *
 * This is the primary entry point for converting natural language into
 * a reviewable SkillDraft. The flow is:
 *
 *   userGoal string
 *   → normalizeUserIntent(userGoal)
 *   → derive stable SkillIntent fields from normalization result
 *   → createSkillDraftFromIntent(intent)
 *
 * Normalization wiring rules:
 * - Vague normalized intent → reviewStatus: "needs_clarification"
 * - missingInfo from normalizer propagates into SkillDraft.missingInfo
 * - Low confidence must not create high-risk draft automatically (forced to "unknown")
 * - Delete/destructive hints classify risk correctly, but require confirmation
 * - View/read-only hints remain read_only when clear
 * - Convert/export hints become new_output when output type is clear
 * - Unclear output type becomes needs_clarification
 *
 * ════════════════════════════════════════════════════════════════════
 * Guarantees
 * ════════════════════════════════════════════════════════════════════
 * - Deterministic: same input → same output
 * - No input mutation: original userGoal parameter is not modified
 * - No execution fields introduced: output is pure SkillDraft
 * - No Runtime/IPC/UI/DB side effects
 *
 * @param userGoal - The raw user natural language goal
 * @returns A deterministic SkillDraft
 */
export function createSkillDraftFromUserGoal(userGoal: string): SkillDraft {
  // ── Step 1: Normalize the user goal ───────────────────────────────
  const normalized = normalizeUserIntent(userGoal);

  // ── Step 2: Derive SkillIntent fields from normalization result ──

  // Low confidence guard: don't auto-classify as high risk
  const isLowConfidence = normalized.confidence === "low";

  // Determine capability type from detected action (or unknown if low confidence)
  const capabilityType = isLowConfidence
    ? ("unknown" as CapabilityType)
    : mapDetectedActionToCapabilityType(normalized.detectedAction);

  // Collect missing info from normalizer
  const missingInfo: string[] = [];

  // Propagate normalizer's missing info
  for (const item of normalized.missingInfo) {
    if (!missingInfo.includes(item)) {
      missingInfo.push(item);
    }
  }

  // If convert/export without clear output type, add missing info
  if (
    !isLowConfidence &&
    (normalized.detectedAction === "convert" || normalized.detectedAction === "export") &&
    normalized.detectedOutputTypes.length === 0 &&
    !missingInfo.includes("output_format")
  ) {
    missingInfo.push("output_format");
  }

  // If low confidence with no missing info yet, add clarification marker
  if (isLowConfidence && missingInfo.length === 0) {
    missingInfo.push("needs_clarification");
  }

  // Derive risk level
  const riskLevel = deriveRiskLevelFromNormalized(normalized);

  // Derive proposed skill name with English risk keyword for classifier
  const riskKeyword = getRiskKeywordForSkillName(normalized.detectedAction);
  const baseName = deriveProposedSkillName(normalized);
  const proposedSkillName = `${baseName} - ${riskKeyword}`;

  // ── Step 3: Build the SkillIntent ────────────────────────────────
  const intent: SkillIntent = {
    intentType: "create_skill",
    userGoal: normalized.normalizedUserGoal,
    proposedSkillName,
    domain: "",
    capabilityType,
    riskLevel,
    missingInfo,
    canProceedToDraft: !isLowConfidence && missingInfo.length === 0,
  };

  // ── Step 4: Create the SkillDraft via existing builder ───────────
  const draft = createSkillDraftFromIntent(intent);

  // ── Step 5: Override input/output types with normalizer's more accurate detection ──
  // The normalizer has better type detection logic (including handling of
  // typo-corrected formats and colloquial phrases). We override the draft's
  // derived types to use the normalizer's results.
  return {
    ...draft,
    inputTypes:
      normalized.detectedInputTypes.length > 0
        ? [...normalized.detectedInputTypes]
        : draft.inputTypes,
    outputTypes:
      normalized.detectedOutputTypes.length > 0
        ? [...normalized.detectedOutputTypes]
        : draft.outputTypes,
  };
}

// ── validateSkillDraft ────────────────────────────────────────────────────────

/**
 * Validate a SkillDraft and return a list of issues.
 *
 * Rules:
 * - id must not be empty
 * - sourceIntentUserGoal must not be empty
 * - proposedSkillName should not be empty (informational)
 * - If riskType is "unknown", an issue is added
 * - If reviewStatus is "rejected" with missingInfo length 0 and no rejection, issue added
 * - read_only risk must have isReadOnly=true
 * - network_lookup risk must have authorityBoundary=external_network
 * - dependency_install risk must have authorityBoundary=dependency_install
 * - If missingInfo has items, each item is reported as an issue
 * - approvalState must not be undefined
 * - requiresUserConfirmation must be boolean
 * - requiresPreview must be boolean
 *
 * @param draft - The SkillDraft to validate
 * @returns An object with a `valid` flag and an `issues` array
 */
export function validateSkillDraft(
  draft: SkillDraft
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  // ── Required fields ─────────────────────────────────────────────────
  if (!draft.id || draft.id.trim().length === 0) {
    issues.push("id must not be empty");
  }

  if (
    !draft.sourceIntentUserGoal ||
    draft.sourceIntentUserGoal.trim().length === 0
  ) {
    issues.push("sourceIntentUserGoal must not be empty");
  }

  if (
    !draft.proposedSkillName ||
    draft.proposedSkillName.trim().length === 0
  ) {
    issues.push("proposedSkillName is empty — consider providing a name");
  }

  // ── Unknown risk ────────────────────────────────────────────────────
  if (draft.riskType === "unknown") {
    issues.push("riskType is unknown — draft risk cannot be assessed");
  }

  // ── Consistency checks ──────────────────────────────────────────────
  if (
    draft.reviewStatus === "rejected" &&
    draft.missingInfo.length === 0
  ) {
    issues.push(
      "reviewStatus is 'rejected' but no rejection reason or missing info is available"
    );
  }

  if (draft.riskType === "read_only" && !draft.isReadOnly) {
    issues.push(
      "read_only risk type requires isReadOnly to be true"
    );
  }

  if (
    draft.riskType === "network_lookup" &&
    draft.authorityBoundary !== "external_network"
  ) {
    issues.push(
      "network_lookup risk type requires authorityBoundary to be 'external_network'"
    );
  }

  if (
    draft.riskType === "dependency_install" &&
    draft.authorityBoundary !== "dependency_install"
  ) {
    issues.push(
      "dependency_install risk type requires authorityBoundary to be 'dependency_install'"
    );
  }

  // ── Approval boundary checks ────────────────────────────────────────
  if (!draft.approvalState) {
    issues.push("approvalState must not be empty");
  }

  if (typeof draft.requiresUserConfirmation !== "boolean") {
    issues.push("requiresUserConfirmation must be a boolean");
  }

  if (typeof draft.requiresPreview !== "boolean") {
    issues.push("requiresPreview must be a boolean");
  }

  // read_only should not require user confirmation
  if (draft.riskType === "read_only" && draft.requiresUserConfirmation) {
    issues.push(
      "read_only risk type should not require user confirmation"
    );
  }

  // ── Missing info ────────────────────────────────────────────────────
  if (draft.missingInfo && draft.missingInfo.length > 0) {
    for (const item of draft.missingInfo) {
      issues.push(`missing information: ${item}`);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}