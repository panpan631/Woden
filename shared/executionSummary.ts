/**
 * ExecutionSummary — shared Execution Summary placeholder protocol
 *
 * Pure types for the Execution Summary panel shown after Runtime Gate Review
 * confirms, before real execution is added.
 *
 * This is a pure type module:
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * ExecutionSummary is NOT execution data.
 * It is a placeholder UX surface for pre-execution status display.
 */

// ── Execution Summary Status ────────────────────────────────────────────

/**
 * ExecutionSummaryStatus — lifecycle status of an execution summary.
 *
 * All statuses are determined by the controlled runtime pipeline.
 * For v0 placeholder: only "not_started" is used.
 *
 * - "not_started": No execution has been initiated
 * - "running":     Execution is in progress
 * - "success":     Execution completed successfully
 * - "failed":      Execution failed with errors
 * - "cancelled":   Execution was cancelled by user
 */
export type ExecutionSummaryStatus =
  | "not_started"
  | "running"
  | "success"
  | "failed"
  | "cancelled";

// ── Input Summary ───────────────────────────────────────────────────────

/**
 * ExecutionSummaryInputSummary — summarized input/output metadata
 * for the execution request.
 */
export interface ExecutionSummaryInputSummary {
  /** Path or identifier of the input file */
  inputFile?: string;
  /** Target directory for output files */
  outputDirectory?: string;
  /** Expected output file name */
  outputFileName?: string;
  /** Extra requirements or notes from the user */
  extraRequirements?: string;
}

// ── Safety Confirmation ─────────────────────────────────────────────────

/**
 * ExecutionSummarySafety — safety confirmation fields.
 *
 * All fields default to the safe placeholder values.
 * For v0, all fields are literal: gate reviewed, no execution happened.
 */
export interface ExecutionSummarySafety {
  /** Whether the request passed Runtime Gate Review */
  gateReviewed: boolean;
  /** Whether any scripts have been executed (always false for v0) */
  executed: false;
  /** Whether any files have been written (always false for v0) */
  filesWritten: false;
  /** Whether any dependencies have been installed (always false for v0) */
  dependenciesInstalled: false;
}

// ── Execution Summary Draft ─────────────────────────────────────────────

/**
 * ExecutionSummaryDraft — complete placeholder draft for the Execution
 * Summary panel.
 *
 * This is NOT a real execution result. It is a pre-execution UX surface.
 * All status fields are fixed until real execution is added in a later phase.
 */
export interface ExecutionSummaryDraft {
  /** Skill identifier */
  skillId: string;
  /** Skill display name */
  skillName: string;
  /** Skill category */
  category: string;
  /** Current execution status */
  status: ExecutionSummaryStatus;
  /** Summarized input/output metadata */
  inputSummary: ExecutionSummaryInputSummary;
  /** Safety confirmation flags */
  safety: ExecutionSummarySafety;
}

// ── Default factory ────────────────────────────────────────────────────

/**
 * createPlaceholderExecutionSummaryDraft — creates a default placeholder
 * ExecutionSummaryDraft with "not_started" status and safe defaults.
 *
 * Pure function — operates only on provided data.
 *
 * @param skillId - Skill identifier
 * @param skillName - Skill display name
 * @param category - Skill category
 * @param inputSummary - Optional input summary overrides
 * @returns A new ExecutionSummaryDraft with placeholder values
 */
export function createPlaceholderExecutionSummaryDraft(
  skillId: string = "",
  skillName: string = "",
  category: string = "",
  inputSummary?: Partial<ExecutionSummaryInputSummary>,
): ExecutionSummaryDraft {
  return {
    skillId,
    skillName,
    category,
    status: "not_started",
    inputSummary: {
      inputFile: inputSummary?.inputFile ?? "",
      outputDirectory: inputSummary?.outputDirectory ?? "",
      outputFileName: inputSummary?.outputFileName ?? "",
      extraRequirements: inputSummary?.extraRequirements ?? "",
    },
    safety: {
      gateReviewed: true,
      executed: false,
      filesWritten: false,
      dependenciesInstalled: false,
    },
  };
}