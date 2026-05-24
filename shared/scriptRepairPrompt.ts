/**
 * Script Repair Prompt Builder v0
 *
 * Converts a ScriptRepairRequest into a deterministic AI repair prompt string.
 *
 * This is a pure, dependency-light helper module with no side effects.
 * It does NOT:
 *   - Call AI
 *   - Modify scripts
 *   - Execute scripts
 *   - Add retry logic
 *   - Modify execution lifecycle
 *   - Import renderer, main, Electron, database, or Node APIs
 *
 * Usage:
 *   const prompt = buildScriptRepairPrompt(request);
 *   // Forward prompt string to future AI repair pipeline
 */

import type { ScriptRepairRequest } from "./scriptRepairRequest";

// ── Section Helpers ─────────────────────────────────────────────────────────

/**
 * Build the "Role" section of the prompt.
 */
function buildRoleSection(): string {
  return [
    "## Role",
    "You are an expert script repair assistant. Your only job is to repair a broken script within a strictly defined scope.",
  ].join("\n");
}

/**
 * Build the "Task" section of the prompt.
 */
function buildTaskSection(): string {
  return [
    "## Task",
    "Given the original script and its error information, produce a corrected version of the script that fixes the reported issue. Do not change the user's original intent.",
  ].join("\n");
}

/**
 * Build the "Language" section of the prompt.
 */
function buildLanguageSection(language: string): string {
  return ["## Language", `The script is written in: ${language}`].join("\n");
}

/**
 * Build the "Repair Scope" section of the prompt.
 */
function buildRepairScopeSection(repairScope: string): string {
  return [
    "## Repair Scope",
    `You must ONLY repair within this scope: ${repairScope}.`,
    "Do not make changes outside of this scope.",
  ].join("\n");
}

/**
 * Build the "Error Summary" section of the prompt.
 */
function buildErrorSummarySection(
  errorClassification: ScriptRepairRequest["errorClassification"],
): string {
  const parts: string[] = ["## Error Summary"];

  parts.push(`Type: ${errorClassification.type}`);
  parts.push(`Summary: ${errorClassification.summary}`);
  parts.push(`Detail: ${errorClassification.detail}`);

  if (errorClassification.line !== undefined) {
    parts.push(`Line: ${errorClassification.line}`);
  }

  return parts.join("\n");
}

/**
 * Build the "Original Script" section of the prompt.
 */
function buildOriginalScriptSection(originalScript: string): string {
  return ["## Original Script", originalScript].join("\n");
}

/**
 * Build the "Forbidden Changes" section of the prompt.
 *
 * Uses request.forbiddenChanges directly. Does NOT hardcode a separate list.
 */
function buildForbiddenChangesSection(forbiddenChanges: string[]): string {
  const parts: string[] = ["## Forbidden Changes"];

  for (const rule of forbiddenChanges) {
    parts.push(`- ${rule}`);
  }

  return parts.join("\n");
}

/**
 * Build the "Output Format" section of the prompt.
 */
function buildOutputFormatSection(): string {
  return [
    "## Output Format",
    "- Output only the repaired script code.",
    "- Do NOT wrap the code in markdown fences (```).",
    "- Do NOT include any explanations, comments about changes, or extra text.",
    "- The output must be a standalone script ready to execute.",
  ].join("\n");
}

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * Build a deterministic AI repair prompt from a ScriptRepairRequest.
 *
 * The prompt includes these sections in stable order:
 *   1. Role
 *   2. Task
 *   3. Language
 *   4. Repair Scope
 *   5. Error Summary
 *   6. Original Script
 *   7. Forbidden Changes
 *   8. Output Format
 *
 * Determinism guarantee: For the same input, this function always returns the
 * same output. No randomness, no timestamps, no mutable global state.
 *
 * Purity guarantee: This function does NOT mutate the input request object
 * or any of its nested properties.
 *
 * @param request - A valid ScriptRepairRequest
 * @returns A formatted prompt string ready to send to an AI model
 */
export function buildScriptRepairPrompt(request: ScriptRepairRequest): string {
  const sections: string[] = [
    buildRoleSection(),
    buildTaskSection(),
    buildLanguageSection(request.language),
    buildRepairScopeSection(request.repairScope),
    buildErrorSummarySection(request.errorClassification),
    buildOriginalScriptSection(request.originalScript),
    buildForbiddenChangesSection(request.forbiddenChanges),
    buildOutputFormatSection(),
  ];

  return sections.join("\n\n");
}