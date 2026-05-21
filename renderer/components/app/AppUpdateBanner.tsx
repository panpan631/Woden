import type { UpdateInfo } from "../../../shared/types";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface UpdateNotificationState {
  info: UpdateInfo | null;
  dismissed: boolean;
}

export interface AppUpdateBannerProps {
  updateNotification: UpdateNotificationState;
  onOpenDownload: () => void;
  onDismiss: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function AppUpdateBanner({
  updateNotification,
  onOpenDownload,
  onDismiss,
}: AppUpdateBannerProps) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-sky-200 bg-sky-50 px-6 py-2.5 text-sm text-sky-800">
      <span>
        发现新版本 {updateNotification.info!.latestVersion}{" "}
        <button
          type="button"
          className="ml-1 font-semibold underline underline-offset-2 hover:text-sky-600"
          onClick={onOpenDownload}
        >
          立即下载
        </button>
      </span>
      <button
        type="button"
        className="ml-4 h-7 w-7 shrink-0 opacity-50 hover:opacity-100"
        onClick={onDismiss}
      >
        ×
      </button>
    </div>
  );
}