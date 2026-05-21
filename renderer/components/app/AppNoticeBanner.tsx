import { Button } from "../ui/button";

interface Notice {
  tone: "success" | "error";
  message: string;
}

interface AppNoticeBannerProps {
  notice: Notice | null;
  onDismiss: () => void;
}

export function AppNoticeBanner({ notice, onDismiss }: AppNoticeBannerProps) {
  if (!notice) return null;
  return (
    <div
      className={`flex shrink-0 items-center justify-between border-b px-6 py-2.5 text-sm ${
        notice.tone === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      <span className="whitespace-pre-line">{notice.message}</span>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDismiss}
        className="ml-4 h-7 w-7 shrink-0 opacity-50 hover:opacity-100"
      >
        ×
      </Button>
    </div>
  );
}