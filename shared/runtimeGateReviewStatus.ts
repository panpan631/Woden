/**
 * RuntimeGateReviewStatus — shared Runtime Gate Review Status protocol
 *
 * Tracks the lifecycle status of a Gate Review after a RuntimeRequestDraft
 * has been generated. This is a pure type module for v0 review/confirmation
 * layer only.
 *
 * This is a pure protocol module:
 * - No Node.js APIs
 * - No filesystem access
 * - No process operations
 * - No IPC
 * - No Runtime execution
 *
 * RuntimeGateReviewStatus is NOT Runtime execution.
 * It is a v0 Gate Review lifecycle type only.
 */

// ── Review status ───────────────────────────────────────────────────────────

/**
 * RuntimeGateReviewStatus — the lifecycle status of a Gate Review.
 *
 * - "draft_generated":   RuntimeRequestDraft has been created, awaiting review
 * - "reviewing":         User is actively reviewing the draft
 * - "confirmed":         User has confirmed, ready for next phase (v1)
 * - "cancelled":         User cancelled/returned to edit inputs
 * - "blocked_missing_tools": Review blocked due to missing required tools
 */
export type RuntimeGateReviewStatus =
  | "draft_generated"
  | "reviewing"
  | "confirmed"
  | "cancelled"
  | "blocked_missing_tools";

// ── Required Tool ───────────────────────────────────────────────────────────

/**
 * RequiredToolStatus — the availability status of a required tool.
 *
 * - "available":   Tool is installed and available
 * - "missing":     Tool is not installed
 * - "unknown":     Tool availability could not be determined
 */
export type RequiredToolStatus = "available" | "missing" | "unknown";

/**
 * RequiredTool — a tool required by the Runtime request.
 */
export interface RequiredTool {
  /** Tool name (e.g. "python", "pandoc", "node") */
  name: string;
  /** Display label (e.g. "Python", "Pandoc", "Node.js") */
  label: string;
  /** Current availability status */
  status: RequiredToolStatus;
}

// ── Required Permission ─────────────────────────────────────────────────────

/**
 * RequiredPermission — a permission required by the Runtime request.
 */
export interface RequiredPermission {
  /** Permission ID (e.g. "read_input_file", "write_new_output_file") */
  id: string;
  /** Display label (e.g. "读取输入文件", "写入新输出文件") */
  label: string;
  /** Short Chinese description of what this permission allows */
  description: string;
}

// ── Gate Review Draft ───────────────────────────────────────────────────────

/**
 * RuntimeGateReviewDraft — a v0 Gate Review that wraps a RuntimeRequestDraft
 * with review-specific metadata.
 *
 * This is NOT execution data — it is a review/confirmation layer artifact.
 */
export interface RuntimeGateReviewDraft {
  /** The underlying Runtime request draft */
  requestDraft: RuntimeRequestDraft;
  /** Current review lifecycle status */
  status: RuntimeGateReviewStatus;
  /** Skill display name */
  skillName: string;
  /** Skill category */
  skillCategory: string;
  /** Runtime pattern label (e.g. "file_pipeline") */
  runtimePattern: string;
  /** Human-readable "what will be done" descriptions in plain Chinese */
  actionDescriptions: string[];
  /** Required tools for this operation */
  requiredTools: RequiredTool[];
  /** Required permissions for this operation */
  requiredPermissions: RequiredPermission[];
  /** When the draft was generated (ISO timestamp) */
  generatedAt: string;
}

// ── Import from sibling ─────────────────────────────────────────────────────
import type { RuntimeRequestDraft } from "./runtimeRequestDraft";