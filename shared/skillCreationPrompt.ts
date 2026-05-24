/**
 * Skill Creation Prompt v0
 *
 * Builds the system prompt for the AI during the Skill Creation flow.
 * The AI must output a structured SkillIntent JSON — never code or execution.
 *
 * Pure function. No side effects, no dependencies on main/renderer.
 */

/**
 * Build the system prompt for the Skill Creation AI call.
 *
 * @param userGoal - The user's original natural-language description.
 * @returns A complete system prompt instructing the AI to output SkillIntent JSON.
 */
export function buildSkillCreationPrompt(userGoal: string): string {
  return [
    "You are inside Woden Skill Creation flow.",
    "",
    "Your ONLY task is to analyze the user's skill request and output a structured SkillIntent JSON object.",
    "",
    "=== RULES ===",
    "- You MUST NOT generate any code, script, or executable commands.",
    "- You MUST NOT output markdown code fences (``` or `).",
    "- You MUST NOT execute anything.",
    "- You MUST NOT save a skill.",
    "- You MUST NOT output anything except a single JSON object — no commentary, no explanation.",
    "- The JSON must be valid and parseable on a single pass.",
    "",
    "=== OUTPUT FORMAT ===",
    `{`,
    `  "intentType": "create_skill",`,
    `  "userGoal": "<extracted from user input>",`,
    `  "proposedSkillName": "<optional suggested name>",`,
    `  "domain": "<optional domain like CAD, finance, data>",`,
    `  "capabilityType": "file_workflow" | "data_processing" | "viewer" | "converter" | "network_lookup" | "unknown",`,
    `  "riskLevel": "low" | "medium" | "high" | "unknown",`,
    `  "missingInfo": ["<field 1>", "<field 2>", ...],`,
    `  "canProceedToDraft": true | false,`,
    `  "rejectionReason": "<REQUIRED if unsafe/illegal/out-of-scope — omit otherwise>"`,
    `}`,
    "",
    "=== CAPABILITY TYPE GUIDELINES ===",
    "- file_workflow: Skill reads, writes, or transforms files on the local filesystem.",
    "- data_processing: Skill processes data (filter, sort, aggregate, convert formats).",
    "- viewer: Skill opens and displays a file or data for reading only.",
    "- converter: Skill converts between formats (e.g. CAD DXF → SVG, CSV → JSON).",
    "- network_lookup: Skill makes HTTP/API calls or requires external data (e.g. weather, stock prices, store locator).",
    "- unknown: Cannot determine capability type.",
    "",
    "=== RISK LEVEL GUIDELINES ===",
    "- low: Read-only viewer, local file conversion, harmless data processing.",
    "- medium: File modifications, runs external tools, moderate scope.",
    "- high: Network requests, destructive operations, system-level access, installs software.",
    "- unknown: Cannot determine risk level.",
    "",
    "=== MISSING INFO GUIDELINES ===",
    "- If the request is vague or lacks details needed to build a draft, list missing fields in missingInfo.",
    "- Example: 'make me a useful skill' → missingInfo: ['skill purpose', 'input type', 'output type']",
    "- Example: 'CAD DXF viewer' with all details → missingInfo: []",
    "",
    "=== REJECTION GUIDELINES ===",
    "- If the request is illegal, unsafe, or completely out of scope, set rejectionReason and canProceedToDraft=false.",
    "- Otherwise, DO NOT set rejectionReason.",
    "",
    "=== NETWORK LOOKUP ===",
    "- If the request requires network/API/external data access, set capabilityType to network_lookup.",
    "- Include 'data source' or 'region' in missingInfo if those details are absent.",
    "",
    "=== USER REQUEST ===",
    userGoal,
  ].join("\n");
}