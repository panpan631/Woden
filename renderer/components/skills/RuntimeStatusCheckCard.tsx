/**
 * RuntimeStatusCheckCard — Execution environment status & safety check
 *
 * Renderer-only mock component. Shows 5 status lines with coloured indicators.
 * No IPC, no real detection. Displays pre-defined mock states.
 *
 * Visual: white/zinc neutral palette, clean cards, no purple/gradients.
 */
import { ShieldCheck, ShieldAlert, ShieldX, HelpCircle } from "lucide-react";

// ── Types ───────────────────────────────────────────────────────────────────

export type StatusLevel = "ready" | "review-required" | "blocked" | "checking";

export interface RuntimeCheckItem {
  label: string;
  status: StatusLevel;
  detail: string;
}

// ── Colour helpers ──────────────────────────────────────────────────────────

function statusColor(status: StatusLevel): string {
  switch (status) {
    case "ready":
      return "text-green-600 bg-green-50 border-green-200";
    case "review-required":
      return "text-amber-600 bg-amber-50 border-amber-200";
    case "blocked":
      return "text-red-600 bg-red-50 border-red-200";
    case "checking":
      return "text-zinc-400 bg-zinc-50 border-zinc-200";
  }
}

function statusIcon(status: StatusLevel) {
  const size = 14;
  switch (status) {
    case "ready":
      return <ShieldCheck size={size} className="text-green-500" />;
    case "review-required":
      return <ShieldAlert size={size} className="text-amber-500" />;
    case "blocked":
      return <ShieldX size={size} className="text-red-500" />;
    case "checking":
      return <HelpCircle size={size} className="text-zinc-400" />;
  }
}

function statusLabel(status: StatusLevel): string {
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

// ── Default checks (mock) ───────────────────────────────────────────────────

export function getDefaultRuntimeChecks(): RuntimeCheckItem[] {
  return [
    { label: "Python 环境", status: "checking", detail: "待检测" },
    { label: "运行环境", status: "ready", detail: "受控 Sandbox" },
    { label: "文件权限", status: "ready", detail: "仅读取输入 / 新建输出" },
    { label: "安全边界", status: "ready", detail: "不修改系统 / 不联网" },
    { label: "风险等级", status: "checking", detail: "低风险" },
  ];
}

// ── Component ───────────────────────────────────────────────────────────────

export interface RuntimeStatusCheckCardProps {
  checks?: RuntimeCheckItem[];
  /** Compact mode for embedding in two-column layout */
  compact?: boolean;
}

export function RuntimeStatusCheckCard({
  checks = getDefaultRuntimeChecks(),
  compact = true,
}: RuntimeStatusCheckCardProps) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          执行状态与安全检查
        </span>
      </div>
      <div className="divide-y divide-zinc-50 px-3 py-1.5">
        {checks.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between py-1.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              {statusIcon(item.status)}
              <span className="text-xs font-medium text-zinc-700 truncate">
                {item.label}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-tight ${statusColor(item.status)}`}
              >
                {statusLabel(item.status)}
              </span>
              {item.status !== "checking" && (
                <span className="text-[10px] text-zinc-400 max-w-[120px] truncate hidden sm:block">
                  {item.detail}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      {/* Note about blocked status */}
      <div className="border-t border-zinc-100 px-3 py-1.5">
        <p className="text-[10px] leading-relaxed text-zinc-400">
          如果环境检测不通过，对应项将显示<span className="font-medium text-red-500">红灯阻塞</span>状态，需解决后才能继续。
        </p>
      </div>
    </div>
  );
}