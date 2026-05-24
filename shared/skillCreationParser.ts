/**
 * Skill Creation Parser v0
 *
 * Parses raw AI output into a SkillIntent.
 * Rejects markdown fences, non-JSON, missing required fields,
 * wrong types, and direct code/script/command payloads.
 *
 * Pure function. No side effects.
 */

import type { CapabilityType, RiskLevel, SkillIntent } from "./skillCreationState";

// ── Constants ─────────────────────────────────────────────────────────────────

const VALID_CAPABILITY_TYPES = new Set<CapabilityType>([
  "file_workflow",
  "data_processing",
  "viewer",
  "converter",
  "network_lookup",
  "unknown",
]);

const VALID_RISK_LEVELS = new Set<RiskLevel>([
  "low",
  "medium",
  "high",
  "unknown",
]);

const ALLOWED_FIELDS = new Set([
  "intentType",
  "userGoal",
  "proposedSkillName",
  "domain",
  "capabilityType",
  "riskLevel",
  "missingInfo",
  "canProceedToDraft",
  "rejectionReason",
]);

/**
 * Fields that, if present with non-empty string values, indicate the AI
 * tried to smuggle code/script/command payloads through.
 */
const DANGER_FIELDS = new Set<string>([
  "code",
  "script",
  "command",
  "payload",
  "executable",
  "shell",
  "cmd",
]);

// ── Parse result type ─────────────────────────────────────────────────────────

export interface ParseSkillIntentResult {
  success: boolean;
  /** The parsed intent, if successful. */
  intent?: SkillIntent;
  /** Human-readable error message if parsing failed. */
  error?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

function findDangerousKey(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const match = findDangerousKey(item);
      if (match) {
        return match;
      }
    }
    return null;
  }

  if (!isPlainObject(value)) {
    return null;
  }

  for (const [key, nestedValue] of Object.entries(value)) {
    if (DANGER_FIELDS.has(key.toLowerCase())) {
      return key;
    }

    const match = findDangerousKey(nestedValue);
    if (match) {
      return match;
    }
  }

  return null;
}

/**
 * Strip markdown code fences (```json ... ``` or ``` ... ```) from raw text.
 * If the text is not fenced, returns it unchanged.
 */
function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();

  // Match ```json ... ``` or ``` ... ```
  const fenceMatch = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)```\s*$/);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }

  // Match inline single backticks wrapping the entire string
  const inlineMatch = trimmed.match(/^`([^`]+)`$/);
  if (inlineMatch) {
    return inlineMatch[1].trim();
  }

  return trimmed;
}

// ── Main parser ───────────────────────────────────────────────────────────────

/**
 * Parse raw AI output text into a SkillIntent.
 *
 * Validation rules:
 * 1. Strip markdown fences before parsing.
 * 2. Must be valid JSON.
 * 3. Must be a plain object (not array).
 * 4. Must have required fields: intentType, userGoal, capabilityType, riskLevel,
 *    missingInfo, canProceedToDraft.
 * 5. intentType must be exactly "create_skill".
 * 6. userGoal must be a non-empty string.
 * 7. capabilityType must be one of the valid values.
 * 8. riskLevel must be one of the valid values.
 * 9. missingInfo must be present and must be an array of strings.
 * 10. canProceedToDraft must be a boolean.
 * 11. Reject if any dangerous key appears anywhere in nested objects/arrays.
 * 12. Reject unknown extra top-level keys.
 * 13. proposedSkillName, domain, rejectionReason are optional strings when present.
 * 14. Reject contradictory proceed/rejection/missingInfo combinations.
 */
export function parseSkillIntentJson(rawText: string): ParseSkillIntentResult {
  // ── Step 1: Strip markdown fences ───────────────────────────────────────
  const cleaned = stripMarkdownFences(rawText);

  // ── Step 2: Detect markdown fences that weren't stripped ────────────────
  if (/^```/.test(cleaned) || /```$/.test(cleaned)) {
    return { success: false, error: "Output contains malformed markdown code fences" };
  }

  // ── Step 3: Parse JSON ──────────────────────────────────────────────────
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { success: false, error: "Output is not valid JSON" };
  }

  // ── Step 4: Must be a plain object ──────────────────────────────────────
  if (!isPlainObject(parsed)) {
    return { success: false, error: "Output must be a JSON object, not an array or primitive" };
  }

  const obj = parsed as Record<string, unknown>;

  const dangerousKey = findDangerousKey(obj);
  if (dangerousKey) {
    return {
      success: false,
      error: `Output contains prohibited field "${dangerousKey}" with code/script/command payload`,
    };
  }

  for (const key of Object.keys(obj)) {
    if (!ALLOWED_FIELDS.has(key)) {
      return { success: false, error: `Unknown field is not allowed: ${key}` };
    }
  }

  // ── Step 5: Check required fields ──────────────────────────────────────
  const requiredFields = [
    "intentType",
    "userGoal",
    "capabilityType",
    "riskLevel",
    "missingInfo",
    "canProceedToDraft",
  ] as const;

  for (const field of requiredFields) {
    if (obj[field] === undefined) {
      return { success: false, error: `Missing required field: ${field}` };
    }
  }

  // ── Step 6: intentType must be "create_skill" ───────────────────────────
  if (obj["intentType"] !== "create_skill") {
    return {
      success: false,
      error: `intentType must be "create_skill", got "${String(obj["intentType"])}"`,
    };
  }

  // ── Step 7: userGoal must be a non-empty string ─────────────────────────
  if (!isString(obj["userGoal"]) || obj["userGoal"].trim() === "") {
    return { success: false, error: "userGoal must be a non-empty string" };
  }

  // ── Step 8: capabilityType validation ───────────────────────────────────
  if (!isString(obj["capabilityType"]) || !VALID_CAPABILITY_TYPES.has(obj["capabilityType"] as CapabilityType)) {
    return {
      success: false,
      error: `capabilityType must be one of: ${Array.from(VALID_CAPABILITY_TYPES).join(", ")}`,
    };
  }

  // ── Step 9: riskLevel validation ────────────────────────────────────────
  if (!isString(obj["riskLevel"]) || !VALID_RISK_LEVELS.has(obj["riskLevel"] as RiskLevel)) {
    return {
      success: false,
      error: `riskLevel must be one of: ${Array.from(VALID_RISK_LEVELS).join(", ")}`,
    };
  }

  // ── Step 10: missingInfo validation ──────────────────────────────────────
  let missingInfo: string[];
  if (isStringArray(obj["missingInfo"])) {
    missingInfo = obj["missingInfo"];
  } else {
    return { success: false, error: "missingInfo must be an array of strings" };
  }

  // ── Step 11: canProceedToDraft must be boolean ──────────────────────────
  if (!isBoolean(obj["canProceedToDraft"])) {
    return { success: false, error: "canProceedToDraft must be a boolean" };
  }

  // ── Step 12: Reject danger fields ───────────────────────────────────────
  // ── Step 13: Optional string fields ─────────────────────────────────────
  if (obj["proposedSkillName"] !== undefined && !isString(obj["proposedSkillName"])) {
    return { success: false, error: "proposedSkillName must be a string when provided" };
  }
  const proposedSkillName = isString(obj["proposedSkillName"])
    ? obj["proposedSkillName"].trim() || undefined
    : undefined;

  if (obj["domain"] !== undefined && !isString(obj["domain"])) {
    return { success: false, error: "domain must be a string when provided" };
  }
  const domain = isString(obj["domain"])
    ? obj["domain"].trim() || undefined
    : undefined;

  if (obj["rejectionReason"] !== undefined && !isString(obj["rejectionReason"])) {
    return { success: false, error: "rejectionReason must be a string when provided" };
  }
  if (isString(obj["rejectionReason"]) && obj["rejectionReason"].trim() === "") {
    return { success: false, error: "rejectionReason cannot be empty when provided" };
  }
  const rejectionReason = isString(obj["rejectionReason"])
    ? obj["rejectionReason"].trim()
    : undefined;

  if (obj["canProceedToDraft"] === true && missingInfo.length > 0) {
    return {
      success: false,
      error: "canProceedToDraft cannot be true when missingInfo is non-empty",
    };
  }

  if (obj["canProceedToDraft"] === true && rejectionReason !== undefined) {
    return {
      success: false,
      error: "canProceedToDraft cannot be true when rejectionReason is present",
    };
  }

  // ── Success ──────────────────────────────────────────────────────────────
  const intent: SkillIntent = {
    intentType: "create_skill",
    userGoal: obj["userGoal"].trim(),
    proposedSkillName,
    domain,
    capabilityType: obj["capabilityType"] as CapabilityType,
    riskLevel: obj["riskLevel"] as RiskLevel,
    missingInfo,
    canProceedToDraft: obj["canProceedToDraft"] as boolean,
    rejectionReason,
  };

  return { success: true, intent };
}
