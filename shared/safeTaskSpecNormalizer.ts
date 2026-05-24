/**
 * SafeTaskSpec Normalizer v0
 *
 * Deterministic normalization layer applied after SafeTaskSpec parsing.
 * This module is a pure shared module with no dependencies on:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 * - AI modules
 *
 * Responsibilities:
 * 1. Trim strings
 * 2. Deduplicate arrays
 * 3. Remove empty strings from optional arrays
 * 4. Limit string lengths
 * 5. Limit file/folder/path counts
 * 6. Normalize missing optional arrays to []
 * 7. Normalize safe defaults where appropriate
 * 8. Reject oversized specs
 * 9. Reject unsafe or malformed normalized output
 * 10. Preserve strict runtime safety
 */

import {
  type SafeTaskSpec,
  validateSafeTaskSpec,
} from "./safeTaskSpec";

// ── Constants ──────────────────────────────────────────────────────────────

/** Maximum total SafeTaskSpec JSON size in bytes (100 KB). */
export const MAX_SPEC_SIZE_BYTES = 102400;

/** Maximum length for spec id strings. */
export const MAX_ID_LENGTH = 100;

/** Maximum length for userGoal strings. */
export const MAX_USER_GOAL_LENGTH = 2000;

/** Maximum length for individual file/folder path strings. */
export const MAX_PATH_LENGTH = 500;

/** Maximum length for individual action name strings. */
export const MAX_ACTION_LENGTH = 100;

/** Maximum length for individual missingInfo item strings. */
export const MAX_MISSING_INFO_LENGTH = 500;

/** Maximum length for outputPolicy.targetPath. */
export const MAX_TARGET_PATH_LENGTH = 500;

/** Maximum length for inputScope.text. */
export const MAX_TEXT_LENGTH = 100000;

/** Maximum number of items in inputScope.files. */
export const MAX_FILES_COUNT = 50;

/** Maximum number of items in inputScope.folders. */
export const MAX_FOLDERS_COUNT = 20;

/** Maximum number of items in allowedActions. */
export const MAX_ALLOWED_ACTIONS_COUNT = 20;

/** Maximum number of items in forbiddenActions. */
export const MAX_FORBIDDEN_ACTIONS_COUNT = 20;

/** Maximum number of items in missingInfo. */
export const MAX_MISSING_INFO_COUNT = 20;

// ── Error Types ────────────────────────────────────────────────────────────

export type SafeTaskSpecNormalizationErrorCode =
  | "OVERSIZE_SPEC"
  | "STRING_TOO_LONG"
  | "ARRAY_TOO_LARGE"
  | "STRING_TRIMMED_TO_EMPTY"
  | "ID_TRIMMED_TO_EMPTY"
  | "USER_GOAL_TRIMMED_TO_EMPTY"
  | "INVALID_AFTER_NORMALIZATION"
  | "SAFETY_INVARIANT_FAILURE";

export interface SafeTaskSpecNormalizationError {
  code: SafeTaskSpecNormalizationErrorCode;
  message: string;
  field?: string;
}

export type SafeTaskSpecNormalizationResult =
  | { ok: true; spec: SafeTaskSpec }
  | { ok: false; errors: SafeTaskSpecNormalizationError[] };

// ── Internal Helpers ───────────────────────────────────────────────────────

function trimmingError(
  code: SafeTaskSpecNormalizationErrorCode,
  message: string,
  field?: string
): SafeTaskSpecNormalizationError {
  return { code, message, field };
}

function tooLongError(
  field: string,
  maxLength: number
): SafeTaskSpecNormalizationError {
  return {
    code: "STRING_TOO_LONG",
    message: `"${field}" exceeds maximum length of ${maxLength} characters`,
    field,
  };
}

function tooLargeError(
  field: string,
  maxCount: number
): SafeTaskSpecNormalizationError {
  return {
    code: "ARRAY_TOO_LARGE",
    message: `"${field}" exceeds maximum item count of ${maxCount}`,
    field,
  };
}

/**
 * Trim a string value. Returns the trimmed string.
 * If the input is undefined or null, returns undefined.
 */
function trimString(value: string | undefined | null): string | undefined {
  if (value === undefined || value === null) return undefined;
  return value.trim();
}

/**
 * Trim all strings in an array and remove empty/whitespace-only entries.
 */
function trimAndFilterArray(items: string[] | undefined | null): string[] {
  if (!Array.isArray(items)) return [];
  const trimmed = items
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .filter((s) => s.length > 0);
  return trimmed;
}

/**
 * Deduplicate an array of strings while preserving order.
 */
function deduplicateArray(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

/**
 * Check total JSON byte size of a spec against the limit.
 */
function checkSpecSize(spec: SafeTaskSpec): SafeTaskSpecNormalizationError | null {
  const json = JSON.stringify(spec);
  const bytes = new TextEncoder().encode(json).length;
  if (bytes > MAX_SPEC_SIZE_BYTES) {
    return {
      code: "OVERSIZE_SPEC",
      message: `SafeTaskSpec exceeds maximum size of ${MAX_SPEC_SIZE_BYTES} bytes (actual: ${bytes} bytes)`,
    };
  }
  return null;
}

/**
 * Validate an array item count against a limit.
 */
function checkArrayCount(
  items: string[],
  maxCount: number,
  field: string
): SafeTaskSpecNormalizationError | null {
  if (items.length > maxCount) {
    return tooLargeError(field, maxCount);
  }
  return null;
}

/**
 * Validate string length against a limit.
 */
function checkStringLength(
  value: string | undefined,
  maxLength: number,
  field: string
): SafeTaskSpecNormalizationError | null {
  if (value !== undefined && value.length > maxLength) {
    return tooLongError(field, maxLength);
  }
  return null;
}

// ── Main Normalizer ────────────────────────────────────────────────────────

/**
 * Normalize a SafeTaskSpec deterministically.
 *
 * Processing steps:
 * 1. Check total spec size (reject if oversized)
 * 2. Trim id and userGoal (reject if trimmed to empty)
 * 3. Normalize inputScope (trim strings, deduplicate, filter, enforce limits)
 * 4. Normalize outputPolicy (trim targetPath, enforce limits)
 * 5. Normalize allowedActions (trim, deduplicate, filter, enforce limits)
 * 6. Normalize forbiddenActions (trim, deduplicate, filter, enforce limits)
 * 7. Normalize missingInfo (trim, filter, enforce limits)
 * 8. Normalize safe defaults (auditRequired, boolean fields)
 * 9. Validate normalized spec with validateSafeTaskSpec
 * 10. Return result
 *
 * @param spec - A previously parsed SafeTaskSpec
 * @returns NormalizationResult with ok flag, optional spec, and errors
 */
export function normalizeSafeTaskSpec(
  spec: SafeTaskSpec
): SafeTaskSpecNormalizationResult {
  const errors: SafeTaskSpecNormalizationError[] = [];

  // ── Step 1: Check spec size ──────────────────────────────────────────
  const sizeError = checkSpecSize(spec);
  if (sizeError) {
    errors.push(sizeError);
    return { ok: false, errors };
  }

  // ── Step 2: Trim id and userGoal ─────────────────────────────────────
  const trimmedId = trimString(spec.id);
  if (trimmedId === undefined || trimmedId.length === 0) {
    errors.push({
      code: "ID_TRIMMED_TO_EMPTY",
      message: '"id" is empty or becomes empty after trimming',
      field: "id",
    });
  }

  const trimmedUserGoal = trimString(spec.userGoal);
  if (trimmedUserGoal === undefined || trimmedUserGoal.length === 0) {
    errors.push({
      code: "USER_GOAL_TRIMMED_TO_EMPTY",
      message: '"userGoal" is empty or becomes empty after trimming',
      field: "userGoal",
    });
  }

  // Check id length
  if (trimmedId && trimmedId.length > MAX_ID_LENGTH) {
    errors.push(tooLongError("id", MAX_ID_LENGTH));
  }

  // Check userGoal length
  if (trimmedUserGoal && trimmedUserGoal.length > MAX_USER_GOAL_LENGTH) {
    errors.push(tooLongError("userGoal", MAX_USER_GOAL_LENGTH));
  }

  // If id or userGoal failed critically, return early
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  // ── Step 3: Normalize inputScope ─────────────────────────────────────
  const inputScope = spec.inputScope;

  // Normalize files
  const normalizedFiles = deduplicateArray(
    trimAndFilterArray(inputScope.files)
  );
  const filesCountError = checkArrayCount(normalizedFiles, MAX_FILES_COUNT, "inputScope.files");
  if (filesCountError) {
    errors.push(filesCountError);
  }
  let filesTruncated = false;
  if (normalizedFiles.length > MAX_FILES_COUNT) {
    normalizedFiles.length = MAX_FILES_COUNT;
    filesTruncated = true;
  }

  // Check individual file path lengths
  for (let i = 0; i < normalizedFiles.length; i++) {
    const pathError = checkStringLength(normalizedFiles[i], MAX_PATH_LENGTH, `inputScope.files[${i}]`);
    if (pathError) {
      errors.push(pathError);
    }
  }

  // Normalize folders
  const normalizedFolders = deduplicateArray(
    trimAndFilterArray(inputScope.folders)
  );
  const foldersCountError = checkArrayCount(normalizedFolders, MAX_FOLDERS_COUNT, "inputScope.folders");
  if (foldersCountError) {
    errors.push(foldersCountError);
  }
  if (normalizedFolders.length > MAX_FOLDERS_COUNT) {
    normalizedFolders.length = MAX_FOLDERS_COUNT;
  }

  // Check individual folder path lengths
  for (let i = 0; i < normalizedFolders.length; i++) {
    const pathError = checkStringLength(normalizedFolders[i], MAX_PATH_LENGTH, `inputScope.folders[${i}]`);
    if (pathError) {
      errors.push(pathError);
    }
  }

  // Normalize text
  const trimmedText = trimString(inputScope.text);
  const textLengthError = checkStringLength(trimmedText, MAX_TEXT_LENGTH, "inputScope.text");
  if (textLengthError) {
    errors.push(textLengthError);
  }

  // ── Step 4: Normalize outputPolicy ───────────────────────────────────
  const outputPolicy = spec.outputPolicy;

  const trimmedTargetPath = trimString(outputPolicy.targetPath);
  const targetPathError = checkStringLength(trimmedTargetPath, MAX_TARGET_PATH_LENGTH, "outputPolicy.targetPath");
  if (targetPathError) {
    errors.push(targetPathError);
  }

  // ── Step 5: Normalize allowedActions ─────────────────────────────────
  const normalizedAllowed = deduplicateArray(
    trimAndFilterArray(spec.allowedActions)
  );
  const allowedCountError = checkArrayCount(normalizedAllowed, MAX_ALLOWED_ACTIONS_COUNT, "allowedActions");
  if (allowedCountError) {
    errors.push(allowedCountError);
  }
  if (normalizedAllowed.length > MAX_ALLOWED_ACTIONS_COUNT) {
    normalizedAllowed.length = MAX_ALLOWED_ACTIONS_COUNT;
  }

  // Check individual action lengths
  for (let i = 0; i < normalizedAllowed.length; i++) {
    const actionError = checkStringLength(normalizedAllowed[i], MAX_ACTION_LENGTH, `allowedActions[${i}]`);
    if (actionError) {
      errors.push(actionError);
    }
  }

  // ── Step 6: Normalize forbiddenActions ───────────────────────────────
  const normalizedForbidden = deduplicateArray(
    trimAndFilterArray(spec.forbiddenActions)
  );
  const forbiddenCountError = checkArrayCount(normalizedForbidden, MAX_FORBIDDEN_ACTIONS_COUNT, "forbiddenActions");
  if (forbiddenCountError) {
    errors.push(forbiddenCountError);
  }
  if (normalizedForbidden.length > MAX_FORBIDDEN_ACTIONS_COUNT) {
    normalizedForbidden.length = MAX_FORBIDDEN_ACTIONS_COUNT;
  }

  // Check individual action lengths
  for (let i = 0; i < normalizedForbidden.length; i++) {
    const actionError = checkStringLength(normalizedForbidden[i], MAX_ACTION_LENGTH, `forbiddenActions[${i}]`);
    if (actionError) {
      errors.push(actionError);
    }
  }

  // ── Step 7: Normalize missingInfo ────────────────────────────────────
  const normalizedMissingInfo = deduplicateArray(
    trimAndFilterArray(spec.missingInfo)
  );
  const missingInfoCountError = checkArrayCount(normalizedMissingInfo, MAX_MISSING_INFO_COUNT, "missingInfo");
  if (missingInfoCountError) {
    errors.push(missingInfoCountError);
  }
  if (normalizedMissingInfo.length > MAX_MISSING_INFO_COUNT) {
    normalizedMissingInfo.length = MAX_MISSING_INFO_COUNT;
  }

  // Check individual missingInfo item lengths
  for (let i = 0; i < normalizedMissingInfo.length; i++) {
    const itemError = checkStringLength(normalizedMissingInfo[i], MAX_MISSING_INFO_LENGTH, `missingInfo[${i}]`);
    if (itemError) {
      errors.push(itemError);
    }
  }

  // If any length/count errors occurred, return them
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  // ── Step 8: Build normalized spec ────────────────────────────────────
  const normalized: SafeTaskSpec = {
    id: trimmedId!,
    userGoal: trimmedUserGoal!,
    category: spec.category,
    riskType: spec.riskType,
    inputScope: {
      files: normalizedFiles,
      folders: normalizedFolders,
      text: trimmedText !== undefined ? (trimmedText.length > 0 ? trimmedText : undefined) : undefined,
    },
    outputPolicy: {
      mode: spec.outputPolicy.mode,
      targetPath: trimmedTargetPath !== undefined ? (trimmedTargetPath.length > 0 ? trimmedTargetPath : undefined) : undefined,
      allowOverwrite: spec.outputPolicy.allowOverwrite,
    },
    allowedActions: normalizedAllowed,
    forbiddenActions: normalizedForbidden,
    executionMode: spec.executionMode,
    requiresPreview: spec.requiresPreview,
    requiresConfirmation: spec.requiresConfirmation,
    auditRequired: spec.auditRequired,
    missingInfo: normalizedMissingInfo,
  };

  // ── Step 9: Enforce safe defaults ────────────────────────────────────
  // Force auditRequired to true
  normalized.auditRequired = true;

  // If riskType is not overwrite_modify, force allowOverwrite to false
  if (normalized.riskType !== "overwrite_modify") {
    normalized.outputPolicy.allowOverwrite = false;
  }

  // If requiresConfirmation is false for non-read_only, that's a safety invariant failure
  if (normalized.riskType !== "read_only" && normalized.requiresConfirmation === false) {
    errors.push({
      code: "SAFETY_INVARIANT_FAILURE",
      message: `non-read_only risk "${normalized.riskType}" must have requiresConfirmation=true`,
      field: "requiresConfirmation",
    });
  }

  // ── Step 10: Validate normalized spec ─────────────────────────────────
  const validation = validateSafeTaskSpec(normalized);
  if (!validation.valid) {
    for (const issue of validation.issues) {
      errors.push({
        code: "INVALID_AFTER_NORMALIZATION",
        message: issue,
      });
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, spec: normalized };
}