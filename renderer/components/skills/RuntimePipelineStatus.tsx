/**
 * RuntimePipelineStatus — Vertical Runtime pipeline status list
 *
 * Shows the pipeline stages as a vertical status list, not a horizontal
 * tutorial-style flow diagram. This is a system status display, not an
 * onboarding guide.
 *
 * Stages:
 *  - 环境检查
 *  - Runtime Gate
 *  - 受控执行
 *
 * Colors:
 *  - green (#16a34a): ready / passed
 *  - yellow (#ca8a04): review-required
 *  - red (#dc2626): blocked
 *  - gray (#a1a1aa): pending / unknown
 *
 * Renderer-only — mock states, no IPC, no real execution.
 */

// ── Types ───────────────────────────────────────────────────────────────────

export type PipelineStageStatus = "ready" | "blocked" | "review-required" | "pending";

export interface PipelineStage {
  id: string;
  label: string;
  status: PipelineStageStatus;
  description: string;
}

// ── Default mock data ───────────────────────────────────────────────────────

export function getDefaultPipelineStages(): PipelineStage[] {
  return [
    {
      id: "env-check",
      label: "环境检查",
      status: "pending",
      description: "Python 环境待检测",
    },
    {
      id: "runtime-gate",
      label: "Runtime Gate",
      status: "pending",
      description: "等待 Runtime 请求",
    },
    {
      id: "execution",
      label: "受控执行",
      status: "pending",
      description: "尚未开始",
    },
  ];
}

// ── Color utilities ─────────────────────────────────────────────────────────

function statusDotColor(status: PipelineStageStatus): string {
  switch (status) {
    case "ready":
      return "bg-green-500";
    case "review-required":
      return "bg-yellow-500";
    case "blocked":
      return "bg-red-500";
    case "pending":
      return "bg-zinc-300";
  }
}

function statusTextColor(status: PipelineStageStatus): string {
  switch (status) {
    case "ready":
      return "text-green-700";
    case "review-required":
      return "text-yellow-700";
    case "blocked":
      return "text-red-700";
    case "pending":
      return "text-zinc-400";
  }
}

function statusLabel(status: PipelineStageStatus): string {
  switch (status) {
    case "ready":
      return "就绪";
    case "review-required":
      return "需确认";
    case "blocked":
      return "阻塞";
    case "pending":
      return "待处理";
  }
}

// ── Component ───────────────────────────────────────────────────────────────

interface RuntimePipelineStatusProps {
  stages?: PipelineStage[];
}

export function RuntimePipelineStatus({ stages }: RuntimePipelineStatusProps) {
  const pipeline = stages ?? getDefaultPipelineStages();
  const allPending = pipeline.every(s => s.status === "pending");

  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      {/* Header */}
      <div className="border-b border-zinc-100 px-3 py-2">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Runtime Pipeline 状态
        </span>
      </div>

      {/* Stage list */}
      <div className="px-3 py-3">
        <div className="space-y-0">
          {pipeline.map((stage, idx) => (
            <div key={stage.id}>
              <div className="flex items-center justify-between py-2">
                {/* Left: dot + label */}
                <div className="flex items-center gap-2.5">
                  <span
                    className={`block h-2 w-2 shrink-0 rounded-full ${statusDotColor(stage.status)}`}
                  />
                  <span className="text-xs font-medium text-zinc-700">
                    {stage.label}
                  </span>
                </div>

                {/* Right: status */}
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[11px] font-medium ${statusTextColor(stage.status)}`}
                  >
                    {stage.description}
                  </span>
                  <span
                    className={`inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium leading-tight ${statusTextColor(stage.status)} bg-opacity-10`}
                    style={{
                      backgroundColor:
                        stage.status === "ready"
                          ? "rgba(22, 163, 74, 0.08)"
                          : stage.status === "review-required"
                            ? "rgba(202, 138, 4, 0.08)"
                            : stage.status === "blocked"
                              ? "rgba(220, 38, 38, 0.08)"
                              : "rgba(161, 161, 170, 0.08)",
                    }}
                  >
                    {statusLabel(stage.status)}
                  </span>
                </div>
              </div>

              {/* Connecting line (not last) */}
              {idx < pipeline.length - 1 && (
                <div className="ml-[7px] border-l border-zinc-200 pl-[17px]">
                  <div className="border-t border-zinc-100" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Pipeline guidance for first-time users */}
        {allPending && (
          <div className="mt-2 border-t border-zinc-100 pt-2">
            <p className="text-[10px] leading-relaxed text-zinc-400">
              各阶段将在 Runtime 请求生成后逐步激活。当前尚无待处理的请求。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}