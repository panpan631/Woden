import { useEffect } from "react";

interface RuntimeLaunchConfirmationProps {
  skillName: string;
  message?: string;
  onDismiss: () => void;
}

/**
 * RuntimeLaunchConfirmation — confirmation toast shown after user clicks "确认运行".
 *
 * When `message` is provided, it replaces the default placeholder text.
 * Used by:
 *   - v0 placeholder (no message → shows "执行功能尚未开放…")
 *   - Controlled Runtime v0 (message → shows execution result)
 */
export function RuntimeLaunchConfirmation({
  skillName,
  message,
  onDismiss,
}: RuntimeLaunchConfirmationProps) {
  // Auto-dismiss after 4 seconds
  useEffect(() => {
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div
      data-testid="runtime-launch-confirmation"
      className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-2 fade-in"
    >
      <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-lg">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-zinc-800">{skillName}</p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {message ?? "执行功能尚未开放，下一阶段接入 Runtime。"}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="关闭"
          data-testid="runtime-launch-confirmation-dismiss"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
        >
          ✕
        </button>
      </div>
    </div>
  );
}