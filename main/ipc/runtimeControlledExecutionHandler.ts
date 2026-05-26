/**
 * runtimeControlledExecutionHandler.ts — Main-side handler for Controlled Runtime Execution requests
 *
 * This handler BRIDGES the IPC channel `skill:requestControlledRuntimeExecution`
 * between renderer (via preload) and main.
 *
 * Current Phase 2 scope:
 * - Validates the request against protocol rules
 * - Returns blocked result for mutation actions (write, install, modify, delete)
 * - Allows only read_only and new_output actions
 * - Does NOT execute actual Runtime — this is the main Runtime boundary gate
 *
 * Architecture:
 * - renderer → preload → IPC → main handler → validation → result
 * - main remains sole execution authority
 * - renderer has zero execution authority
 * - AI has zero execution authority
 */

import { ipcMain } from "electron";
import type {
  ControlledRuntimeExecutionRequest,
  ControlledRuntimeExecutionResult,
} from "../../shared/controlledRuntimeExecution";
import {
  canCreateControlledRuntimeExecutionRequest,
  createBlockedControlledRuntimeExecutionResult,
  createControlledRuntimeChainVerification,
} from "../../shared/controlledRuntimeExecution";

/**
 * executeControlledRuntime — validates and processes a Controlled Runtime execution request.
 *
 * Phase 2 behavior:
 * - Validates the request protocol (confirmedByUser, gateDecision, IDs, risk level)
 * - Blocks mutation actions (write, install, modify, delete, overwrite)
 * - Allows only read_only and new_output actions
 * - Returns a summary result — actual execution is deferred to later phases
 *
 * @param request - The validated ControlledRuntimeExecutionRequest from renderer
 * @returns A ControlledRuntimeExecutionResult
 */
export async function executeControlledRuntime(
  request: ControlledRuntimeExecutionRequest,
): Promise<ControlledRuntimeExecutionResult> {
  // 1. Protocol validation — includes Phase 2 chain ID enforcement
  const { valid, reason } = canCreateControlledRuntimeExecutionRequest(request);
  if (!valid) {
    const result = createBlockedControlledRuntimeExecutionResult(request.id, reason || "请求验证失败");
    // Include chain verification for blocked results too
    result.chainVerification = createControlledRuntimeChainVerification(request, false);
    return result;
  }

  // 2. Phase 2 action scope check — only read_only and new_output allowed
  const forbiddenMutationActions = request.allowedActions.filter(
    (action) =>
      action.startsWith("write") ||
      action.startsWith("install") ||
      action.startsWith("modify") ||
      action.startsWith("delete") ||
      action.startsWith("overwrite") ||
      action.startsWith("uninstall") ||
      action === "unrestricted_subprocess" ||
      action === "autonomous_runtime" ||
      action === "multi_step_agent" ||
      action === "freeform_shell",
  );

  if (forbiddenMutationActions.length > 0) {
    const blockedResult: ControlledRuntimeExecutionResult = {
      requestId: request.id,
      state: "blocked",
      summary: [
        {
          action: "操作权限检查",
          status: "failed",
          message: `操作 ${forbiddenMutationActions.join(", ")} 当前阶段不允许执行`,
        },
      ],
      error: {
        code: "ACTION_NOT_ALLOWED",
        message: `Phase 2 不允许以下操作: ${forbiddenMutationActions.join(", ")}`,
        details: "当前 Runtime 执行范围仅允许: read_only, new_output",
      },
    };
    blockedResult.chainVerification = createControlledRuntimeChainVerification(request, false);
    return blockedResult;
  }

  // 3. Determine state based on actions
  const hasReadOnly = request.allowedActions.includes("read_only");
  const hasNewOutput = request.allowedActions.includes("new_output");

  const state = hasReadOnly || hasNewOutput ? "succeeded" : "queued";

  // 4. Build summary with chain steps
  const summaryParts: string[] = [];
  if (hasReadOnly) summaryParts.push("只读操作已批准");
  if (hasNewOutput) summaryParts.push("新建输出已批准");

  const result: ControlledRuntimeExecutionResult = {
    requestId: request.id,
    state,
    summary: [
      {
        action: "请求验证",
        status: "succeeded",
        message: "请求通过验证",
      },
      {
        action: "操作权限检查",
        status: "succeeded",
        message: summaryParts.join("；") || "无操作需要执行",
      },
      {
        action: "Runtime 边界确认",
        status: "succeeded",
        message: "main 已确认执行权限",
      },
    ],
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
  };

  // 5. Attach chain verification — documents full controlled runtime authority chain
  result.chainVerification = createControlledRuntimeChainVerification(request, true);

  return result;
}

/**
 * registerControlledRuntimeExecutionHandler — registers the IPC handler for
 * `skill:requestControlledRuntimeExecution` on the main process.
 *
 * This is the main Runtime boundary: renderer sends a request,
 * main validates and processes it, returns a result.
 *
 * Architecture enforcement:
 * - main = sole execution authority
 * - renderer = zero execution authority
 * - AI = zero execution authority
 */
export function registerControlledRuntimeExecutionHandler(): void {
  ipcMain.handle(
    "skill:requestControlledRuntimeExecution",
    async (
      _event: Electron.IpcMainInvokeEvent,
      request: ControlledRuntimeExecutionRequest,
    ): Promise<ControlledRuntimeExecutionResult> => {
      return executeControlledRuntime(request);
    },
  );
}