import { Check } from "lucide-react";

interface AIWorkspaceExportSuccessBannerProps {
  message: string;
}

/**
 * AIWorkspaceExportSuccessBanner
 * Green banner shown after a successful conversation export.
 * Pure display; no IPC, no state.
 */
export function AIWorkspaceExportSuccessBanner({ message }: AIWorkspaceExportSuccessBannerProps) {
  return (
    <div className="bg-green-50 border-b border-green-200 px-4 py-2">
      <p className="text-xs text-green-700 flex items-center gap-1">
        <Check size={12} className="text-green-500" />
        {message}
      </p>
    </div>
  );
}