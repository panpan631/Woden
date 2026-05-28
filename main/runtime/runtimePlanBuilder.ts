/**
 * RuntimePlan Builder v0
 *
 * Converts declared Skill/runtime input into a safe RuntimePlan.
 * This file must validate runtimePattern and permissions before execution.
 *
 * It must never accept executable code from Skill JSON.
 */

import {
  isRuntimePatternAllowed,
} from "./registry/runtimeExecutorRegistry";

import type {
  RuntimePermission,
  RuntimePlan,
} from "./types/runtimeTypes";

const ALLOWED_PERMISSIONS: RuntimePermission[] = [
  "read_input_file",
  "write_new_output_file",
];

export interface RuntimePlanBuildInput {
  runtimePattern?: string;
  permissions?: string[];
  input?: unknown;
}

export interface RuntimePlanBuildResult {
  success: boolean;
  plan?: RuntimePlan;
  error?: string;
}

function isRuntimePermissionAllowed(
  permission: string,
): permission is RuntimePermission {
  return ALLOWED_PERMISSIONS.includes(permission as RuntimePermission);
}

export function buildRuntimePlan(
  input: RuntimePlanBuildInput,
): RuntimePlanBuildResult {
  if (!input.runtimePattern) {
    return {
      success: false,
      error: "Missing runtimePattern.",
    };
  }

  if (!isRuntimePatternAllowed(input.runtimePattern)) {
    return {
      success: false,
      error: `Runtime pattern not allowed: ${input.runtimePattern}`,
    };
  }

  const permissions = input.permissions ?? [];

  const deniedPermission = permissions.find(
    (permission) => !isRuntimePermissionAllowed(permission),
  );

  if (deniedPermission) {
    return {
      success: false,
      error: `Runtime permission not allowed: ${deniedPermission}`,
    };
  }

  return {
    success: true,
    plan: {
      runtimePattern: input.runtimePattern,
      permissions: permissions as RuntimePermission[],
      input: input.input,
    },
  };
}