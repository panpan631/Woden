/**
 * Skill Runtime Pattern Definition v0
 *
 * Reusable Skill runtime UI/flow patterns.
 *
 * Many Skills may exist, but their user flow should map to a small number
 * of well-defined patterns. This module defines those patterns and provides
 * deterministic classification logic to assign any Skill to a pattern.
 *
 * This is a pure protocol module:
 * - No I/O, no side effects, no imports from Node.js/Electron
 * - No imports from main/, preload/, renderer/, or database/
 * - Deterministic pure functions only
 * - Importable from both main/ and renderer/
 *
 * Pattern classification ONLY informs UI flow.
 * Pattern classification MUST NOT grant execution authority.
 * Opening a Skill is NOT Runtime execution.
 *
 * Ownership: shared/
 */

// ── Pattern Union ─────────────────────────────────────────────────────────

/**
 * The four core Skill runtime patterns.
 *
 * - interactive:  User input → AI processing → editable result / saved output
 * - file_pipeline: File/folder input → Runtime Preview → User Confirmation → Output file
 * - hybrid:        File/knowledge input + AI interpretation → Runtime Preview → Output
 * - launcher:     Workspace/tool launcher → status/log/result
 */
export type SkillRuntimePattern =
  | "interactive"
  | "file_pipeline"
  | "hybrid"
  | "launcher";

// ── Pattern Definition ────────────────────────────────────────────────────

/**
 * Complete definition of a Skill Runtime Pattern.
 *
 * Each field describes a characteristic of the pattern that informs
 * both the UI flow and the authority requirements.
 */
export interface SkillRuntimePatternDefinition {
  /** The pattern identifier. */
  readonly pattern: SkillRuntimePattern;

  /** Human-readable label (English). */
  readonly label: string;

  /** Human-readable description of what this pattern does. */
  readonly description: string;

  /** Typical input types this pattern handles (e.g. "text", "file", "folder"). */
  readonly typicalInputs: readonly string[];

  /** Typical output types this pattern produces. */
  readonly typicalOutputs: readonly string[];

  /** Whether this pattern requires a Runtime Preview step before execution. */
  readonly requiresRuntimePreview: boolean;

  /** Whether this pattern requires explicit user confirmation before execution. */
  readonly requiresUserConfirmation: boolean;

  /** Whether this pattern may use AI processing. */
  readonly mayUseAI: boolean;

  /** Whether this pattern may read or access files. */
  readonly mayUseFiles: boolean;

  /** Whether this pattern may produce new files as output. */
  readonly mayProduceFiles: boolean;

  /** Whether this pattern may mutate existing files in-place. */
  readonly mayMutateFiles: boolean;

  /**
   * Whether this pattern requires Runtime execution authority.
   * By protocol, Pattern classification MUST NOT grant authority.
   * This field is informational for UI flow only.
   */
  readonly isRuntimeAuthorityRequired: boolean;
}

// ── Pattern Definitions ───────────────────────────────────────────────────

const PATTERN_DEFINITIONS: Record<SkillRuntimePattern, SkillRuntimePatternDefinition> = {
  interactive: {
    pattern: "interactive",
    label: "Interactive",
    description:
      "User provides input, AI processes it, and the result is shown as editable output or saved. " +
      "No filesystem or system operations are involved. This is the simplest and most common pattern.",
    typicalInputs: ["text", "prompt", "parameters"],
    typicalOutputs: ["text", "editable result", "saved output"],
    requiresRuntimePreview: false,
    requiresUserConfirmation: false,
    mayUseAI: true,
    mayUseFiles: false,
    mayProduceFiles: false,
    mayMutateFiles: false,
    isRuntimeAuthorityRequired: false,
  },

  file_pipeline: {
    pattern: "file_pipeline",
    label: "File Pipeline",
    description:
      "A file or folder is provided as input, a Runtime Preview shows what will happen, " +
      "the user confirms, and output files are produced. This pattern always involves filesystem operations.",
    typicalInputs: ["file", "folder", "file pattern"],
    typicalOutputs: ["file", "converted file", "renamed file"],
    requiresRuntimePreview: true,
    requiresUserConfirmation: true,
    mayUseAI: false,
    mayUseFiles: true,
    mayProduceFiles: true,
    mayMutateFiles: true,
    isRuntimeAuthorityRequired: true,
  },

  hybrid: {
    pattern: "hybrid",
    label: "Hybrid",
    description:
      "Combines file/knowledge input with AI interpretation. The AI processes the input " +
      "and produces output that may be saved as files. A Runtime Preview shows the result " +
      "before user confirmation.",
    typicalInputs: ["file", "folder", "knowledge reference", "prompt"],
    typicalOutputs: ["file", "transformed content", "analysis report"],
    requiresRuntimePreview: true,
    requiresUserConfirmation: true,
    mayUseAI: true,
    mayUseFiles: true,
    mayProduceFiles: true,
    mayMutateFiles: false,
    isRuntimeAuthorityRequired: true,
  },

  launcher: {
    pattern: "launcher",
    label: "Launcher",
    description:
      "Launches a workspace tool, external program, or local script. " +
      "Shows status/log/result after launch. This pattern requires user confirmation " +
      "and Runtime authority if launching local programs or scripts.",
    typicalInputs: ["workspace reference", "command", "path"],
    typicalOutputs: ["status", "log", "result", "process output"],
    requiresRuntimePreview: true,
    requiresUserConfirmation: true,
    mayUseAI: false,
    mayUseFiles: false,
    mayProduceFiles: false,
    mayMutateFiles: false,
    isRuntimeAuthorityRequired: true,
  },
};

// ── Classification Input ─────────────────────────────────────────────────

/**
 * Input shape for classifying a Skill into a Runtime Pattern.
 *
 * All fields are optional. Classification uses the available fields
 * to determine the best-fitting pattern deterministically.
 */
export interface SkillRuntimePatternClassificationInput {
  /** The capability type from SkillCapabilityClassifier (e.g. "viewer", "converter"). */
  readonly capabilityType?: string;

  /** The risk type from SkillRiskClassifier (e.g. "low", "medium", "high"). */
  readonly riskType?: string;

  /** Types of input this Skill expects. */
  readonly inputTypes?: readonly string[];

  /** Types of output this Skill produces. */
  readonly outputTypes?: readonly string[];

  /** Whether this Skill may use AI processing. */
  readonly usesAI?: boolean;

  /** Whether this Skill may read or access files. */
  readonly usesFiles?: boolean;

  /** Whether this Skill may use Runtime execution. */
  readonly usesRuntime?: boolean;
}

// ── Classification Logic ─────────────────────────────────────────────────

/**
 * Classify a Skill into a Runtime Pattern based on its characteristics.
 *
 * Classification is deterministic: the same input always produces the same output.
 *
 * Priority order:
 * 1. Capability type hints (strongest signal)
 * 2. Boolean flags (usesAI, usesFiles, usesRuntime)
 * 3. Input/output type patterns
 * 4. Default fallback to "interactive"
 *
 * @param input - The classification input describing the Skill's characteristics.
 * @returns The best-matching SkillRuntimePattern.
 */
export function classifySkillRuntimePattern(
  input: SkillRuntimePatternClassificationInput
): SkillRuntimePattern {
  // ── Step 1: Capability-type-based classification ──────────────
  const cap = input.capabilityType?.toLowerCase();

  if (cap === "dependency_install" || cap === "destructive_operation") {
    return "launcher";
  }

  if (cap === "converter" || cap === "editor") {
    return "file_pipeline";
  }

  if (cap === "network_lookup") {
    return "interactive";
  }

  // ── Step 2: Boolean flag classification ───────────────────────
  const usesAI = input.usesAI ?? false;
  const usesFiles = input.usesFiles ?? false;
  const usesRuntime = input.usesRuntime ?? false;

  if (usesRuntime && !usesFiles && !usesAI) {
    return "launcher";
  }

  if (usesAI && usesFiles) {
    return "hybrid";
  }

  if (usesFiles && !usesAI) {
    return "file_pipeline";
  }

  // ── Step 3: Input/output type patterns ────────────────────────
  const inputTypes = input.inputTypes ?? [];
  const outputTypes = input.outputTypes ?? [];
  const hasFileInput = inputTypes.some(
    (t) => t === "file" || t === "folder"
  );
  const hasFileOutput = outputTypes.some(
    (t) => t === "file" || t === "folder"
  );

  // Check file-type involvement before shortcutting "usesAI && !usesFiles".
  // This prevents premature return to "interactive" when input/output types
  // indicate file handling but usesFiles wasn't explicitly set.
  if (usesAI && !usesFiles) {
    if (!hasFileInput && !hasFileOutput) {
      return "interactive";
    }
    // File types present → fall through to type-based resolution below
  }

  if (hasFileInput || hasFileOutput) {
    // File involvement without AI flag → file_pipeline
    if (!usesAI) {
      return "file_pipeline";
    }
    // File involvement with AI flag → hybrid
    return "hybrid";
  }

  // ── Step 4: Default fallback ──────────────────────────────────
  return "interactive";
}

// ── Pattern Definition Accessor ──────────────────────────────────────────

/**
 * Get the full definition for a given Skill Runtime Pattern.
 *
 * @param pattern - The pattern to look up.
 * @returns The complete pattern definition.
 */
export function getSkillRuntimePatternDefinition(
  pattern: SkillRuntimePattern
): SkillRuntimePatternDefinition {
  return PATTERN_DEFINITIONS[pattern];
}

// ── Utility ──────────────────────────────────────────────────────────────

/**
 * Get all available runtime pattern identifiers.
 *
 * @returns An array of all SkillRuntimePattern values.
 */
export function getAllRuntimePatterns(): readonly SkillRuntimePattern[] {
  return Object.keys(PATTERN_DEFINITIONS) as SkillRuntimePattern[];
}

/**
 * Check if a pattern requires Runtime execution authority.
 *
 * @param pattern - The pattern to check.
 * @returns true if the pattern requires Runtime authority.
 */
export function patternRequiresRuntimeAuthority(
  pattern: SkillRuntimePattern
): boolean {
  return PATTERN_DEFINITIONS[pattern].isRuntimeAuthorityRequired;
}

/**
 * Get the label for a pattern in Chinese.
 * (For UI display purposes.)
 *
 * @param pattern - The pattern to get the Chinese label for.
 * @returns The Chinese label string.
 */
export function getPatternChineseLabel(pattern: SkillRuntimePattern): string {
  switch (pattern) {
    case "interactive":
      return "交互式";
    case "file_pipeline":
      return "文件流程";
    case "hybrid":
      return "混合式";
    case "launcher":
      return "启动器";
  }
}