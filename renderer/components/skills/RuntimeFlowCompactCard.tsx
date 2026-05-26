/**
 * RuntimeFlowCompactCard — Compact Runtime flow diagram
 *
 * Shows a simplified 5-step Runtime pipeline with current stage indicator.
 * Renderer-only mock. No IPC, no real execution.
 *
 * Visual: clean steps with discreet stage badges, white/zinc palette.
 */
import { ChevronRight, FileText, Search, Cpu, Shield, Play } from "lucide-react";

// ── Step definitions ────────────────────────────────────────────────────────

export interface FlowStep {
  id: string;
  label: string;
  icon: React.ReactNode;
}

const DEFAULT_STEPS: FlowStep[] = [
  { id: "env-check", label: "环境检查", icon: <Search size={12} /> },
  { id: "review", label: "需求审查", icon: <FileText size={12} /> },
  { id: "prepare", label: "运行准备", icon: <Cpu size={12} /> },
  { id: "gate", label: "Runtime Gate", icon: <Shield size={12} /> },
  { id: "execute", label: "受控执行", icon: <Play size={12} /> },
];

// ── Component ───────────────────────────────────────────────────────────────

export interface RuntimeFlowCompactCardProps {
  steps?: FlowStep[];
  currentStep?: string;
  /** Current page status description */
  statusLabel?: string;
}

export function RuntimeFlowCompactCard({
  steps = DEFAULT_STEPS,
  currentStep = "env-check",
  statusLabel = "生成 Runtime 请求前",
}: RuntimeFlowCompactCardProps) {
  const currentIdx = steps.findIndex((s) => s.id === currentStep);

  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Runtime 流程说明
        </span>
      </div>
      <div className="px-3 py-3">
        {/* Flow steps */}
        <div className="flex items-center gap-0">
          {steps.map((step, i) => {
            const isActive = i <= currentIdx;
            const isCurrent = i === currentIdx;
            return (
              <div key={step.id} className="flex items-center gap-0 flex-1 min-w-0">
                {/* Step circle + label */}
                <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                      isCurrent
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : isActive
                          ? "border-zinc-300 bg-zinc-100 text-zinc-600"
                          : "border-zinc-200 bg-white text-zinc-300"
                    }`}
                  >
                    {step.icon}
                  </div>
                  <span
                    className={`text-[9px] leading-tight text-center truncate max-w-full ${
                      isCurrent
                        ? "font-semibold text-zinc-800"
                        : isActive
                          ? "font-medium text-zinc-500"
                          : "text-zinc-300"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
                {/* Connector */}
                {i < steps.length - 1 && (
                  <ChevronRight
                    size={12}
                    className={`shrink-0 mx-0.5 ${
                      i < currentIdx ? "text-zinc-400" : "text-zinc-200"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Current stage indicator */}
        <div className="mt-3 rounded-md bg-zinc-50 px-2.5 py-1.5 border border-zinc-100">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium text-zinc-500">
              当前阶段
            </span>
            <span className="text-[10px] font-semibold text-zinc-700">
              {statusLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}