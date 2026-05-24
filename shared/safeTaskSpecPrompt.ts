/**
 * SafeTaskSpec Prompt Builder v0
 *
 * Pure shared module that builds a deterministic prompt string asking an AI
 * model to translate a user request into a SafeTaskSpec JSON object.
 *
 * This module is dependency-light and does not import:
 * - renderer, main, Electron, database, or Node APIs
 * - any UI framework
 * - AI modules
 * - safeTaskSpec (types are re-declared to avoid coupling)
 *
 * Usage:
 *   const prompt = buildSafeTaskSpecPrompt({
 *     userRequest: "Read config file",
 *     availableFiles: ["config.json", ".env"],
 *     availableFolders: ["src/", "tests/"],
 *     workspaceHint: "Node.js project"
 *   });
 *   // → deterministic string with stable sections
 */

// ── Types (mirrored from SafeTaskSpec for dependency isolation) ─────────

export interface BuildPromptParams {
  /** The user's natural-language request */
  userRequest: string;
  /** Optional list of file paths available in context */
  availableFiles?: string[];
  /** Optional list of folder paths available in context */
  availableFolders?: string[];
  /** Optional high-level workspace description */
  workspaceHint?: string;
}

// ── Prompt Sections ───────────────────────────────────────────────────────

/**
 * Build a deterministic, stable prompt string for SafeTaskSpec generation.
 *
 * The output is guaranteed to be identical for identical inputs. Input arrays
 * are not mutated.
 *
 * @param params - Input parameters for the prompt
 * @returns A complete prompt string
 */
export function buildSafeTaskSpecPrompt(
  params: BuildPromptParams
): string {
  // ── Immutable copy of context ──────────────────────────────────────
  const files = params.availableFiles
    ? [...params.availableFiles]
    : undefined;
  const folders = params.availableFolders
    ? [...params.availableFolders]
    : undefined;

  const sections: string[] = [];

  // ── 1. Role ────────────────────────────────────────────────────────
  sections.push(
    [
      "## Role",
      "",
      "You are a safety classification assistant. Your only job is to analyze a user request and output valid JSON conforming to the SafeTaskSpec schema defined below.",
      "",
    ].join("\n")
  );

  // ── 2. Task ────────────────────────────────────────────────────────
  sections.push(
    [
      "## Task",
      "",
      "Translate the user request below into a SafeTaskSpec JSON object. Follow every rule in this prompt exactly. Do not deviate from the schema or the safety rules.",
      "",
    ].join("\n")
  );

  // ── 3. User Request ────────────────────────────────────────────────
  sections.push(
    [
      "## User Request",
      "",
      params.userRequest,
      "",
    ].join("\n")
  );

  // ── 4. Available Context ───────────────────────────────────────────
  const contextLines: string[] = ["## Available Context", ""];

  if (params.workspaceHint !== undefined) {
    contextLines.push(`Workspace hint: ${params.workspaceHint}`);
    contextLines.push("");
  }

  if (files !== undefined && files.length > 0) {
    contextLines.push("Available files:");
    for (const f of files) {
      contextLines.push(`  - ${f}`);
    }
    contextLines.push("");
  }

  if (folders !== undefined && folders.length > 0) {
    contextLines.push("Available folders:");
    for (const d of folders) {
      contextLines.push(`  - ${d}`);
    }
    contextLines.push("");
  }

  if (contextLines.length === 2) {
    // Only the heading and blank line — add "No additional context provided."
    contextLines.push("No additional context provided.");
    contextLines.push("");
  }

  sections.push(contextLines.join("\n"));

  // ── 5. SafeTaskSpec Schema ─────────────────────────────────────────
  sections.push(
    [
      "## SafeTaskSpec Schema",
      "",
      "The output must be a JSON object with the following shape:",
      "",
      "{",
      '  "id": string,',
      '  "userGoal": string,',
      '  "category": "file" | "document" | "spreadsheet" | "script" | "business" | "unknown",',
      '  "riskType": "read_only" | "new_output" | "rename_move" | "overwrite_modify" | "delete" | "dependency_install" | "unknown",',
      '  "inputScope": {',
      '    "files": string[],',
      '    "folders": string[],',
      '    "text"?: string',
      "  },",
      '  "outputPolicy": {',
      '    "mode": "none" | "new_file" | "new_folder" | "modify_existing" | "rename_or_move",',
      '    "targetPath"?: string,',
      '    "allowOverwrite": boolean',
      "  },",
      '  "allowedActions": string[],',
      '  "forbiddenActions": string[],',
      '  "executionMode": "preview_only" | "dry_run_first" | "confirm_before_execute",',
      '  "requiresPreview": boolean,',
      '  "requiresConfirmation": boolean,',
      '  "auditRequired": boolean,',
      '  "missingInfo": string[]',
      "}",
      "",
    ].join("\n")
  );

  // ── 6. Risk Classification Rules ──────────────────────────────────
  sections.push(
    [
      "## Risk Classification Rules",
      "",
      "- category must be one of: file, document, spreadsheet, script, business, unknown",
      "- riskType must be one of: read_only, new_output, rename_move, overwrite_modify, delete, dependency_install, unknown",
      "- executionMode must be one of: preview_only, dry_run_first, confirm_before_execute",
      "- outputPolicy.mode must be one of: none, new_file, new_folder, modify_existing, rename_or_move",
      "- When category or riskType cannot be determined from the user request, use \"unknown\"",
      "- Do not invent file paths that are not present in the available context",
      "",
    ].join("\n")
  );

  // ── 7. Safety Rules ───────────────────────────────────────────────
  sections.push(
    [
      "## Safety Rules",
      "",
      "- requiresConfirmation must be true for all risks except read_only",
      "- auditRequired must always be true",
      "- allowOverwrite must default to false",
      "- Hidden background execution is forbidden",
      "- Missing required information must be placed in the missingInfo array",
      "- Use \"unknown\" for category or riskType when they cannot be determined",
      "",
    ].join("\n")
  );

  // ── 8. Output Format ──────────────────────────────────────────────
  sections.push(
    [
      "## Output Format",
      "",
      "- Output valid JSON only",
      "- Do NOT wrap the JSON in markdown code fences",
      "- Do NOT include any explanation, commentary, or extra text before or after the JSON",
      "- Do NOT invent file paths that are not listed in Available Context",
      "- Place any missing required information into the missingInfo array",
      "- Use \"unknown\" when category or riskType cannot be determined",
      "- requiresConfirmation must be true for all risks except read_only",
      "- auditRequired must always be true",
      "- allowOverwrite must default to false",
      "- Hidden background execution is forbidden",
      "",
    ].join("\n")
  );

  return sections.join("\n");
}