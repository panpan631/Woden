/**
 * SafeTaskSpec JSON Validation Layer v0
 *
 * Pure shared module that parses and validates AI-generated SafeTaskSpec JSON
 * before it can enter Woden Runtime.
 *
 * This module is dependency-light and does not import:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 * - AI modules
 *
 * Usage:
 *   const result = parseSafeTaskSpecJson(rawAiText);
 *   if (result.success) {
 *     const spec = result.spec; // SafeTaskSpec
 *   } else {
 *     console.error(result.errors);
 *   }
 */

import {
  type SafeTaskSpec,
  type SafeTaskCategory,
  type SafeTaskRiskType,
  type SafeTaskExecutionMode,
  type SafeTaskOutputMode,
  type SafeTaskOutputPolicy,
  type SafeTaskInputScope,
  validateSafeTaskSpec,
  DEFAULT_FORBIDDEN_ACTIONS,
} from "./safeTaskSpec";

// ── Result Type ────────────────────────────────────────────────────────────

export interface SafeTaskSpecParseResult {
  success: boolean;
  spec?: SafeTaskSpec;
  errors: string[];
  rawText: string;
}

// ── Enum Validators ────────────────────────────────────────────────────────

const VALID_CATEGORIES: readonly SafeTaskCategory[] = [
  "file",
  "document",
  "spreadsheet",
  "script",
  "business",
  "unknown",
];

const VALID_RISK_TYPES: readonly SafeTaskRiskType[] = [
  "read_only",
  "new_output",
  "rename_move",
  "overwrite_modify",
  "delete",
  "dependency_install",
  "unknown",
];

const VALID_EXECUTION_MODES: readonly SafeTaskExecutionMode[] = [
  "preview_only",
  "dry_run_first",
  "confirm_before_execute",
];

const VALID_OUTPUT_MODES: readonly SafeTaskOutputMode[] = [
  "none",
  "new_file",
  "new_folder",
  "modify_existing",
  "rename_or_move",
];

const VALID_CATEGORY_SET = new Set<string>(VALID_CATEGORIES);
const VALID_RISK_TYPE_SET = new Set<string>(VALID_RISK_TYPES);
const VALID_EXECUTION_MODE_SET = new Set<string>(VALID_EXECUTION_MODES);
const VALID_OUTPUT_MODE_SET = new Set<string>(VALID_OUTPUT_MODES);

export function isSafeTaskCategory(value: string): value is SafeTaskCategory {
  return VALID_CATEGORY_SET.has(value);
}

export function isSafeTaskRiskType(value: string): value is SafeTaskRiskType {
  return VALID_RISK_TYPE_SET.has(value);
}

export function isSafeTaskExecutionMode(value: string): value is SafeTaskExecutionMode {
  return VALID_EXECUTION_MODE_SET.has(value);
}

export function isSafeTaskOutputMode(value: string): value is SafeTaskOutputMode {
  return VALID_OUTPUT_MODE_SET.has(value);
}

// ── Markdown Fence Detection ───────────────────────────────────────────────

/**
 * Detect if text contains markdown JSON fences and extract the JSON content.
 *
 * Handles:
 * - ```json ... ```
 * - ``` ... ```
 * - ~~~json ... ~~~
 * - ~~~ ... ~~~
 *
 * Returns the extracted JSON content if fences are found, or the original text
 * if no fences are detected.
 */
function extractFromFences(text: string): { hasFences: boolean; content: string } {
  const fencePattern = /^(?:```|~~~)(?:json)?\s*\n?([\s\S]*?)\n?(?:```|~~~)\s*$/;
  const match = text.match(fencePattern);
  if (match) {
    return { hasFences: true, content: match[1].trim() };
  }
  return { hasFences: false, content: text };
}

// ── Required Top-Level Fields ──────────────────────────────────────────────
//
// Fields with safe defaults are NOT listed here – they are handled by
// normalizeSafeDefaults() instead. Only fields that must always be present
// in the parsed JSON are validated here.

const REQUIRED_TOP_LEVEL_FIELDS: readonly string[] = [
  "id",
  "userGoal",
  "executionMode",
  "requiresPreview",
  "requiresConfirmation",
];

// ── Safety Normalization ───────────────────────────────────────────────────

/**
 * Apply safe defaults before final validation.
 *
 * Normalization rules:
 * - If auditRequired is missing or false, force true
 * - If outputPolicy.allowOverwrite is missing, force false
 * - If forbiddenActions missing, use DEFAULT_FORBIDDEN_ACTIONS
 * - If missingInfo missing, use []
 * - If allowedActions missing, use []
 * - If inputScope.files/folders missing, use []
 * - If inputScope is missing entirely, fail
 * - If outputPolicy is missing entirely, fail
 *
 * @param parsed - The parsed (but not yet validated) object
 * @param errors - Error accumulator
 * @returns The normalized object, or null if fatal normalization failure
 */
function normalizeSafeDefaults(
  parsed: Record<string, unknown>,
  errors: string[]
): Record<string, unknown> | null {
  // ── inputScope may be missing entirely → fatal ─────────────────────
  if (parsed.inputScope === undefined || parsed.inputScope === null) {
    errors.push("inputScope is required");
    return null;
  }

  if (typeof parsed.inputScope !== "object" || Array.isArray(parsed.inputScope)) {
    errors.push("inputScope must be an object");
    return null;
  }

  const inputScope = parsed.inputScope as Record<string, unknown>;

  // Fill missing inputScope.files/folders
  if (!Array.isArray(inputScope.files)) {
    inputScope.files = [];
  }
  if (!Array.isArray(inputScope.folders)) {
    inputScope.folders = [];
  }

  // ── outputPolicy may be missing entirely → fatal ──────────────────
  if (parsed.outputPolicy === undefined || parsed.outputPolicy === null) {
    errors.push("outputPolicy is required");
    return null;
  }

  if (typeof parsed.outputPolicy !== "object" || Array.isArray(parsed.outputPolicy)) {
    errors.push("outputPolicy must be an object");
    return null;
  }

  const outputPolicy = parsed.outputPolicy as Record<string, unknown>;

  // Fill missing outputPolicy.allowOverwrite → false
  if (outputPolicy.allowOverwrite === undefined || outputPolicy.allowOverwrite === null) {
    outputPolicy.allowOverwrite = false;
  }

  // ── auditRequired missing or false → force true ───────────────────
  if (parsed.auditRequired === undefined || parsed.auditRequired === null || parsed.auditRequired === false) {
    parsed.auditRequired = true;
  }

  // ── forbiddenActions missing → use defaults ───────────────────────
  if (parsed.forbiddenActions === undefined || parsed.forbiddenActions === null) {
    parsed.forbiddenActions = [...DEFAULT_FORBIDDEN_ACTIONS];
  }

  // ── missingInfo missing → use [] ──────────────────────────────────
  if (parsed.missingInfo === undefined || parsed.missingInfo === null) {
    parsed.missingInfo = [];
  }

  // ── allowedActions missing → use [] ───────────────────────────────
  if (parsed.allowedActions === undefined || parsed.allowedActions === null) {
    parsed.allowedActions = [];
  }

  return parsed;
}

// ── Enum Validation Helper ─────────────────────────────────────────────────

/**
 * Validate enum fields on the parsed object.
 * Returns an array of error messages; empty array means all enums are valid.
 */
function validateEnums(parsed: Record<string, unknown>): string[] {
  const enumErrors: string[] = [];

  // category
  if (typeof parsed.category === "string") {
    if (!isSafeTaskCategory(parsed.category)) {
      enumErrors.push(`invalid category: "${parsed.category}"`);
    }
  } else if (parsed.category !== undefined) {
    enumErrors.push(`category must be a string, got ${typeof parsed.category}`);
  }

  // riskType
  if (typeof parsed.riskType === "string") {
    if (!isSafeTaskRiskType(parsed.riskType)) {
      enumErrors.push(`invalid riskType: "${parsed.riskType}"`);
    }
  } else if (parsed.riskType !== undefined) {
    enumErrors.push(`riskType must be a string, got ${typeof parsed.riskType}`);
  }

  // executionMode
  if (typeof parsed.executionMode === "string") {
    if (!isSafeTaskExecutionMode(parsed.executionMode)) {
      enumErrors.push(`invalid executionMode: "${parsed.executionMode}"`);
    }
  } else if (parsed.executionMode !== undefined) {
    enumErrors.push(`executionMode must be a string, got ${typeof parsed.executionMode}`);
  }

  // outputPolicy.mode
  if (parsed.outputPolicy && typeof parsed.outputPolicy === "object" && !Array.isArray(parsed.outputPolicy)) {
    const outputPolicy = parsed.outputPolicy as Record<string, unknown>;
    if (typeof outputPolicy.mode === "string") {
      if (!isSafeTaskOutputMode(outputPolicy.mode)) {
        enumErrors.push(`invalid outputPolicy.mode: "${outputPolicy.mode}"`);
      }
    } else if (outputPolicy.mode !== undefined) {
      enumErrors.push(`outputPolicy.mode must be a string, got ${typeof outputPolicy.mode}`);
    }
  }

  return enumErrors;
}

// ── Required Fields Validation ─────────────────────────────────────────────

function validateRequiredFields(parsed: Record<string, unknown>): string[] {
  const missing: string[] = [];

  for (const field of REQUIRED_TOP_LEVEL_FIELDS) {
    if (parsed[field] === undefined || parsed[field] === null) {
      missing.push(`missing required field: "${field}"`);
    }
  }

  return missing;
}

// ── Post-Normalization Safety Checks ───────────────────────────────────────

/**
 * Run safety checks that should cause failure even before validateSafeTaskSpec.
 *
 * Rules:
 * - If requiresConfirmation is false for non-read_only, fail
 * - If delete risk has requiresConfirmation false, fail
 * - If overwrite_modify has allowOverwrite false, fail
 *
 * @returns Error messages; empty array means all checks passed.
 */
function safetyChecks(parsed: Record<string, unknown>): string[] {
  const errors: string[] = [];

  const riskType = typeof parsed.riskType === "string" ? parsed.riskType : undefined;
  const requiresConfirmation = parsed.requiresConfirmation;
  const outputPolicy =
    parsed.outputPolicy && typeof parsed.outputPolicy === "object" && !Array.isArray(parsed.outputPolicy)
      ? (parsed.outputPolicy as Record<string, unknown>)
      : undefined;
  const allowOverwrite = outputPolicy?.allowOverwrite;

  // Non-read_only with requiresConfirmation false
  if (riskType && riskType !== "read_only" && requiresConfirmation === false) {
    errors.push(
      `non-read_only risk "${riskType}" requires requiresConfirmation to be true`
    );
  }

  // delete risk with requiresConfirmation false
  if (riskType === "delete" && requiresConfirmation === false) {
    errors.push("delete risk requires requiresConfirmation to be true");
  }

  // overwrite_modify without allowOverwrite
  if (riskType === "overwrite_modify" && allowOverwrite === false) {
    errors.push("overwrite_modify risk requires allowOverwrite to be true");
  }

  return errors;
}

// ── Main Parse Function ────────────────────────────────────────────────────

/**
 * Parse and validate raw AI response text as a SafeTaskSpec JSON.
 *
 * Processing steps:
 * 1. Trim whitespace
 * 2. Reject empty string
 * 3. Reject markdown fences
 * 4. Parse JSON only
 * 5. Reject arrays, non-object JSON, null
 * 6. Validate required fields exist at top level
 * 7. Validate enum fields (category, riskType, executionMode, outputPolicy.mode)
 * 8. Apply safety normalization (safe defaults for missing optional fields)
 * 9. Run safety checks (non-read_only confirmation, delete, overwrite_modify)
 * 10. Call validateSafeTaskSpec(parsed as SafeTaskSpec)
 * 11. Return success/failure with accumulated errors
 *
 * @param rawText - Raw AI response text
 * @returns SafeTaskSpecParseResult with success flag, optional spec, and errors
 */
export function parseSafeTaskSpecJson(rawText: string): SafeTaskSpecParseResult {
  const errors: string[] = [];
  const trimmed = rawText.trim();

  // ── Reject empty string ────────────────────────────────────────────
  if (trimmed.length === 0) {
    return {
      success: false,
      errors: ["empty string: no JSON content provided"],
      rawText,
    };
  }

  // ── Detect and reject markdown fences ──────────────────────────────
  const { hasFences, content } = extractFromFences(trimmed);
  if (hasFences) {
    errors.push("markdown fences detected; raw JSON expected without fences");
    // Also try to use the extracted content for better error reporting
    // But still reject — we want raw JSON only
  }

  // ── Parse JSON ─────────────────────────────────────────────────────
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    errors.push(`invalid JSON: ${message}`);
    return {
      success: false,
      errors,
      rawText,
    };
  }

  // ── Reject null ────────────────────────────────────────────────────
  if (parsed === null) {
    errors.push("parsed JSON is null; expected a SafeTaskSpec object");
    return {
      success: false,
      errors,
      rawText,
    };
  }

  // ── Reject arrays ──────────────────────────────────────────────────
  if (Array.isArray(parsed)) {
    errors.push("parsed JSON is an array; expected a SafeTaskSpec object");
    return {
      success: false,
      errors,
      rawText,
    };
  }

  // ── Reject non-object JSON (string, number, boolean) ───────────────
  if (typeof parsed !== "object") {
    errors.push(
      `parsed JSON is a ${typeof parsed}; expected a SafeTaskSpec object`
    );
    return {
      success: false,
      errors,
      rawText,
    };
  }

  // At this point, parsed is a non-null, non-array object
  const parsedObj = parsed as Record<string, unknown>;

  // ── If we detected fences earlier, reject now ──────────────────────
  if (hasFences) {
    return {
      success: false,
      errors,
      rawText,
    };
  }

  // ── Validate required fields at top level ──────────────────────────
  const missingFields = validateRequiredFields(parsedObj);
  errors.push(...missingFields);

  // If required fields are missing, we can still try to validate enums
  // for better error reporting, but we should not proceed to normalization
  // which might rely on those fields.
  const enumErrors = validateEnums(parsedObj);
  errors.push(...enumErrors);

  // If required fields are missing, stop here
  if (missingFields.length > 0) {
    return {
      success: false,
      errors,
      rawText,
    };
  }

  // ── Apply safety normalization ─────────────────────────────────────
  const normalized = normalizeSafeDefaults(parsedObj, errors);
  if (normalized === null) {
    // normalization already pushed errors
    return {
      success: false,
      errors,
      rawText,
    };
  }

  // ── Run safety checks ──────────────────────────────────────────────
  const checkErrors = safetyChecks(normalized);
  errors.push(...checkErrors);

  // ── Validate with existing validateSafeTaskSpec ─────────────────────
  const validation = validateSafeTaskSpec(normalized as unknown as SafeTaskSpec);
  errors.push(...validation.issues);

  if (errors.length > 0) {
    return {
      success: false,
      errors,
      rawText,
    };
  }

  return {
    success: true,
    spec: normalized as unknown as SafeTaskSpec,
    errors: [],
    rawText,
  };
}