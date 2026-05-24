/**
 * SkillDraft → SafeTaskSpec Converter v0.1 (Mapping Layer)
 *
 * Pure shared protocol layer for translating a reviewable SkillDraft
 * into a SafeTaskSpec that the Runtime can process.
 *
 * SkillDraft v0 → SafeTaskSpec is:
 * - A mapping layer / bridge into the Runtime chain
 * - Named separately because it bridges SkillDraft and the Runtime chain
 *
 * This is the bridge between the product-layer draft (SkillDraft v0)
 * and the runtime protocol boundary (SafeTaskSpec).
 *
 * Ownership: shared/ only
 * Not allowed in: renderer/, main/, scripts/, database/
 *
 * Neither phase (v0 nor v0.1) may include:
 * - execution
 * - official registration
 * - scripts
 * - store capability
 * - autonomous orchestration
 *
 * Mapping rules:
 * - viewer + low risk → read_only
 * - converter/data_processing with new output → new_output
 * - file modification → overwrite_modify
 * - delete/destructive → delete
 * - dependency install → dependency_install
 * - network_lookup → read_only (locked down; network in allowedActions)
 *
 * Authority boundary mapping:
 * - local_read_only       → read_only with no network/file write
 * - local_modify          → overwrite_modify or new_output
 * - external_network      → network_request allowed
 * - dependency_install    → install_dependency allowed
 * - shell_system_access   → high risk (mapped to dependency_install as proxy)
 *
 * Determinism guarantees:
 * - No timestamps, randomness, or environment state
 * - Identical input → identical output
 * - Input is NOT mutated
 */

import type { SkillDraft } from "./skillDraft";
import { type SafeTaskSpec, createSafeTaskSpec } from "./safeTaskSpec";
import type { AuthorityBoundary } from "./skillRiskClassifier";

// ── Mapping helpers ──────────────────────────────────────────────────────────

/**
 * Map a SkillDraftRiskType to a SafeTaskSpec risk type.
 *
 * Uses the draft's risk type (from centralized classifier) rather than
 * just the authority boundary, because `local_modify` maps to multiple
 * SafeTaskSpec risk types depending on the operation:
 * - converter/generator → new_output
 * - editor → overwrite_modify
 * - delete → delete
 *
 * For non-local_modify boundaries, authority boundary determines the
 * SafeTaskSpec risk type directly.
 */
function mapDraftRiskTypeToSpecRiskType(
  draft: SkillDraft
): SafeTaskSpec["riskType"] {
  switch (draft.authorityBoundary) {
    case "local_read_only":
      return "read_only";
    case "local_modify":
      // Use the draft's risk type to determine SafeTaskSpec risk type
      switch (draft.riskType) {
        case "read_only":
          return "read_only";
        case "new_output":
          return "new_output";
        case "overwrite_modify":
          return "overwrite_modify";
        case "delete":
          return "delete";
        case "unknown":
          return "unknown";
        default:
          return "overwrite_modify";
      }
    case "external_network":
      return "read_only"; // locked down by default; network in allowedActions
    case "dependency_install":
      return "dependency_install";
    case "shell_system_access":
      return "dependency_install"; // high risk proxy
    default:
      return "read_only";
  }
}

/**
 * Map a SkillDraftRiskType to a SafeTaskSpec category.
 */
function mapCategory(
  draft: SkillDraft
): SafeTaskSpec["category"] {
  switch (draft.riskType) {
    case "read_only":
      return "document";
    case "new_output":
      return "document";
    case "overwrite_modify":
      return "file";
    case "delete":
      return "file";
    case "dependency_install":
      return "script";
    case "network_lookup":
      return "unknown";
    case "unknown":
      return "unknown";
    default:
      return "unknown";
  }
}

/**
 * Map output mode from SkillDraft properties.
 *
 * Rules:
 * - local_read_only         → "none"
 * - local_modify + viewer   → "none"
 * - local_modify + converter → "new_file"
 * - local_modify + editor   → "modify_existing"
 * - external_network        → "none"
 * - dependency_install      → "none"
 * - shell_system_access     → "none"
 */
function mapOutputMode(draft: SkillDraft): SafeTaskSpec["outputPolicy"]["mode"] {
  switch (draft.authorityBoundary) {
    case "local_read_only":
      return "none";
    case "local_modify": {
      // Determine based on capability category
      if (draft.capabilityCategory === "generator" || draft.capabilityCategory === "converter") {
        return "new_file";
      }
      if (draft.capabilityCategory === "editor" || draft.riskType === "overwrite_modify") {
        return "modify_existing";
      }
      if (draft.riskType === "delete") {
        return "none";
      }
      return "new_file";
    }
    case "external_network":
      return "none";
    case "dependency_install":
      return "none";
    case "shell_system_access":
      return "none";
    default:
      return "none";
  }
}

/**
 * Build allowed actions for the SafeTaskSpec from the SkillDraft.
 *
 * Uses authority boundary to determine network access.
 * network_lookup drafts explicitly allow network_request.
 */
function buildAllowedActions(draft: SkillDraft): string[] {
  const actions: string[] = [];

  // Start with read_file for all non-destructive tasks
  if (!draft.forbiddenActions.includes("read_file") && draft.authorityBoundary !== "external_network") {
    actions.push("read_file");
  }

  for (const action of draft.allowedActions) {
    if (!actions.includes(action)) {
      actions.push(action);
    }
  }

  // If the authority boundary is external_network, explicitly allow network_request
  if (draft.authorityBoundary === "external_network" && !actions.includes("network_request")) {
    actions.push("network_request");
  }

  // If the authority boundary is dependency_install, explicitly allow install_dependency
  if (draft.authorityBoundary === "dependency_install" && !actions.includes("install_dependency")) {
    actions.push("install_dependency");
  }

  return actions;
}

/**
 * Build forbidden actions for the SafeTaskSpec from the SkillDraft.
 *
 * Always includes default forbidden actions unless the draft explicitly
 * allows them via its authority boundary.
 */
function buildForbiddenActions(draft: SkillDraft): string[] {
  const forbidden: string[] = [];

  // Base forbidden actions
  forbidden.push("delete");
  forbidden.push("overwrite_without_confirmation");
  forbidden.push("permission_bypass");
  forbidden.push("hidden_background_execution");

  // Add network_access as forbidden unless authority is external_network
  if (draft.authorityBoundary !== "external_network") {
    forbidden.push("network_access");
  }

  // Add draft-specific forbidden actions that map to runtime concepts
  if (draft.forbiddenActions.includes("modify_original")) {
    forbidden.push("modify_original");
  }
  if (draft.forbiddenActions.includes("install_dependency")) {
    forbidden.push("install_dependency");
  }
  if (
    draft.forbiddenActions.includes("network_access") ||
    draft.forbiddenActions.includes("network_access_beyond_install")
  ) {
    if (!forbidden.includes("network_access")) {
      forbidden.push("network_access");
    }
  }

  return forbidden;
}

/**
 * Build input file types as placeholder descriptions for the SafeTaskSpec.
 */
function buildInputFiles(draft: SkillDraft): string[] {
  return draft.inputTypes.map((type) => `*.${type}`);
}

// ── convertSkillDraftToSafeTaskSpec ──────────────────────────────────────────

/**
 * Convert a SkillDraft into a SafeTaskSpec.
 *
 * This is the sole bridge from the product-layer draft to the runtime
 * protocol boundary. The resulting SafeTaskSpec can then be mapped to
 * a RuntimePlan by the existing runtime mapper.
 *
 * Rules:
 * - The draft is NOT mutated
 * - The output is deterministic: identical draft → identical SafeTaskSpec
 * - The SafeTaskSpec carries ALL information needed for the runtime mapper
 * - The runtime mapper will apply its own validation and invariants
 *
 * @param draft - The validated SkillDraft to convert
 * @returns A SafeTaskSpec ready for the runtime mapper
 */
export function convertSkillDraftToSafeTaskSpec(draft: SkillDraft): SafeTaskSpec {
  const riskType = mapDraftRiskTypeToSpecRiskType(draft);
  const category = mapCategory(draft);
  const outputMode = mapOutputMode(draft);
  const allowedActions = buildAllowedActions(draft);
  const forbiddenActions = buildForbiddenActions(draft);
  const inputFiles = buildInputFiles(draft);

  const userGoal = draft.sourceIntentUserGoal;

  return createSafeTaskSpec({
    id: `sd_${draft.id}`,
    userGoal: `${draft.proposedSkillName || "Unnamed Skill"}: ${userGoal}`,
    category,
    riskType,
    files: inputFiles,
    folders: [],
    text: undefined,
    outputMode,
    targetPath: undefined,
    allowedActions,
    forbiddenActions,
    missingInfo: [...draft.missingInfo],
  });
}