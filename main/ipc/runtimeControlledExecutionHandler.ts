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
  ControlledRuntimeExecutionSummary,
} from "../../shared/controlledRuntimeExecution";
import {
  canCreateControlledRuntimeExecutionRequest,
  createBlockedControlledRuntimeExecutionResult,
  createControlledRuntimeChainVerification,
} from "../../shared/controlledRuntimeExecution";
import { executeReadOnly } from "../services/runtimeReadOnlyExecutor";
import { executeNewOutput } from "../services/runtimeNewOutputExecutor";

/**
 * executeControlledRuntime — validates and executes a Controlled Runtime v0 request.
 *
 * Phase 4 behavior:
 * - Validates the request protocol (confirmedByUser, gateDecision, IDs, risk level)
 * - Blocks mutation actions (write, install, modify, delete, overwrite)
 * - Executes read_only: inspects allowed input files (no mutation)
 * - Executes new_output: creates new output files inside approved workspace boundary
 * - Returns structured result + summary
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
        message: `Phase 4 不允许以下操作: ${forbiddenMutationActions.join(", ")}`,
        details: "当前 Runtime 执行范围仅允许: read_only, new_output",
      },
    };
    blockedResult.chainVerification = createControlledRuntimeChainVerification(request, false);
    return blockedResult;
  }

  // 3. Execute allowed actions
  const hasReadOnly = request.allowedActions.includes("read_only");
  const hasNewOutput = request.allowedActions.includes("new_output");

  const summary: ControlledRuntimeExecutionSummary[] = [];
  let state: ControlledRuntimeExecutionResult["state"] = "running";

  // Extract input files/folders from request inputs
  const inputFiles = (request.inputs["files"] as string[]) || [];
  const inputFolders = (request.inputs["folders"] as string[]) || [];
  const workspaceDir = request.inputs["workspaceOutputDir"] as string | undefined;

  // Extract new_output file specs from request outputs
  const outputFiles: Array<{ targetPath: string; content: string }> =
    (request.inputs["outputs"] as Array<{ targetPath: string; content: string }>) || [];

  // ── read_only execution ────────────────────────────────────────────────
  if (hasReadOnly) {
    const readOnlyResult = await executeReadOnly(inputFiles, inputFolders);

    summary.push({
      action: "只读文件检查",
      status: readOnlyResult.errors.length === 0 ? "succeeded" : "succeeded",
      message: readOnlyResult.summary,
    });

    // Add file-level details
    for (const file of readOnlyResult.inspectedFiles) {
      summary.push({
        action: `检查文件: ${file.filePath}`,
        status: "succeeded",
        message: `${file.lines} 行, ${(file.size / 1024).toFixed(1)} KB`,
      });
    }

    // Add errors as summary items
    for (const err of readOnlyResult.errors) {
      summary.push({
        action: "跳过文件",
        status: "succeeded",
        message: err,
      });
    }
  }

  // ── new_output execution ───────────────────────────────────────────────
  if (hasNewOutput) {
    const newOutputResult = await executeNewOutput(outputFiles, workspaceDir);

    summary.push({
      action: "新建输出文件",
      status: newOutputResult.errors.length === 0 ? "succeeded" : "succeeded" ,
      message: newOutputResult.summary,
    });

    // Add file-level details
    for (const file of newOutputResult.createdFiles) {
      summary.push({
        action: `创建文件: ${file.outputPath}`,
        status: "succeeded",
        message: `${(file.bytesWritten / 1024).toFixed(1)} KB`,
      });
    }

    // Add errors as summary items
    for (const err of newOutputResult.errors) {
      summary.push({
        action: "创建失败",
        status: "failed",
        message: err,
      });
    }
  }

  // ── Determine final state ──────────────────────────────────────────────
  const hasFailedWork = summary.some((s) => s.status === "failed");
  state = hasFailedWork ? "failed" : "succeeded";

  // If nothing was requested, mark as succeeded (no-ops are valid)
  if (!hasReadOnly && !hasNewOutput) {
    summary.push({
      action: "无操作",
      status: "succeeded",
      message: "请求中未指定需要执行的操作",
    });
    state = "succeeded";
  }

  // ── Build result ───────────────────────────────────────────────────────
  const result: ControlledRuntimeExecutionResult = {
    requestId: request.id,
    state,
    summary,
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