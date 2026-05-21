import { Bot } from "lucide-react";

/**
 * AIWorkspaceLoadingState
 * Shown while conversations / workspace context are loading.
 * Pure display; no IPC, no state.
 */
export function AIWorkspaceLoadingState() {
  return (
    <div className="flex h-screen items-center justify-center bg-[var(--content-bg)]">
      <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
        <Bot size={18} className="animate-pulse" />
        {"正在加载…"}
      </div>
    </div>
  );
}