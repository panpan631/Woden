import { Bot } from "lucide-react";

/**
 * AIWorkspaceUnavailableState
 * Show when the preload API is missing (defensive guard).
 * Pure display; no IPC, no state.
 */
export function AIWorkspaceUnavailableState() {
  return (
    <div className="flex h-screen items-center justify-center bg-[var(--content-bg)]">
      <div className="max-w-sm text-center px-6">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
          <Bot size={24} className="text-red-400" />
        </div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">AI 工作空间 API 未就绪</h3>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          预加载脚本可能未正确加载。请检查 preload 路径配置并重启应用。
        </p>
      </div>
    </div>
  );
}