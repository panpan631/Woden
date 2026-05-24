/**
 * Runtime Plan Consumption Boundary v0
 *
 * Pure shared module that defines whether a RuntimePlan is safe and
 * eligible to be consumed by future execution code.
 *
 * This is a deterministic assessment layer — it does NOT:
 * - Execute anything
 * - Inspect filesystem
 * - Validate path existence
 * - Call AI
 * - Generate commands or scripts
 * - Mutate the RuntimePlan
 * - Perform repair
 * - Connect to runtime
 *
 * Non-responsibilities (v0):
 * - No UI wiring
 * - No IPC wiring
 * - No execution lifecycle
 * - No database/Vault access
 */

import type { RuntimePlan } from "./runtimePlan";

// ── Exported Types ────────────────────────────────────────────────────────

/**
 * Discriminated union result for plan consumption assessment.
 *
 * - `{ ok: true; decision: RuntimePlanConsumptionDecision }` → safe to consume
 * - `{ ok: false; errors: RuntimePlanConsumptionError[] }` → rejected with reasons
 */
export type RuntimePlanConsumptionResult =
  | { ok: true; decision: RuntimePlanConsumptionDecision }
  | { ok: false; errors: RuntimePlanConsumptionError[] };

/**
 * Consumption decision for an accepted plan.
 */
export type RuntimePlanConsumptionDecision = "approved";

/**
 * A structured error describing why a plan was rejected.
 */
export interface RuntimePlanConsumptionError {
  /** Machine-readable error code. */
  code: string;
  /** Human-readable description. */
  message: string;
  /** Optional path in the RuntimePlan where the issue was found. */
  path?: string;
}

// ── Constants ─────────────────────────────────────────────────────────────

/**
 * The set of field names that are forbidden anywhere in a RuntimePlan
 * at any nesting depth. These represent runtime payloads that must not
 * be present in a plan eligible for consumption.
 */
const FORBIDDEN_FIELD_NAMES = new Set([
  // Timestamp-like
  "createdAt",
  "updatedAt",
  "timestamp",
  "mappedAt",
  "executedAt",
  "completedAt",
  "failedAt",

  // Script/command/prompt execution payloads
  "script",
  "scripts",
  "command",
  "commands",
  "prompt",
  "promptText",
  "promptTemplate",
  "aiReasoning",
  "aiOutput",
  "rawAiOutput",

  // Execution results
  "executionResult",
  "executionResults",
  "stdout",
  "stderr",
  "exitCode",
  "outputFiles",
  "outputData",

  // IPC & UI
  "ipcPayload",
  "ipcChannel",
  "uiState",
  "uiLayout",
  "uiFields",

  // File system metadata
  "fsMetadata",
  "fileMetadata",
  "inode",
  "filePermissions",

  // Repair future fields (forbidden in v0)
  "retryPolicy",
  "rollbackPolicy",
]);

/**
 * Known valid property paths in a RuntimePlan that are exempt from
 * the forbidden-field scan. Any field NOT in this list at the top
 * level will trigger FORBIDDEN_RUNTIME_PAYLOAD if found.
 *
 * This is the whitelist of allowed RuntimePlan top-level keys.
 */
const ALLOWED_TOP_LEVEL_KEYS = new Set([
  "planId",
  "normalizedSpecHash",
  "specId",
  "userGoal",
  "category",
  "riskType",
  "inputFiles",
  "inputFolders",
  "inputText",
  "executionMode",
  "outputMode",
  "targetPath",
  "checkpoints",
  "permissions",
  "repairPolicy",
  "auditRequired",
  "mapperVersion",
]);

/**
 * Known valid sub-keys for nested structures.
 */
const ALLOWED_CHECKPOINT_KEYS = new Set(["id", "type", "required", "requiresApproval"]);

const ALLOWED_PERMISSION_KEYS = new Set([
  "allowOverwrite",
  "allowedActions",
  "forbiddenActions",
  "requiresConfirmation",
  "requiresPreview",
]);

const ALLOWED_REPAIR_KEYS = new Set(["strategy"]);

// ── Helpers ───────────────────────────────────────────────────────────────

/**
 * Scan a value recursively for any forbidden field names.
 * Returns the first path where a forbidden field was found, or null.
 *
 * This does NOT inspect the values of known-nested structures
 * like checkpoints, permissions, or repairPolicy — those have
 * their own schemas and are separately validated.
 */
function findForbiddenField(
  obj: unknown,
  path: string,
  depth: number,
  maxDepth: number,
  visited: Set<unknown>
): string | null {
  if (depth > maxDepth) return null;
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== "object") return null;
  if (visited.has(obj)) return null;
  visited.add(obj);

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      const result = findForbiddenField(obj[i], `${path}[${i}]`, depth + 1, maxDepth, visited);
      if (result) return result;
    }
    return null;
  }

  const record = obj as Record<string, unknown>;

  for (const key of Object.keys(record)) {
    if (FORBIDDEN_FIELD_NAMES.has(key)) {
      return `${path}.${key}`;
    }

    // Recurse into nested objects, but stop at known-schema boundaries
    // to avoid false positives from legitimate nested data
    const val = record[key];
    if (typeof val === "object" && val !== null) {
      // Determine if we should recurse into this value
      const shouldRecurse = (() => {
        // Always recurse into arrays
        if (Array.isArray(val)) return true;
        // Never recurse into null
        if (val === null) return false;
        // Recurse only if not a known-schema boundary
        const knownBoundaries = ["checkpoints", "permissions", "repairPolicy"];
        return !knownBoundaries.includes(key);
      })();

      if (shouldRecurse) {
        const result = findForbiddenField(val, `${path}.${key}`, depth + 1, maxDepth, visited);
        if (result) return result;
      }
    }
  }

  return null;
}

// ── Main Assessment Function ──────────────────────────────────────────────

/**
 * Assess whether a RuntimePlan is safe and eligible for consumption
 * by future execution code.
 *
 * @param plan - The RuntimePlan to assess
 * @returns A discriminated union indicating approval or rejection with reasons
 */
export function assessRuntimePlanConsumption(
  plan: RuntimePlan
): RuntimePlanConsumptionResult {
  const errors: RuntimePlanConsumptionError[] = [];

  // ── 1. Deterministic Identity Checks ──────────────────────────────────

  // planId
  if (!plan.planId || (typeof plan.planId === "string" && plan.planId.trim().length === 0)) {
    errors.push({
      code: "MISSING_PLAN_ID",
      message: "RuntimePlan must have a non-empty planId",
      path: "planId",
    });
  } else if (typeof plan.planId === "string" && !plan.planId.includes("@")) {
    errors.push({
      code: "INVALID_PLAN_ID",
      message: `RuntimePlan planId "${plan.planId}" does not match expected format (hash@version)`,
      path: "planId",
    });
  }

  // normalizedSpecHash
  if (
    !plan.normalizedSpecHash ||
    (typeof plan.normalizedSpecHash === "string" && plan.normalizedSpecHash.trim().length === 0)
  ) {
    errors.push({
      code: "MISSING_NORMALIZED_SPEC_HASH",
      message: "RuntimePlan must have a non-empty normalizedSpecHash",
      path: "normalizedSpecHash",
    });
  } else if (
    typeof plan.normalizedSpecHash === "string" &&
    !/^[0-9a-f]{8}$/i.test(plan.normalizedSpecHash.trim())
  ) {
    errors.push({
      code: "INVALID_NORMALIZED_SPEC_HASH",
      message: `RuntimePlan normalizedSpecHash "${plan.normalizedSpecHash}" is not a valid 8-char hex hash`,
      path: "normalizedSpecHash",
    });
  }

  // version
  if (!plan.mapperVersion || (typeof plan.mapperVersion === "string" && plan.mapperVersion.trim().length === 0)) {
    errors.push({
      code: "MISSING_MAPPER_VERSION",
      message: "RuntimePlan must have a non-empty mapperVersion",
      path: "mapperVersion",
    });
  }

  // ── 2. Forbidden Runtime Payloads ─────────────────────────────────────

  // Scan for forbidden fields at any depth in the plan
  const forbiddenPath = findForbiddenField(plan, "", 0, 10, new Set());
  if (forbiddenPath) {
    errors.push({
      code: "FORBIDDEN_RUNTIME_PAYLOAD",
      message: `RuntimePlan contains a forbidden field at "${forbiddenPath}"`,
      path: forbiddenPath,
    });
  }

  // Deep check in known-schema boundaries for timestamp-like values
  // Checkpoints
  if (plan.checkpoints && Array.isArray(plan.checkpoints)) {
    for (let i = 0; i < plan.checkpoints.length; i++) {
      const cp = plan.checkpoints[i];
      if (cp && typeof cp === "object") {
        for (const cpKey of Object.keys(cp)) {
          if (!ALLOWED_CHECKPOINT_KEYS.has(cpKey)) {
            errors.push({
              code: "FORBIDDEN_RUNTIME_PAYLOAD",
              message: `Checkpoint[${i}] contains unknown field "${cpKey}"`,
              path: `checkpoints[${i}].${cpKey}`,
            });
          }
        }
      }
    }
  }

  // Permissions
  if (plan.permissions && typeof plan.permissions === "object") {
    for (const permKey of Object.keys(plan.permissions)) {
      if (!ALLOWED_PERMISSION_KEYS.has(permKey)) {
        errors.push({
          code: "FORBIDDEN_RUNTIME_PAYLOAD",
          message: `Permissions contains unknown field "${permKey}"`,
          path: `permissions.${permKey}`,
        });
      }
    }
  }

  // Repair policy
  if (plan.repairPolicy && typeof plan.repairPolicy === "object") {
    for (const repairKey of Object.keys(plan.repairPolicy)) {
      if (!ALLOWED_REPAIR_KEYS.has(repairKey)) {
        errors.push({
          code: "FORBIDDEN_RUNTIME_PAYLOAD",
          message: `RepairPolicy contains unknown field "${repairKey}"`,
          path: `repairPolicy.${repairKey}`,
        });
      }
    }
  }

  // ── 3. Repair Policy (v0: placeholder-only) ───────────────────────────

  if (!plan.repairPolicy) {
    errors.push({
      code: "MISSING_REPAIR_POLICY",
      message: "RuntimePlan must have a repairPolicy",
      path: "repairPolicy",
    });
  } else if (plan.repairPolicy.strategy !== "abort") {
    errors.push({
      code: "INVALID_REPAIR_STRATEGY",
      message: `RuntimePlan repairPolicy strategy must be "abort" for v0, got "${plan.repairPolicy.strategy}"`,
      path: "repairPolicy.strategy",
    });
  }

  // Check for v0-forbidden repair fields (retry/rollback)
  if (plan.repairPolicy && typeof plan.repairPolicy === "object") {
    const repairRecord = plan.repairPolicy as unknown as Record<string, unknown>;
    if ("maxRetries" in repairRecord) {
      errors.push({
        code: "FORBIDDEN_REPAIR_FIELD",
        message: "RuntimePlan repairPolicy must not contain maxRetries in v0",
        path: "repairPolicy.maxRetries",
      });
    }
    if ("rollbackSupported" in repairRecord) {
      errors.push({
        code: "FORBIDDEN_REPAIR_FIELD",
        message: "RuntimePlan repairPolicy must not contain rollbackSupported in v0",
        path: "repairPolicy.rollbackSupported",
      });
    }
  }

  // ── 4. Consumability Without SafeTaskSpec Re-read ─────────────────────

  if (!plan.category || (typeof plan.category === "string" && plan.category.trim().length === 0)) {
    errors.push({
      code: "MISSING_CATEGORY",
      message: "RuntimePlan must have a non-empty category",
      path: "category",
    });
  } else if (plan.category === "unknown") {
    errors.push({
      code: "UNKNOWN_CATEGORY",
      message: `RuntimePlan category is "unknown" — task category not resolved`,
      path: "category",
    });
  }

  if (!plan.riskType || (typeof plan.riskType === "string" && plan.riskType.trim().length === 0)) {
    errors.push({
      code: "MISSING_RISK_TYPE",
      message: "RuntimePlan must have a non-empty riskType",
      path: "riskType",
    });
  } else if (plan.riskType === "unknown") {
    errors.push({
      code: "UNKNOWN_RISK_TYPE",
      message: `RuntimePlan riskType is "unknown" — risk cannot be assessed`,
      path: "riskType",
    });
  }

  // Input scope — at least one source must be present
  if (!plan.inputFiles || !Array.isArray(plan.inputFiles)) {
    errors.push({
      code: "MISSING_INPUT_FILES",
      message: "RuntimePlan must have an inputFiles array",
      path: "inputFiles",
    });
  }

  if (!plan.inputFolders || !Array.isArray(plan.inputFolders)) {
    errors.push({
      code: "MISSING_INPUT_FOLDERS",
      message: "RuntimePlan must have an inputFolders array",
      path: "inputFolders",
    });
  }

  // Check that at least one input source exists
  // TODO: This may become category-dependent in future runtime categories
  // (e.g., a "cleanup" category might not need any input source)
  const hasFiles = Array.isArray(plan.inputFiles) && plan.inputFiles.length > 0;
  const hasFolders = Array.isArray(plan.inputFolders) && plan.inputFolders.length > 0;
  const hasText = typeof plan.inputText === "string" && plan.inputText.trim().length > 0;
  if (!hasFiles && !hasFolders && !hasText) {
    errors.push({
      code: "NO_INPUT_SOURCE",
      message: "RuntimePlan must have at least one input source (files, folders, or text)",
      path: "inputScope",
    });
  }

  // Execution and output modes
  if (!plan.executionMode || (typeof plan.executionMode === "string" && plan.executionMode.trim().length === 0)) {
    errors.push({
      code: "MISSING_EXECUTION_MODE",
      message: "RuntimePlan must have a non-empty executionMode",
      path: "executionMode",
    });
  }

  if (!plan.outputMode || (typeof plan.outputMode === "string" && plan.outputMode.trim().length === 0)) {
    errors.push({
      code: "MISSING_OUTPUT_MODE",
      message: "RuntimePlan must have a non-empty outputMode",
      path: "outputMode",
    });
  }

  // Permission boundary
  if (!plan.permissions || typeof plan.permissions !== "object") {
    errors.push({
      code: "MISSING_PERMISSIONS",
      message: "RuntimePlan must have a permissions object",
      path: "permissions",
    });
  } else {
    const perm = plan.permissions as unknown as Record<string, unknown>;
    const requiredPermFields = [
      "allowOverwrite",
      "allowedActions",
      "forbiddenActions",
      "requiresConfirmation",
      "requiresPreview",
    ];
    const missingFields = requiredPermFields.filter((f) => !(f in perm));
    if (missingFields.length > 0) {
      errors.push({
        code: "MISSING_PERMISSION_FIELD",
        message: `RuntimePlan permissions is missing required field(s): ${missingFields.join(", ")}`,
        path: `permissions.${missingFields[0]}`,
      });
    }
  }

  // ── 5. Safe Execution Gates ──────────────────────────────────────────

  // requiresPreview must be true for non-read_only plans
  // requiresPreview is currently optional for read_only plans in v0.
  // For read_only riskType, the preview gate can be false or missing
  // without triggering PREVIEW_REQUIRED rejection.
  const isReadOnly = plan.riskType === "read_only";
  if (
    plan.permissions &&
    typeof plan.permissions === "object" &&
    "requiresPreview" in plan.permissions &&
    !isReadOnly
  ) {
    const rp = (plan.permissions as unknown as Record<string, unknown>).requiresPreview;
    if (rp !== true) {
      errors.push({
        code: "PREVIEW_REQUIRED",
        message: `RuntimePlan requiresPreview must be true for riskType "${plan.riskType}"`,
        path: "permissions.requiresPreview",
      });
    }
  }

  // requiresConfirmation must be true for non-read_only plans
  if (
    plan.permissions &&
    typeof plan.permissions === "object" &&
    "requiresConfirmation" in plan.permissions &&
    !isReadOnly
  ) {
    const rc = (plan.permissions as unknown as Record<string, unknown>).requiresConfirmation;
    if (rc !== true) {
      errors.push({
        code: "CONFIRMATION_REQUIRED",
        message: `RuntimePlan requiresConfirmation must be true for riskType "${plan.riskType}"`,
        path: "permissions.requiresConfirmation",
      });
    }
  }

  // audit must be required
  if (plan.auditRequired !== true) {
    errors.push({
      code: "AUDIT_REQUIRED",
      message: "RuntimePlan auditRequired must be true",
      path: "auditRequired",
    });
  }

  // networkAccess must be false if the field exists
  if ("networkAccess" in plan) {
    const planRecord = plan as unknown as Record<string, unknown>;
    if (planRecord.networkAccess === true) {
      errors.push({
        code: "NETWORK_ACCESS_FORBIDDEN",
        message: "RuntimePlan must not have networkAccess enabled in v0",
        path: "networkAccess",
      });
    }
  }

  // backgroundExecution must be false if the field exists
  if ("backgroundExecution" in plan) {
    const planRecord = plan as unknown as Record<string, unknown>;
    if (planRecord.backgroundExecution === true) {
      errors.push({
        code: "BACKGROUND_EXECUTION_FORBIDDEN",
        message: "RuntimePlan must not have backgroundExecution enabled in v0",
        path: "backgroundExecution",
      });
    }
  }

  // ── Result ─────────────────────────────────────────────────────────────

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, decision: "approved" };
}