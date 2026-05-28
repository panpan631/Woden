/**
 * Woden Controlled Runtime
 *
 * Runtime Authority Rules:
 * - Only official Runtime Executors may execute
 * - Skill JSON must never contain executable scripts
 * - AI does not have execution authority
 * - renderer does not have execution authority
 * - main/runtime is the only execution authority boundary
 */

import {
  getRuntimeExecutor,
  isRuntimePatternAllowed,
} from "./registry/runtimeExecutorRegistry";

import type {
  RuntimeExecutionResult,
  RuntimePlan,
} from "./types/runtimeTypes";

export async function executeRuntimePlan(
  plan: RuntimePlan,
): Promise<RuntimeExecutionResult> {
  if (!isRuntimePatternAllowed(plan.runtimePattern)) {
    return {
      success: false,
      error: `Runtime pattern not allowed: ${plan.runtimePattern}`,
    };
  }

  const executor = getRuntimeExecutor(plan.runtimePattern);

  return executor.execute(plan);
}