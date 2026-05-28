/**
 * Runtime IPC v0 — Controlled Runtime IPC handler
 *
 * This is the only IPC path that may request real runtime execution.
 *
 * Rules:
 * - accepts declared runtimePattern only
 * - rejects unknown runtimePattern
 * - rejects unsafe permissions
 * - never accepts executable script code
 * - delegates only to main/runtime official executors
 */

import { ipcMain } from "electron";

import {
  buildRuntimePlan,
  type RuntimePlanBuildInput,
} from "../runtime/runtimePlanBuilder";
import {
  executeRuntimePlan,
} from "../runtime/runtimeEngine";
import type {
  RuntimeExecutionResult,
} from "../runtime/types/runtimeTypes";

export const RUNTIME_CHANNELS = {
  EXECUTE_CONTROLLED_RUNTIME: "runtime:executeControlledRuntime",
} as const;

/**
 * Controlled Runtime IPC v0
 *
 * This is the only IPC path that may request real runtime execution.
 *
 * Rules:
 * - accepts declared runtimePattern only
 * - rejects unknown runtimePattern
 * - rejects unsafe permissions
 * - never accepts executable script code
 * - delegates only to main/runtime official executors
 */
export function registerRuntimeHandlers(): void {
  ipcMain.handle(
    RUNTIME_CHANNELS.EXECUTE_CONTROLLED_RUNTIME,
    async (
      _event,
      input: RuntimePlanBuildInput,
    ): Promise<RuntimeExecutionResult> => {
      const buildResult = buildRuntimePlan(input);

      if (!buildResult.success || !buildResult.plan) {
        return {
          success: false,
          error: buildResult.error ?? "Failed to build RuntimePlan.",
        };
      }

      return executeRuntimePlan(buildResult.plan);
    },
  );
}