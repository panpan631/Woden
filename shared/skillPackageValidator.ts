/**
 * Skill Package Validator v0
 *
 * Validates imported Skill packages for the Woden Runtime.
 * Supports a folder-based or JSON-object skill package format.
 *
 * IMPORTANT: This is NOT a marketplace. This is NOT remote download.
 * This is local import only. No execution, no installation.
 */

// ── Known enum values ─────────────────────────────────────────────────────────

const KNOWN_CATEGORIES = [
  "ai_workflow",
  "file_processing",
  "runtime_tool",
  "data_table",
  "product_doc",
] as const;

export type KnownCategory = (typeof KNOWN_CATEGORIES)[number];

/**
 * UI flow patterns only.
 * runtimePattern is no longer used for legacy import patterns or executor IDs.
 */
const KNOWN_RUNTIME_PATTERNS = [
  "interactive",
  "file_pipeline",
  "hybrid",
  "launcher",
] as const;

export type KnownRuntimePattern = (typeof KNOWN_RUNTIME_PATTERNS)[number];

/**
 * Official Controlled Runtime executor IDs.
 * runtimeExecutor identifies which executor main/runtime should dispatch to.
 */
const KNOWN_EXECUTOR_IDS = [
  "environment_check",
  "markdown_to_word",
] as const;

export type KnownExecutorId = (typeof KNOWN_EXECUTOR_IDS)[number];

const DANGEROUS_FORBIDDEN_ACTIONS = [
  "delete_files",
  "run_unreviewed_script",
] as const;

// ── Skill package JSON format ─────────────────────────────────────────────────

export interface SkillPackageJson {
  schemaVersion: string;
  skillId: string;
  name: string;
  description: string;
  category: string;
  author: string;
  version: string;
  runtimePattern: string;
  runtimeExecutor?: string;
  requiredTools?: string[];
  requiredPermissions?: string[];
  forbiddenActions?: string[];
  inputPreview?: Record<string, unknown>;
  safety?: {
    isReadOnly?: boolean;
    requiresConfirmation?: boolean;
  };
}

// ── Normalized imported skill definition ──────────────────────────────────────

export interface ImportedSkillDefinition {
  /** Unique identifier for the imported skill */
  id: string;
  /** Human-readable name */
  name: string;
  /** Description of what this skill does */
  description: string;
  /** Category classification */
  category: KnownCategory;
  /** Version string (semver recommended) */
  version: string;
  /** Author name */
  author: string;
  /** Runtime execution pattern (UI flow pattern only) */
  runtimePattern: KnownRuntimePattern;
  /** Official Controlled Runtime executor ID (required for runtime_tool category) */
  runtimeExecutor?: KnownExecutorId;
  /** Tools required by this skill (detection only, NOT auto-install) */
  requiredTools: string[];
  /** Permissions the skill needs to operate */
  requiredPermissions: string[];
  /** Actions strictly forbidden for safety */
  forbiddenActions: string[];
  /** Preview of input structure (optional) */
  inputPreview?: Record<string, unknown>;
  /** Safety constraints */
  safety: {
    isReadOnly: boolean;
    requiresConfirmation: boolean;
  };
  /** Import metadata */
  importMeta: {
    importedAt: string;
    status: "imported" | "unwired";
  };
}

// ── Validation result ─────────────────────────────────────────────────────────

export interface SkillPackageValidationResult {
  /** True if the package is valid and can be imported */
  ok: boolean;
  /** Error messages (validation blocking) */
  errors: string[];
  /** Warning messages (non-blocking issues) */
  warnings: string[];
  /** Normalized skill definition if validation passes, undefined otherwise */
  normalizedSkill?: ImportedSkillDefinition;
}

// ── Validator ─────────────────────────────────────────────────────────────────

/**
 * Validate a raw Skill package JSON object.
 *
 * Rules:
 * - schemaVersion must be "1.0"
 * - name is required
 * - category must be a known value
 * - runtimePattern must be a known UI flow pattern value
 * - runtimeExecutor (if provided) must be a known executor ID
 * - runtimeExecutor is required when category === "runtime_tool"
 * - forbiddenActions must include dangerous defaults: delete_files, run_unreviewed_script
 * - imported Skill is marked imported / 未接执行 (via status and kind)
 * - imported Skill cannot bypass Runtime Gate
 * - requiredTools are detection only, not auto-install
 *
 * @param pkg - The raw JSON object of the skill package
 * @returns Validation result with errors, warnings, and optionally normalized skill
 */
export function validateSkillPackage(pkg: unknown): SkillPackageValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // ── Guard: must be an object ─────────────────────────────────────────────
  if (typeof pkg !== "object" || pkg === null || Array.isArray(pkg)) {
    errors.push("Skill 包必须是一个 JSON 对象");
    return { ok: false, errors, warnings };
  }

  const raw = pkg as Record<string, unknown>;

  // ── schemaVersion must be "1.0" ─────────────────────────────────────────
  if (raw.schemaVersion !== "1.0") {
    errors.push(`schemaVersion 必须是 "1.0"，实际值: "${String(raw.schemaVersion ?? "(missing)")}"`);
  }

  // ── name is required ────────────────────────────────────────────────────
  if (!raw.name || typeof raw.name !== "string" || raw.name.trim().length === 0) {
    errors.push("name 字段是必填的");
  }

  // ── skillId is required for dedup ───────────────────────────────────────
  if (!raw.skillId || typeof raw.skillId !== "string" || raw.skillId.trim().length === 0) {
    errors.push("skillId 字段是必填的");
  }

  // ── category must be known ──────────────────────────────────────────────
  if (!raw.category || !KNOWN_CATEGORIES.includes(raw.category as KnownCategory)) {
    errors.push(
      `category 必须是已知值: ${KNOWN_CATEGORIES.join(", ")}，实际值: "${String(raw.category ?? "(missing)")}"`,
    );
  }

  // ── runtimePattern must be known UI flow pattern ───────────────────────
  if (!raw.runtimePattern || !KNOWN_RUNTIME_PATTERNS.includes(raw.runtimePattern as KnownRuntimePattern)) {
    errors.push(
      `runtimePattern 必须是已知值: ${KNOWN_RUNTIME_PATTERNS.join(", ")}，实际值: "${String(raw.runtimePattern ?? "(missing)")}"`,
    );
  }

  // ── runtimeExecutor validation ──────────────────────────────────────────
  const runtimeExecutorRaw = raw.runtimeExecutor;
  const category = raw.category as string | undefined;

  if (runtimeExecutorRaw !== undefined && runtimeExecutorRaw !== null && runtimeExecutorRaw !== "") {
    // If provided, must be a known executor ID
    if (!KNOWN_EXECUTOR_IDS.includes(runtimeExecutorRaw as KnownExecutorId)) {
      errors.push(
        `runtimeExecutor 必须是已知值: ${KNOWN_EXECUTOR_IDS.join(", ")}，实际值: "${String(runtimeExecutorRaw)}"`,
      );
    }
  }

  // runtimeExecutor is required when category === "runtime_tool"
  if (category === "runtime_tool") {
    const hasExecutor =
      runtimeExecutorRaw !== undefined &&
      runtimeExecutorRaw !== null &&
      runtimeExecutorRaw !== "" &&
      KNOWN_EXECUTOR_IDS.includes(runtimeExecutorRaw as KnownExecutorId);
    if (!hasExecutor) {
      errors.push("runtime_tool 类型 Skill 必须提供 runtimeExecutor");
    }
  }

  // ── forbiddenActions must include dangerous defaults ────────────────────
  const forbiddenActions = raw.forbiddenActions;
  if (!Array.isArray(forbiddenActions)) {
    errors.push("forbiddenActions 必须是数组");
  } else {
    for (const required of DANGEROUS_FORBIDDEN_ACTIONS) {
      if (!forbiddenActions.includes(required)) {
        warnings.push(
          `forbiddenActions 应包含危险默认值: ${required}（缺失将自动添加）`,
        );
      }
    }
  }

  // ── description is optional but recommended ─────────────────────────────
  if (!raw.description || typeof raw.description !== "string") {
    warnings.push("description 字段缺失，建议提供描述信息");
  }

  // ── version is optional ─────────────────────────────────────────────────
  const version = typeof raw.version === "string" && raw.version.trim().length > 0
    ? raw.version.trim()
    : "1.0.0";

  // ── author is optional ──────────────────────────────────────────────────
  const author = typeof raw.author === "string" && raw.author.trim().length > 0
    ? raw.author.trim()
    : "unknown";

  // ── requiredTools are detection only ────────────────────────────────────
  const requiredTools: string[] = [];
  if (Array.isArray(raw.requiredTools)) {
    for (const tool of raw.requiredTools) {
      if (typeof tool === "string" && tool.trim().length > 0) {
        requiredTools.push(tool.trim());
      }
    }
  }

  // ── requiredPermissions ─────────────────────────────────────────────────
  const requiredPermissions: string[] = [];
  if (Array.isArray(raw.requiredPermissions)) {
    for (const perm of raw.requiredPermissions) {
      if (typeof perm === "string" && perm.trim().length > 0) {
        requiredPermissions.push(perm.trim());
      }
    }
  }

  // ── Ensure dangerous forbidden actions are present ─────────────────────
  const resolvedForbiddenActions: string[] = [];
  if (Array.isArray(forbiddenActions)) {
    for (const action of forbiddenActions) {
      if (typeof action === "string" && action.trim().length > 0) {
        resolvedForbiddenActions.push(action.trim());
      }
    }
  }
  for (const required of DANGEROUS_FORBIDDEN_ACTIONS) {
    if (!resolvedForbiddenActions.includes(required)) {
      resolvedForbiddenActions.push(required);
    }
  }

  // ── safety ──────────────────────────────────────────────────────────────
  const safetyRaw = raw.safety;
  const safety = {
    isReadOnly: typeof safetyRaw === "object" && safetyRaw !== null
      ? Boolean((safetyRaw as Record<string, unknown>).isReadOnly)
      : false,
    requiresConfirmation: typeof safetyRaw === "object" && safetyRaw !== null
      ? Boolean((safetyRaw as Record<string, unknown>).requiresConfirmation)
      : true,
  };

  // ── inputPreview ────────────────────────────────────────────────────
  const inputPreview = typeof raw.inputPreview === "object" && raw.inputPreview !== null
    ? (raw.inputPreview as Record<string, unknown>)
    : undefined;

  // ── Build normalized skill if no errors ─────────────────────────────
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const skillId = String(raw.skillId).trim();
  const name = String(raw.name).trim();
  const description = typeof raw.description === "string" ? raw.description.trim() : "";
  const categoryVal = raw.category as KnownCategory;
  const runtimePattern = raw.runtimePattern as KnownRuntimePattern;
  const runtimeExecutor = runtimeExecutorRaw !== undefined && runtimeExecutorRaw !== null && runtimeExecutorRaw !== ""
    ? (runtimeExecutorRaw as KnownExecutorId)
    : undefined;

  const normalizedSkill: ImportedSkillDefinition = {
    id: skillId,
    name,
    description,
    category: categoryVal,
    version,
    author,
    runtimePattern,
    runtimeExecutor,
    requiredTools,
    requiredPermissions,
    forbiddenActions: resolvedForbiddenActions,
    inputPreview,
    safety,
    importMeta: {
      importedAt: new Date().toISOString(),
      status: "unwired",
    },
  };

  return {
    ok: true,
    errors: [],
    warnings,
    normalizedSkill,
  };
}