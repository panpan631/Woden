/**
 * RuntimeRequestPlaceholderCard — Lightweight placeholder for post-request state
 *
 * Shown before any execution results exist. Communicates that after generating
 * the Runtime request, Gate status and next confirmation will appear here.
 *
 * Renderer-only — no IPC, no real execution.
 * Visual: discreet grey placeholder with subtle border.
 */
import { ArrowRightFromLine } from "lucide-react";

export function RuntimeRequestPlaceholderCard() {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Gate 状态与确认
        </span>
      </div>
      <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-300">
          <ArrowRightFromLine size={14} />
        </div>
        <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
          生成 Runtime 请求后，将在此显示 Gate 状态和下一步确认
        </p>
        <p className="mt-1 text-[10px] text-zinc-300">
          当前页面不展示执行结果
        </p>
      </div>
    </div>
  );
}