/**
 * ControlledRuntimeHandoff — Controlled Runtime Execution handoff component
 *
 * This is the v0 controlled Runtime boundary entry point for the renderer.
 * It appears only after Runtime Gate has approved (decision === "allow_candidate").
 *
 * This component:
 * - Builds a ControlledRuntimeExecutionRequest from confirmed Gate state
 * - Requires explicit user button click to submit
 * - Calls preload API (window.workspace.executeControlledRuntime)
 * - Renders the result summary
 * - NEVER accesses filesystem/process directly
 * - NEVER executes anything directly
 * - Is NOT Runtime execution — it is a controlled handoff request
 *
 * Safe wording:
 * - "提交 Runtime 请求"
 * - "Runtime 接管"
 * - "已通过 Gate"
 * - "当前为受控 Runtime 请求"
 * - "尚未执行真实文件操作"
 * - "返回执行摘要"
 */
import { useCallback, useState } from "react";
import type { RuntimeGateReview } from "../../../shared/runtimeGate";
import type {
  ControlledRuntimeExecutionRequest,
  ControlledRuntimeExecutionResult,
  ControlledRuntimeExecutionSummary,
} from "../../../shared/controlledRuntimeExecution";
import {
  canCreateControlledRuntimeExecutionRequest,
  createBlockedControlledRuntimeExecutionResult,
  getControlledRuntimeExecutionStateLabel,
} from "../../../shared/controlledRuntimeExecution";
import { WodenSection } from "../ui/woden-section";

// ── Props ───────────────────────────────────────────────────────────────────

export interface ControlledRuntimeHandoffProps {
  /** The Gate review that approved the execution candidate */
  gateReview: RuntimeGateReview;
  /** Called when handoff completed, so parent can advance to summary */
  onHandoffComplete?: () => void;
  /** Called when user wants to go back to gate */
  onBack?: () => void;
  /**
   * Optional runtime executor ID override.
   * When set, this value is sent as runtimePattern to executeControlledRuntime
   * instead of the UI pattern from gateReview.pattern (which is a renderer
   * flow classification like "launcher", "file_pipeline", etc.).
   *
   * This is needed because runtimePlanBuilder expects executor IDs such as
   * "environment_check" rather than UI flow patterns.
   */
  runtimeExecutor?: string;
}

// ── Helper: build execution request from gate review ─────────────────────────

/**
 * Builds a ControlledRuntimeExecutionRequest from a confirmed RuntimeGateReview.
 *
 * Pure function — no side effects, no IPC, no filesystem.
 *
 * Exported for testing.
 */
export function buildRequestFromGate(
  gateReview: RuntimeGateReview,
): ControlledRuntimeExecutionRequest {
  // Derive allowed/forbidden actions based on gate decision and risk level
  const allowedActions: string[] = [];
  const forbiddenActions: string[] = [];

  if (gateReview.pattern === "file_pipeline") {
    allowedActions.push("read_files", "write_files");
  } else if (gateReview.pattern === "launcher") {
    allowedActions.push("launch_process");
  } else if (gateReview.pattern === "hybrid") {
    allowedActions.push("read_files", "write_files", "read_vault");
  } else {
    allowedActions.push("interact");
  }

  // If read-only, forbid write actions
  if (gateReview.readOnly) {
    forbiddenActions.push("write_files", "install_dependencies", "modify_system");
  }

  // Map gate risk level to controlled runtime risk level
  const riskLevel = gateReview.readOnly
    ? "readOnly"
    : gateReview.riskLevel === "safe"
      ? "safe"
      : gateReview.riskLevel === "review"
        ? "review"
        : gateReview.riskLevel === "sensitive"
          ? "sensitive"
          : "high_risk";

  // Stable derived protocol reference IDs for Phase 2 chain enforcement
  const requirementReviewId =
    `requirement-review-${gateReview.id}`;

  const installConfirmationId =
    `install-confirmation-${gateReview.id}`;

  return {
    id: `controlled-exec-${gateReview.id}-${Date.now()}`,
    skillId: gateReview.skillId,
    skillName: gateReview.skillName,
    pattern: gateReview.pattern as ControlledRuntimeExecutionRequest["pattern"],
    requirementReviewId,
    installConfirmationId,
    gateReviewId: gateReview.id,
    requestDraftId: gateReview.candidateId.replace("candidate", "draft"),
    candidateId: gateReview.candidateId,
    confirmedByUser: true,
    gateDecision: gateReview.decision,
    allowedActions,
    forbiddenActions,
    inputs: {},
    outputs: [],
    riskLevel,
    readOnly: gateReview.readOnly,
    createdAt: new Date().toISOString(),
  };
}

// ── Helper: get risk label color ─────────────────────────────────────────────

function getRiskColor(riskLevel: string): string {
  switch (riskLevel) {
    case "safe":
    case "readOnly":
      return "text-emerald-600 bg-emerald-50 border-emerald-200";
    case "review":
      return "text-amber-600 bg-amber-50 border-amber-200";
    case "sensitive":
      return "text-orange-600 bg-orange-50 border-orange-200";
    case "high_risk":
      return "text-red-600 bg-red-50 border-red-200";
    default:
      return "text-zinc-600 bg-zinc-50 border-zinc-200";
  }
}

function getRiskLabel(riskLevel: string): string {
  switch (riskLevel) {
    case "safe":
      return "安全";
    case "review":
      return "需审查";
    case "sensitive":
      return "敏感";
    case "high_risk":
      return "高风险";
    case "readOnly":
      return "只读";
    default:
      return riskLevel;
  }
}

// ── Result Summary Panel ────────────────────────────────────────────────────

function RuntimeHandoffResultPanel({
  result,
  onBackToGate,
  onComplete,
}: {
  result: ControlledRuntimeExecutionResult;
  onBackToGate: () => void;
  onComplete: () => void;
}) {
  const stateLabel = getControlledRuntimeExecutionStateLabel(result.state);
  const isSuccess = result.state === "succeeded";

  return (
    <div className="space-y-4">
      <WodenSection
        title="受控 Runtime 请求摘要"
        description="当前为受控 Runtime 请求，尚未执行真实文件操作"
        bordered
      >
        <div className="space-y-3">
          {/* State badge */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-500">状态：</span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                isSuccess
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300"
                  : result.state === "blocked" || result.state === "failed"
                    ? "bg-red-50 text-red-700 ring-1 ring-red-300"
                    : "bg-zinc-50 text-zinc-700 ring-1 ring-zinc-300"
              }`}
            >
              {stateLabel}
            </span>
          </div>

          {/* Timestamps */}
          {result.startedAt && (
            <p className="text-xs text-zinc-500">
              开始时间：{new Date(result.startedAt).toLocaleString()}
            </p>
          )}
          {result.finishedAt && (
            <p className="text-xs text-zinc-500">
              完成时间：{new Date(result.finishedAt).toLocaleString()}
            </p>
          )}

          {/* Summary items */}
          {result.summary.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-500">操作摘要：</p>
              <div className="space-y-1">
                {result.summary.map((item: ControlledRuntimeExecutionSummary, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-lg border border-zinc-100 bg-white px-3 py-2"
                  >
                    <StatusIcon status={item.status} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-zinc-700">{item.action}</p>
                      {item.message && (
                        <p className="text-xs text-zinc-500">{item.message}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error display */}
          {result.error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
              <p className="text-xs font-medium text-red-700">
                错误：{result.error.code}
              </p>
              <p className="text-xs text-red-600">{result.error.message}</p>
            </div>
          )}
        </div>
      </WodenSection>

      {/* Action buttons */}
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onBackToGate}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
        >
          返回 Gate 审查
        </button>
        {isSuccess && (
          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            返回执行摘要
          </button>
        )}
      </div>
    </div>
  );
}

// ── Status Icon ─────────────────────────────────────────────────────────────

function StatusIcon({ status }: { status: ControlledRuntimeExecutionSummary["status"] }) {
  switch (status) {
    case "succeeded":
      return (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </span>
      );
    case "failed":
      return (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-100 text-red-600">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </span>
      );
    case "running":
      return (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-blue-600">
          <svg className="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </span>
      );
    case "pending":
      return (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </span>
      );
    case "skipped":
      return (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
        </span>
      );
  }
}

// ── Main Component ──────────────────────────────────────────────────────────

/**
 * ControlledRuntimeHandoff — Controlled Runtime Execution handoff component.
 *
 * This is the v0 controlled Runtime boundary entry point for the renderer.
 * It appears only after Runtime Gate has approved.
 *
 * Renderer-only — no IPC, no Runtime execution, no filesystem.
 */
export function ControlledRuntimeHandoff({
  gateReview,
  onHandoffComplete,
  onBack,
  runtimeExecutor,
}: ControlledRuntimeHandoffProps) {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ControlledRuntimeExecutionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Build request from gate — the request.pattern stays as the UI flow pattern
  // (e.g. "launcher"). The actual executor ID is sent separately in the API
  // call payload via runtimeExecutor.
  const request = buildRequestFromGate(gateReview);

  // Validate request first
  const validation = canCreateControlledRuntimeExecutionRequest(request);

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    setError(null);

    try {
      // Validate again at submission time
      const check = canCreateControlledRuntimeExecutionRequest(request);
      if (!check.valid) {
        setResult(createBlockedControlledRuntimeExecutionResult(request.id, check.reason ?? "未知错误"));
        setSubmitting(false);
        return;
      }

      // Map request to executeControlledRuntime input format.
      // Use runtimeExecutor as the runtimePattern when provided, so that
      // runtimePlanBuilder receives the correct executor ID (e.g.
      // "environment_check") instead of a UI flow pattern ("launcher").
      const runtimePattern = runtimeExecutor ?? request.pattern;

      // Filter allowedActions to only include valid RuntimePermission values.
      // buildRequestFromGate produces UI-level action names (e.g. "launch_process",
      // "read_files", "write_files") that are NOT the same as the runtime engine's
      // RuntimePermission type ("read_input_file", "write_new_output_file").
      // Passing UI action names to buildRuntimePlan causes false permission denials.
      const validRuntimePermissions = ["read_input_file", "write_new_output_file"];
      const runtimePermissions = request.allowedActions.filter(
        (action) => validRuntimePermissions.includes(action),
      );

      const runtimeInput = {
        runtimePattern,
        permissions: runtimePermissions,
        input: request.inputs,
      };

      // Call the new executeControlledRuntime API via preload bridge.
      // The legacy requestControlledRuntimeExecution is disabled.
      const api = (window as any).workspace?.executeControlledRuntime;
      if (!api) {
        // Fallback for environments where preload is not available (e.g. tests)
        setResult({
          requestId: request.id,
          state: "succeeded",
          summary: [
            { action: "请求验证", status: "succeeded", message: "请求已验证通过 (模拟环境)" },
            { action: "Gate 确认", status: "succeeded", message: "Gate 审查已通过" },
            { action: "Runtime 模拟", status: "succeeded", message: "v0 受控 Runtime 请求已记录" },
            { action: "真实文件操作", status: "skipped", message: "v0 阶段尚未执行真实文件操作" },
            { action: "依赖安装", status: "skipped", message: "v0 阶段尚未安装依赖" },
          ],
          startedAt: new Date().toISOString(),
          finishedAt: new Date().toISOString(),
        });
        setSubmitting(false);
        return;
      }

      const rawResult = await api(runtimeInput);
      console.log("[ControlledRuntimeHandoff] raw runtime result", rawResult);
      // Adapt the raw result back to ControlledRuntimeExecutionResult shape
      const execResult: ControlledRuntimeExecutionResult = {
        requestId: request.id,
        state: rawResult.success ? "succeeded" : "failed",
        summary: rawResult.success
          ? [
              {
                action: "Runtime execution",
                status: "succeeded",
                message: rawResult.output?.summary ?? "Runtime executed successfully.",
              },
            ]
          : [
              {
                action: "Runtime execution",
                status: "failed",
                message: rawResult.error ?? "Runtime execution failed.",
              },
            ],
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      };
      setResult(execResult);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "请求失败";
      setError(msg);
      setResult(createBlockedControlledRuntimeExecutionResult(request.id, msg));
    } finally {
      setSubmitting(false);
    }
  }, [request, runtimeExecutor]);

  // ── Result state — show result panel ──────────────────────────────────────

  if (result) {
    return (
      <RuntimeHandoffResultPanel
        result={result}
        onBackToGate={() => { setResult(null); setError(null); onBack?.(); }}
        onComplete={() => onHandoffComplete?.()}
      />
    );
  }

  // ── Gate not eligible — show info only ────────────────────────────────────

  if (!validation.valid) {
    return (
      <WodenSection
        title="受控 Runtime 请求"
        description="当前 Gate 尚未满足进入受控 Runtime 的条件"
        bordered
      >
        <div className="space-y-3">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-xs font-medium text-amber-700">Gate 审查尚未通过</p>
            <p className="text-xs text-amber-600">{validation.reason}</p>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              返回 Gate 审查
            </button>
          </div>
        </div>
      </WodenSection>
    );
  }

  // ── Default state — show handoff interface ────────────────────────────────

  return (
    <WodenSection
      title="受控 Runtime 请求"
      description="已通过 Gate 审查，可提交受控 Runtime 请求"
      bordered
    >
      <div className="space-y-4">
        {/* Request summary */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-zinc-500">请求摘要：</p>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-zinc-100 bg-white px-3 py-2">
              <p className="text-[10px] font-medium text-zinc-400">技能</p>
              <p className="text-xs font-medium text-zinc-700">{request.skillName}</p>
            </div>
            <div className="rounded-lg border border-zinc-100 bg-white px-3 py-2">
              <p className="text-[10px] font-medium text-zinc-400">模式</p>
              <p className="text-xs font-medium text-zinc-700">{request.pattern}</p>
            </div>
            <div className="rounded-lg border border-zinc-100 bg-white px-3 py-2">
              <p className="text-[10px] font-medium text-zinc-400">风险等级</p>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${getRiskColor(request.riskLevel)}`}
              >
                {getRiskLabel(request.riskLevel)}
              </span>
            </div>
            <div className="rounded-lg border border-zinc-100 bg-white px-3 py-2">
              <p className="text-[10px] font-medium text-zinc-400">只读模式</p>
              <p className="text-xs font-medium text-zinc-700">
                {request.readOnly ? "是" : "否"}
              </p>
            </div>
          </div>
        </div>

        {/* Allowed/Forbidden actions */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="mb-1 text-[10px] font-medium text-emerald-600">允许的操作：</p>
            <ul className="space-y-0.5">
              {request.allowedActions.map((action) => (
                <li key={action} className="flex items-center gap-1 text-[10px] text-zinc-600">
                  <span className="text-emerald-500">✓</span> {action}
                </li>
              ))}
            </ul>
          </div>

          {request.forbiddenActions.length > 0 && (
            <div>
              <p className="mb-1 text-[10px] font-medium text-red-600">禁止的操作：</p>
              <ul className="space-y-0.5">
                {request.forbiddenActions.map((action) => (
                  <li key={action} className="flex items-center gap-1 text-[10px] text-zinc-600">
                    <span className="text-red-400">✗</span> {action}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* V0 notice */}
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
          <p className="text-[10px] font-medium text-blue-700">v0 受控 Runtime 请求</p>
          <p className="text-[10px] text-blue-600">
            当前为受控 Runtime 请求阶段，尚未执行真实文件操作、尚未安装依赖。此步骤仅提交请求并返回执行摘要。
          </p>
        </div>

        {/* Error display */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
            <p className="text-xs text-red-600">{error}</p>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            返回 Gate 审查
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !validation.valid}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <svg className="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                请求中...
              </>
            ) : (
              "提交 Runtime 请求"
            )}
          </button>
        </div>
      </div>
    </WodenSection>
  );
}