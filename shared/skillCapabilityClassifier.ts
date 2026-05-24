/**
 * SkillCapabilityClassifier v0
 *
 * Centralized capability classification logic for SkillDraft.
 * Separates capability types into well-defined categories.
 *
 * Capability categories:
 * - viewer
 * - converter
 * - generator
 * - editor
 * - network_lookup
 * - dependency_install
 * - destructive_operation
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
import type { CapabilityType } from "./skillCreationState";
import type { AuthorityBoundary } from "./skillRiskClassifier";

// ── Capability Categories ─────────────────────────────────────────────────────

/**
 * Refined capability types for SkillDraft protocol hardening.
 * Extends the base CapabilityType from skillCreationState with
 * more granular, operation-focused categories.
 */
export type SkillCapabilityCategory =
  | "viewer"
  | "converter"
  | "generator"
  | "editor"
  | "network_lookup"
  | "dependency_install"
  | "destructive_operation";

// ── Capability Classification Result ─────────────────────────────────────────

export interface CapabilityClassificationResult {
  /** The refined capability category. */
  category: SkillCapabilityCategory;
  /** The original capability type from the intent. */
  originalType: CapabilityType;
  /** Whether this capability is read-only by nature. */
  isReadOnly: boolean;
  /** Whether this capability generates new output/files. */
  generatesOutput: boolean;
  /** Whether this capability modifies existing files. */
  modifiesExisting: boolean;
  /** Whether this capability requires network access. */
  requiresNetwork: boolean;
  /** Whether this capability may perform destructive operations. */
  isDestructive: boolean;
  /** The authority boundary this capability operates within. */
  authorityBoundary: AuthorityBoundary;
  /** Human-readable description of what this capability does. */
  description: string;
}

// ── Authority boundary for capabilities ──────────────────────────────────────

function capabilityToAuthorityBoundary(
  category: SkillCapabilityCategory
): AuthorityBoundary {
  switch (category) {
    case "viewer":
      return "local_read_only";
    case "converter":
    case "generator":
      return "local_modify";
    case "editor":
      return "local_modify";
    case "network_lookup":
      return "external_network";
    case "dependency_install":
      return "dependency_install";
    case "destructive_operation":
      return "local_modify";
  }
}

// ── Capability descriptions ──────────────────────────────────────────────────

function capabilityDescription(category: SkillCapabilityCategory): string {
  switch (category) {
    case "viewer":
      return "Reads and displays file contents without modification";
    case "converter":
      return "Transforms files from one format to another, creating new output";
    case "generator":
      return "Creates new files or content based on input parameters";
    case "editor":
      return "Modifies existing files in-place";
    case "network_lookup":
      return "Retrieves data from external network sources";
    case "dependency_install":
      return "Installs required packages or dependencies";
    case "destructive_operation":
      return "May delete or permanently alter files or system state";
  }
}

// ── Classification Logic ─────────────────────────────────────────────────────

/**
 * Classify a SkillIntent's capability into the refined SkillCapabilityCategory.
 *
 * Mapping rules:
 * - viewer capability       → viewer
 * - converter capability    → converter
 * - data_processing + keywords for generation → generator
 * - network_lookup          → network_lookup
 * - destructive keywords    → destructive_operation
 * - dependency keywords     → dependency_install
 * - file_workflow + modify keywords → editor
 * - default                 → viewer (most restrictive)
 *
 * @param intent - The parsed SkillIntent
 * @returns The refined capability category
 */
export function classifyCapabilityCategory(
  intent: SkillIntent
): SkillCapabilityCategory {
  const goal = intent.userGoal.toLowerCase();
  const combined = `${goal} ${(intent.proposedSkillName ?? "").toLowerCase()}`;

  // ── Direct capability type mapping ─────────────────────────────────
  if (intent.capabilityType === "network_lookup") {
    return "network_lookup";
  }

  if (intent.capabilityType === "viewer") {
    return "viewer";
  }

  if (intent.capabilityType === "converter") {
    return "converter";
  }

  // ── Destructive operation indicators ──────────────────────────────
  if (
    /\b(delete|remove|destroy|wipe|purge|erase|clean.*all|truncate|uninstall)\b/.test(
      combined
    )
  ) {
    return "destructive_operation";
  }

  // ── Dependency install indicators ─────────────────────────────────
  if (
    /\b(install.*dep|npm install|pip install|setup.*env|apt.*install|brew.*install)\b/.test(
      combined
    )
  ) {
    return "dependency_install";
  }

  // ── Generator indicators ──────────────────────────────────────────
  if (
    /\b(create.*new|generate|build|construct|produce|output|render.*new)\b/.test(
      combined
    )
  ) {
    return "generator";
  }

  // ── Editor indicators (modify existing) ───────────────────────────
  if (
    /\b(edit|modify|update|change|overwrite|replace|patch|rewrite|annotate)\b/.test(
      combined
    )
  ) {
    return "editor";
  }

  // ── Data processing → falls through to generator if creating ──────
  if (intent.capabilityType === "data_processing") {
    if (/\b(report|summary|analysis|chart|graph|visualize)\b/.test(combined)) {
      return "generator";
    }
    return "converter";
  }

  // ── Default for file_workflow ─────────────────────────────────────
  if (intent.capabilityType === "file_workflow") {
    if (/\b(read|view|open|display|show|preview)\b/.test(combined)) {
      return "viewer";
    }
    return "editor";
  }

  // ── Fallback ──────────────────────────────────────────────────────
  return "viewer";
}

/**
 * Perform full capability classification on a SkillIntent.
 *
 * Returns all derived capability properties in a single deterministic result.
 *
 * @param intent - The parsed SkillIntent
 * @returns A complete CapabilityClassificationResult
 */
export function classifyCapability(
  intent: SkillIntent
): CapabilityClassificationResult {
  const category = classifyCapabilityCategory(intent);
  const isReadOnly = category === "viewer";
  const generatesOutput =
    category === "converter" || category === "generator";
  const modifiesExisting = category === "editor";
  const requiresNetwork = category === "network_lookup";
  const isDestructive = category === "destructive_operation";
  const authorityBoundary = capabilityToAuthorityBoundary(category);
  const description = capabilityDescription(category);

  return {
    category,
    originalType: intent.capabilityType,
    isReadOnly,
    generatesOutput,
    modifiesExisting,
    requiresNetwork,
    isDestructive,
    authorityBoundary,
    description,
  };
}