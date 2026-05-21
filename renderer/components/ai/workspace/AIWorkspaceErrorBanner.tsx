import { X } from "lucide-react";

interface AIWorkspaceErrorBannerProps {
  error: string;
  onDismiss: () => void;
}

/**
 * AIWorkspaceErrorBanner
 * Red error banner shown at the bottom of the chat area.
 * Pure display; no IPC, no internal state — onDismiss is a callback prop.
 */
export function AIWorkspaceErrorBanner({ error, onDismiss }: AIWorkspaceErrorBannerProps) {
  return (
    <div className="mx-4 mb-2">
      <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2">
        <span className="text-xs text-red-600 flex-1">{error}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="text-red-400 hover:text-red-600"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}