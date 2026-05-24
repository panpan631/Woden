/**
 * SkillRiskClassifier v0
 *
 * Centralized risk classification logic for SkillDraft.
 * Removes scattered keyword heuristics from SkillDraft creation.
 * Returns deterministic classification results.
 *
 * This is a pure shared module:
 * - No UI
 * - No IPC
 * - No database
 * - No execution
 * - No side effects
 *
 * Ownership: shared/ only
 */

import type { SkillIntent } from "./skillCreationState";

// ── SkillDraftRiskType ────────────────────────────────────────────────────────
// Defined here to break circular dependency with skillDraft.ts.
// Re-exported from skillDraft.ts for consumer convenience.

export type SkillDraftRiskType =
  | "read_only"
  | "new_output"
  | "overwrite_modify"
  | "delete"
  | "dependency_install"
  | "network_lookup"
  | "unknown";

// ── Risk Classification Result ───────────────────────────────────────────────

export interface RiskClassificationResult {
  riskType: SkillDraftRiskType;
  isReadOnly: boolean;
  allowsOverwrite: boolean;
  requiresNetwork: boolean;
  requiresDependencies: boolean;
  authorityBoundary: AuthorityBoundary;
}

export type AuthorityBoundary =
  | "local_read_only"
  | "local_modify"
  | "external_network"
  | "dependency_install"
  | "shell_system_access";

// ── Authority boundary mapping ───────────────────────────────────────────────

/**
 * Map a SkillDraftRiskType to an AuthorityBoundary.
 *
 * Rules:
 * - read_only            → local_read_only
 * - new_output           → local_modify
 * - overwrite_modify     → local_modify
 * - delete               → local_modify
 * - dependency_install   → dependency_install
 * - network_lookup       → external_network
 * - unknown              → local_read_only (most restrictive default)
 */
export function mapRiskTypeToAuthorityBoundary(
  riskType: SkillDraftRiskType
): AuthorityBoundary {
  switch (riskType) {
    case "read_only":
      return "local_read_only";
    case "new_output":
    case "overwrite_modify":
    case "delete":
      return "local_modify";
    case "dependency_install":
      return "dependency_install";
    case "network_lookup":
      return "external_network";
    case "unknown":
      return "local_read_only";
    default:
      return "local_read_only";
  }
}

// ── Risk type derivation ─────────────────────────────────────────────────────

/**
 * Derive a SkillDraftRiskType from a SkillIntent's capabilityType, riskLevel,
 * and content.
 *
 * Centralized mapping rules:
 * - viewer capability → read_only
 * - data_processing/converter with no destructive indicators → new_output
 * - file modification indicators → overwrite_modify
 * - delete/destructive indicators → delete
 * - dependency installation indicators → dependency_install
 * - network_lookup → network_lookup
 * - unknown → unknown
 *
 * @param intent - The parsed SkillIntent
 * @returns A deterministic SkillDraftRiskType
 */
export function classifyRiskType(intent: SkillIntent): SkillDraftRiskType {
  const goal = intent.userGoal.toLowerCase();
  const name = (intent.proposedSkillName ?? "").toLowerCase();
  const combined = `${goal} ${name}`;

  // ── Delete/destructive indicators (highest priority) ──────────────
  if (
    /\b(delete|remove|uninstall|destroy|wipe|clean.*all|purge|erase|truncate)\b/.test(combined)
  ) {
    return "delete";
  }

  // ── Network lookup ────────────────────────────────────────────────
  if (intent.capabilityType === "network_lookup") {
    return "network_lookup";
  }

  // ── Shell/system access indicators ────────────────────────────────
  if (
    /\b(shell|terminal|command|exec|spawn|run.*script|execute|system.*call)\b/.test(combined)
  ) {
    return "dependency_install";
  }

  // ── Viewer capability ─────────────────────────────────────────────
  if (intent.capabilityType === "viewer") {
    return "read_only";
  }

  // ── Dependency install ────────────────────────────────────────────
  if (
    /\b(install|download.*dep|npm install|pip install|setup.*env|apt.*install|brew.*install)\b/.test(
      combined
    )
  ) {
    return "dependency_install";
  }

  // ── Overwrite/modify indicators ───────────────────────────────────
  if (
    /\b(edit|modify|update|overwrite|change|convert.*over|replace|patch|rewrite)\b/.test(
      combined
    )
  ) {
    return "overwrite_modify";
  }

  // ── Converter/data_processing ─────────────────────────────────────
  if (
    intent.capabilityType === "converter" ||
    intent.capabilityType === "data_processing"
  ) {
    return "new_output";
  }

  // ── Default to unknown for file_workflow or unknown capability ────
  return "unknown";
}

// ── Comprehensive classification ─────────────────────────────────────────────

/**
 * Perform full risk classification on a SkillIntent.
 *
 * Returns all derived risk properties in a single deterministic result.
 *
 * @param intent - The parsed SkillIntent
 * @returns A complete RiskClassificationResult
 */
export function classifyRisk(intent: SkillIntent): RiskClassificationResult {
  const riskType = classifyRiskType(intent);
  const isReadOnly = riskType === "read_only";
  const allowsOverwrite = riskType === "overwrite_modify";
  const requiresNetwork = riskType === "network_lookup";
  const authorityBoundary = mapRiskTypeToAuthorityBoundary(riskType);

  // Dependency requirement is derived from risk type OR explicit keyword
  const requiresDependencies =
    riskType === "dependency_install" ||
    /\b(npm install|pip install|install.*package|install.*dep)\b/.test(
      intent.userGoal.toLowerCase()
    );

  return {
    riskType,
    isReadOnly,
    allowsOverwrite,
    requiresNetwork,
    requiresDependencies,
    authorityBoundary,
  };
}