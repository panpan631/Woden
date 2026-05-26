/**
 * RuntimeStatusCard — Compact Runtime status overview
 *
 * Shows key runtime readiness indicators at a glance:
 *  - Python 环境
 *  - Sandbox
 *  - 文件权限
 *  - 风险等级
 *
 * No execution status checks, no safety audit feel.
 * This is a "Runtime 状态" display — short, engineering-focused.
 *
 * Colors:
 *  - green (#16a34a): ready / passed
 *  - yellow (#ca8a04): review-required
 *  - red (#dc2626): blocked
 *  - gray (#a1a1aa): checking / unknown
 *
 * Renderer-only — mock states, no IPC, no real detection.
 */

// ── Types ───────────────────────────────────────────────────────────────────

export type RuntimeStatusLevel = "ready" | "blocked" | "review-required" | "checking";

export interface RuntimeStatusItem {
  id: string;
  label: string;
  status: RuntimeStatusLevel;
}

// ── Default mock data ───────────────────────────────────────────────────────

export function getDefaultRuntimeStatuses(): RuntimeStatusItem[] {
  return [
    { id: "python-env", label: "Python 环境", status: "checking" },
    { id: "sandbox", label: "Sandbox", status: "ready" },
    { id: "permissions", label: "文件权限", status: "ready" },
    { id: "risk-level", label: "风险等级", status: "checking" },
  ];
}

// ── Color utilities ─────────────────────────────────────────────────────────

function dotColor(status: RuntimeStatusLevel): string {
  switch (status) {
    case "ready":
      return "bg-green-500";
    case "review-required":
      return "bg-yellow-500";
    case "blocked":
      return "bg-red-500";
    case "checking":
      return "bg-zinc-300";
  }
}

function statusLabel(status: RuntimeStatusLevel): string {
  switch (status) {
    case "ready":
      return "就绪";
    case "review-required":
      return "需确认";
    case "blocked":
      return "阻塞";
    case "checking":
      return "待检测";
  }
}

function statusTextColor(status: RuntimeStatusLevel): string {
  switch (status) {
    case "ready":
      return "text-green-600";
    case "review-required":
      return "text-yellow-600";
    case "blocked":
      return "text-red-600";
    case "checking":
      return "text-zinc-400";
  }
}

// ── Component ───────────────────────────────────────────────────────────────

interface RuntimeStatusCardProps {
  items?: RuntimeStatusItem[];
}

export function RuntimeStatusCard({ items }: RuntimeStatusCardProps) {
  const statuses = items ?? getDefaultRuntimeStatuses();
  const allChecking = statuses.every(s => s.status === "checking" || s.status === "pending");

  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      {/* Header */}
      <div className="border-b border-zinc-100 px-3 py-2">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Runtime 状态
        </span>
      </div>

      {/* Status items */}
      <div className="space-y-0 px-3 py-2">
        {statuses.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between py-1.5"
          >
            <div className="flex items-center gap-2">
              <span
                className={`block h-1.5 w-1.5 shrink-0 rounded-full ${dotColor(item.status)}`}
              />
              <span className="text-xs text-zinc-600">{item.label}</span>
            </div>
            <span
              className={`text-[11px] font-medium ${statusTextColor(item.status)}`}
            >
              {statusLabel(item.status)}
            </span>
          </div>
        ))}
      </div>

      {/* Status guide for first-time users */}
      {allChecking && (
        <div className="border-t border-zinc-100 px-3 py-2">
          <p className="text-[10px] leading-relaxed text-zinc-400">
            生成 Runtime 请求后将自动检测以上状态项。「待检测」表示尚未开始检测。
          </p>
        </div>
      )}
    </div>
  );
}