/**
 * shared/dependencyInstallRuntime.ts — Dependency Install Runtime Protocol v0
 *
 * Pure shared protocol types, builders, and validators for the Dependency
 * Install Runtime. This defines the controlled protocol that later allows
 * the main Runtime boundary to perform actual installation.
 *
 * Phase A only — protocol definition:
 * - No subprocess
 * - No shell command
 * - No filesystem mutation
 * - No dependency installation
 * - No IPC/main/preload changes
 * - No renderer command construction
 * - No Runtime execution
 * - No bypass of Runtime Gate
 * - No package name free text from UI
 * - No persisted metadata schema change
 */

// ── Status ──────────────────────────────────────────────────────────────────

/**
 * DependencyInstallRuntimeStatus — lifecycle status of a dependency install
 * runtime request.
 *
 * - "blocked":            Request cannot proceed, blocked by a condition
 * - "ready":              Request is validated and ready for installation
 * - "installing":         Installation is in progress (future use)
 * - "verifying":          Verification is in progress (future use)
 * - "succeeded":          Installation and verification completed successfully
 * - "failed":             Installation or verification failed
 * - "recovery_required":  Installation failed and manual recovery is needed
 */
export type DependencyInstallRuntimeStatus =
  | "blocked"
  | "ready"
  | "installing"
  | "verifying"
  | "succeeded"
  | "failed"
  | "recovery_required";

// ── Source ──────────────────────────────────────────────────────────────────

/**
 * DependencyInstallRuntimeSource — the origin that authorized this runtime
 * install request.
 *
 * - "confirmed_install_confirmation":  User confirmed via install confirmation
 * - "gate_approved_runtime_flow":      Runtime Gate approved the flow
 */
export type DependencyInstallRuntimeSource =
  | "confirmed_install_confirmation"
  | "gate_approved_runtime_flow";

// ── Package Manager ─────────────────────────────────────────────────────────

/**
 * DependencyInstallRuntimePackageManager — supported package managers.
 *
 * Only "pip" and "npm" are allowlisted.
 */
export type DependencyInstallRuntimePackageManager =
  | "pip"
  | "npm";

// ── Candidate ───────────────────────────────────────────────────────────────

/**
 * DependencyInstallRuntimeCandidate — a single dependency candidate for
 * installation. The packageName is sourced from structured candidate input,
 * NOT from arbitrary UI free text.
 *
 * No command/shell/args/executable fields allowed.
 */
export interface DependencyInstallRuntimeCandidate {
  /** Unique identifier for this candidate */
  id: string;
  /** Package name (sourced from candidate input, not free text) */
  packageName: string;
  /** Package manager (allowlisted: pip or npm) */
  packageManager: DependencyInstallRuntimePackageManager;
  /** Human-readable reason for why this dependency is needed */
  reason: string;
  /** ID linking to the install confirmation that produced this candidate */
  sourceConfirmationId: string;
  /** ID linking to the original requirement review candidate */
  sourceCandidateId: string;
}

// ── Request ─────────────────────────────────────────────────────────────────

/**
 * DependencyInstallRuntimeRequest — a validated request to perform dependency
 * installation. Contains candidates and source authorization metadata.
 *
 * No command/shell/args/executable fields allowed anywhere.
 */
export interface DependencyInstallRuntimeRequest {
  /** Unique request identifier */
  id: string;
  /** Current status of this request */
  status: DependencyInstallRuntimeStatus;
  /** Source authorization that created this request */
  source: DependencyInstallRuntimeSource;
  /** Gate decision ID that approved this request */
  gateDecisionId: string;
  /** Confirmation ID from the install confirmation phase */
  confirmationId: string;
  /** Dependency candidates to install */
  candidates: DependencyInstallRuntimeCandidate[];
  /** ISO timestamp when the request was created */
  createdAt: string;
}

// ── Verification Result ─────────────────────────────────────────────────────

/**
 * DependencyInstallVerificationResult — the result of verifying that a
 * dependency was successfully installed.
 */
export interface DependencyInstallVerificationResult {
  /** Candidate ID this verification applies to */
  candidateId: string;
  /** Package name that was verified */
  packageName: string;
  /** Package manager used */
  packageManager: DependencyInstallRuntimePackageManager;
  /** Whether verification passed */
  verified: boolean;
  /** Human-readable message about the verification result */
  message: string;
}

// ── Result ──────────────────────────────────────────────────────────────────

/**
 * DependencyInstallRuntimeResult — the final result of a dependency install
 * runtime request.
 *
 * No command/shell/args/executable fields allowed anywhere.
 */
export interface DependencyInstallRuntimeResult {
  /** Original request ID */
  requestId: string;
  /** Final status */
  status: DependencyInstallRuntimeStatus;
  /** IDs of candidates that were successfully installed */
  installedCandidateIds: string[];
  /** IDs of candidates that failed to install */
  failedCandidateIds: string[];
  /** Verification results for each candidate */
  verificationResults: DependencyInstallVerificationResult[];
  /** Optional message explaining recovery steps if recovery is required */
  recoveryMessage?: string;
}

// ── Request Input ───────────────────────────────────────────────────────────

/**
 * Input for createDependencyInstallRuntimeRequest.
 * packageName is sourced from structured candidate input, not free text.
 */
export interface DependencyInstallRuntimeRequestInput {
  /** Unique request identifier */
  id: string;
  /** Source authorization that created this request */
  source: DependencyInstallRuntimeSource;
  /** Gate decision ID that approved this request */
  gateDecisionId: string;
  /** Confirmation ID from the install confirmation phase */
  confirmationId: string;
  /** Dependency candidates to install */
  candidates: DependencyInstallRuntimeCandidate[];
}

// ── Result Input ────────────────────────────────────────────────────────────

/**
 * Input for createDependencyInstallRuntimeResult.
 */
export interface DependencyInstallRuntimeResultInput {
  /** Original request ID */
  requestId: string;
  /** IDs of candidates that were successfully installed */
  installedCandidateIds: string[];
  /** IDs of candidates that failed to install */
  failedCandidateIds: string[];
  /** Verification results for each candidate */
  verificationResults: DependencyInstallVerificationResult[];
  /** Optional message explaining recovery steps */
  recoveryMessage?: string;
}

// ── Validation Result ───────────────────────────────────────────────────────

/**
 * DependencyInstallRuntimeValidation — the result of validating a request.
 */
export interface DependencyInstallRuntimeValidation {
  /** Whether the request is valid */
  valid: boolean;
  /** Human-readable reason if invalid */
  reason?: string;
}

// ── Predicates ──────────────────────────────────────────────────────────────

/**
 * Checks whether a source value is a valid DependencyInstallRuntimeSource.
 */
export function isValidDependencyInstallRuntimeSource(
  value: string,
): value is DependencyInstallRuntimeSource {
  return (
    value === "confirmed_install_confirmation" ||
    value === "gate_approved_runtime_flow"
  );
}

/**
 * Checks whether a package manager value is allowlisted.
 */
export function isValidDependencyInstallRuntimePackageManager(
  value: string,
): value is DependencyInstallRuntimePackageManager {
  return value === "pip" || value === "npm";
}

// ── Create Request ──────────────────────────────────────────────────────────

/**
 * createDependencyInstallRuntimeRequest — creates a ready runtime request
 * from validated input.
 *
 * Pure function — operates only on provided data.
 *
 * @param input - The request input
 * @returns A DependencyInstallRuntimeRequest with status "ready"
 */
export function createDependencyInstallRuntimeRequest(
  input: DependencyInstallRuntimeRequestInput,
): DependencyInstallRuntimeRequest {
  return {
    id: input.id,
    status: "ready",
    source: input.source,
    gateDecisionId: input.gateDecisionId,
    confirmationId: input.confirmationId,
    candidates: [...input.candidates],
    createdAt: new Date().toISOString(),
  };
}

// ── Validate Request ────────────────────────────────────────────────────────

/**
 * validateDependencyInstallRuntimeRequest — validates a runtime request
 * against all defined rules.
 *
 * Validation rules:
 * - source must be confirmed_install_confirmation or gate_approved_runtime_flow
 * - gateDecisionId is required
 * - confirmationId is required
 * - candidates must not be empty
 * - packageManager must be allowlisted: pip or npm only
 * - packageName must come from candidate input
 * - candidate ids must be unique
 * - no command string field is allowed anywhere
 * - no shell field is allowed anywhere
 * - no args field is allowed anywhere
 * - no executable field is allowed anywhere
 *
 * Pure function — operates only on provided data.
 *
 * @param request - The request to validate
 * @returns A DependencyInstallRuntimeValidation result
 */
export function validateDependencyInstallRuntimeRequest(
  request: DependencyInstallRuntimeRequest,
): DependencyInstallRuntimeValidation {
  // ── Source must be valid ──────────────────────────────────────────────────
  if (!isValidDependencyInstallRuntimeSource(request.source)) {
    return {
      valid: false,
      reason: `Source must be "confirmed_install_confirmation" or "gate_approved_runtime_flow", got "${request.source}"`,
    };
  }

  // ── gateDecisionId is required ────────────────────────────────────────────
  if (!request.gateDecisionId || request.gateDecisionId.trim() === "") {
    return { valid: false, reason: "gateDecisionId is required" };
  }

  // ── confirmationId is required ────────────────────────────────────────────
  if (!request.confirmationId || request.confirmationId.trim() === "") {
    return { valid: false, reason: "confirmationId is required" };
  }

  // ── Candidates must not be empty ─────────────────────────────────────────
  if (!request.candidates || request.candidates.length === 0) {
    return { valid: false, reason: "candidates must not be empty" };
  }

  // ── Candidate IDs must be unique ─────────────────────────────────────────
  const candidateIds = request.candidates.map((c) => c.id);
  const uniqueCandidateIds = new Set(candidateIds);
  if (candidateIds.length !== uniqueCandidateIds.size) {
    return { valid: false, reason: "candidate ids must be unique" };
  }

  // ── Validate each candidate ───────────────────────────────────────────────
  for (const candidate of request.candidates) {
    // packageManager must be allowlisted
    if (!isValidDependencyInstallRuntimePackageManager(candidate.packageManager)) {
      return {
        valid: false,
        reason: `Unsupported package manager "${candidate.packageManager}". Must be "pip" or "npm"`,
      };
    }

    // packageName must come from candidate input (non-empty)
    if (!candidate.packageName || candidate.packageName.trim() === "") {
      return { valid: false, reason: "packageName is required for each candidate" };
    }

    // No command/shell/args/executable fields — enforced structurally by the
    // interface. Check the object for any unexpected fields at runtime.
    const forbiddenKeys: string[] = ["command", "shell", "args", "executable"];
    for (const key of forbiddenKeys) {
      if (key in candidate) {
        return {
          valid: false,
          reason: `Forbidden field "${key}" found in candidate "${candidate.id}"`,
        };
      }
    }
  }

  // ── Check for forbidden fields on the request itself ──────────────────────
  const requestForbiddenKeys: string[] = ["command", "shell", "args", "executable"];
  for (const key of requestForbiddenKeys) {
    if (key in request) {
      return {
        valid: false,
        reason: `Forbidden field "${key}" found on request`,
      };
    }
  }

  return { valid: true };
}

// ── Create Result ───────────────────────────────────────────────────────────

/**
 * createDependencyInstallRuntimeResult — creates a runtime result from input.
 *
 * Pure function — operates only on provided data.
 *
 * @param input - The result input
 * @returns A DependencyInstallRuntimeResult with computed status
 */
export function createDependencyInstallRuntimeResult(
  input: DependencyInstallRuntimeResultInput,
): DependencyInstallRuntimeResult {
  const hasFailures =
    input.failedCandidateIds && input.failedCandidateIds.length > 0;

  const allVerified =
    input.verificationResults.length > 0 &&
    input.verificationResults.every((v) => v.verified);

  let status: DependencyInstallRuntimeStatus;

  if (!hasFailures && allVerified) {
    status = "succeeded";
  } else if (hasFailures) {
    status = "recovery_required";
  } else {
    // Has verification results but not all verified
    const anyFailedVerification = input.verificationResults.some((v) => !v.verified);
    status = anyFailedVerification ? "recovery_required" : "failed";
  }

  return {
    requestId: input.requestId,
    status,
    installedCandidateIds: [...input.installedCandidateIds],
    failedCandidateIds: [...input.failedCandidateIds],
    verificationResults: [...input.verificationResults],
    recoveryMessage: status === "recovery_required" ? input.recoveryMessage : undefined,
  };
}

// ── Requires Recovery ───────────────────────────────────────────────────────

/**
 * requiresDependencyInstallRecovery — checks whether a runtime result
 * requires recovery.
 *
 * Pure function — operates only on provided data.
 *
 * @param result - The runtime result
 * @returns true if recovery is required
 */
export function requiresDependencyInstallRecovery(
  result: DependencyInstallRuntimeResult,
): boolean {
  return result.status === "recovery_required";
}