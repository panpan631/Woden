/**
 * Runtime Boundary Guard Types v0
 *
 * Lightweight protocol-level guard types that define boundary invariants
 * between Skill, Workspace, Runtime, and Renderer layers.
 *
 * These are pure type definitions and assertion helpers only.
 * They do NOT implement any Runtime execution behavior.
 *
 * Rules:
 * - No I/O, no side effects, no imports from Node.js/Electron
 * - No imports from main/, preload/, renderer/, or database/
 * - Deterministic pure functions only
 * - Importable from both main/ and renderer/
 */

// ── Layer Classification ──────────────────────────────────────────────────

/** Which architectural layer owns a given capability or artifact. */
export type RuntimeBoundaryLayer =
  | "skill"       // Skill Hub — capability definition
  | "workspace"   // Workspace — contextual organization, card launcher
  | "runtime"     // Runtime — sole execution authority
  | "renderer"    // Renderer — UI only
  | "shared"      // Shared — protocol types and pure functions
  | "main"        // Main process — IPC, services, system integration
  | "preload"     // Preload — context bridge
  | "database";   // Database — persistence

/** Execution authority level for a given layer or artifact. */
export type ExecutionAuthority =
  | "full"          // Can execute any system operation
  | "confirmed"     // Can execute only after explicit user confirmation
  | "preview"       // Can generate previews but not execute
  | "none";         // No execution authority at all

// ── Boundary Assertions ──────────────────────────────────────────────────

/**
 * Assert that a given layer has no execution authority.
 * This is a runtime check for protocol invariants.
 *
 * @param layer - The layer to check.
 * @param action - Description of the action being attempted (for error message).
 * @throws Error if the layer has execution authority.
 */
export function assertNoExecutionAuthority(
  layer: RuntimeBoundaryLayer,
  action: string
): void {
  const authority = getLayerAuthority(layer);
  if (authority !== "none") {
    throw new Error(
      `[BoundaryViolation] Layer "${layer}" has authority "${authority}" ` +
      `but attempted "${action}". Only layers with authority "none" may perform this action.`
    );
  }
}

/**
 * Assert that a given layer has at least preview authority.
 *
 * @param layer - The layer to check.
 * @param action - Description of the action being attempted (for error message).
 * @throws Error if the layer has no preview or execution authority.
 */
export function assertHasPreviewAuthority(
  layer: RuntimeBoundaryLayer,
  action: string
): void {
  const authority = getLayerAuthority(layer);
  if (authority === "none") {
    throw new Error(
      `[BoundaryViolation] Layer "${layer}" has authority "none" ` +
      `but attempted "${action}". This layer cannot generate previews or execute.`
    );
  }
}

/**
 * Assert that a given layer has confirmed execution authority.
 *
 * @param layer - The layer to check.
 * @param action - Description of the action being attempted (for error message).
 * @throws Error if the layer does not have confirmed or full execution authority.
 */
export function assertHasConfirmedAuthority(
  layer: RuntimeBoundaryLayer,
  action: string
): void {
  const authority = getLayerAuthority(layer);
  if (authority !== "confirmed" && authority !== "full") {
    throw new Error(
      `[BoundaryViolation] Layer "${layer}" has authority "${authority}" ` +
      `but attempted "${action}". Only layers with "confirmed" or "full" authority may perform this action.`
    );
  }
}

// ── Authority Mapping ────────────────────────────────────────────────────

/**
 * Get the execution authority for a given layer.
 *
 * This mapping encodes the architecture boundary rules:
 * - Runtime: full execution authority
 * - Main process: confirmed execution (via IPC + Runtime)
 * - Renderer: preview only (UI surfaces)
 * - Skill, Workspace, Shared: no execution authority
 * - Database: no execution authority
 * - Preload: no execution authority
 */
export function getLayerAuthority(layer: RuntimeBoundaryLayer): ExecutionAuthority {
  switch (layer) {
    case "runtime":
      return "full";
    case "main":
      return "confirmed";
    case "renderer":
      return "preview";
    case "skill":
      return "none";
    case "workspace":
      return "none";
    case "shared":
      return "none";
    case "preload":
      return "none";
    case "database":
      return "none";
  }
}

// ── Protocol Artifact Guards ──────────────────────────────────────────────

/**
 * Represents a protocol artifact in the execution chain.
 * T is the artifact type, Layer is which layer produced it.
 */
export interface ProtocolArtifact<T, Layer extends RuntimeBoundaryLayer> {
  /** The artifact data. */
  readonly data: T;
  /** Which layer produced this artifact. */
  readonly producer: Layer;
  /** The layer that should consume this artifact. */
  readonly consumer: RuntimeBoundaryLayer;
  /** Human-readable description. */
  readonly description: string;
}

/**
 * Verify that a protocol artifact is consumed by the correct layer.
 *
 * @param artifact - The protocol artifact to verify.
 * @returns true if the consumer layer is correct for this artifact type.
 */
export function verifyArtifactConsumer<T, L extends RuntimeBoundaryLayer>(
  artifact: ProtocolArtifact<T, L>
): boolean {
  // The consumer must be different from the producer
  // (layers should not consume their own artifacts)
  if (artifact.producer === artifact.consumer) {
    return false;
  }

  // The consumer must exist in the layer boundary map
  const consumerAuthority = getLayerAuthority(artifact.consumer);
  if (consumerAuthority === "full" || consumerAuthority === "confirmed") {
    return true; // Runtime/Main can consume execution artifacts
  }

  return false;
}

// ── Skill Classification ──────────────────────────────────────────────────

/** Classification of whether a Skill requires Runtime execution. */
export type SkillExecutionKind =
  | "interactive"   // UI + AI only, no Runtime execution needed
  | "runtime";      // Requires Runtime execution via SafeTaskSpec → RuntimePlan

/**
 * Classify a Skill by its execution kind based on whether it has
 * a Runtime binding (SafeTaskSpec + RuntimePlan flow).
 *
 * @param hasRuntimeBinding - Whether the Skill references Runtime capabilities.
 * @returns The classification.
 */
export function classifySkillExecutionKind(
  hasRuntimeBinding: boolean
): SkillExecutionKind {
  return hasRuntimeBinding ? "runtime" : "interactive";
}

// ── Workspace Reference Guard ─────────────────────────────────────────────

/**
 * A Workspace-to-Skill reference.
 * This is a launcher binding, NOT an execution command.
 */
export interface WorkspaceSkillReference {
  /** The Workspace ID. */
  readonly workspaceId: string;
  /** The Skill ID being referenced. */
  readonly skillId: string;
  /** Whether this reference grants execution authority. Always false by protocol. */
  readonly grantsExecutionAuthority: false;
}

/**
 * Verify that a WorkspaceSkillReference does not grant execution authority.
 * This is a protocol invariant check.
 */
export function verifyNoExecutionAuthorityFromReference(
  ref: WorkspaceSkillReference
): boolean {
  return ref.grantsExecutionAuthority === false;
}