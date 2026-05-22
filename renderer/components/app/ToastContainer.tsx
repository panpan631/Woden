import type { FC } from "react";

export type ToastTone = "success" | "error" | "info";

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  title: string;
  subtitle?: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

const TONE_STYLES: Record<ToastTone, string> = {
  success:
    "border-l-emerald-500 bg-white text-gray-900",
  error:
    "border-l-red-500 bg-white text-gray-900",
  info:
    "border-l-slate-400 bg-white text-gray-900",
};

const TONE_ICONS: Record<ToastTone, string> = {
  success: "✓",
  error: "✕",
  info: "ℹ",
};

const ToastItem: FC<{ toast: ToastMessage; onDismiss: (id: number) => void }> = ({
  toast,
  onDismiss,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`toast-item pointer-events-auto flex min-w-[280px] max-w-[380px] items-start gap-3 rounded-xl border border-gray-100 border-l-[3px] px-4 py-3 shadow-lg shadow-black/5 ${TONE_STYLES[toast.tone]}`}
  >
    <span
      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold leading-none ${
        toast.tone === "success"
          ? "bg-emerald-100 text-emerald-700"
          : toast.tone === "error"
            ? "bg-red-100 text-red-600"
            : "bg-slate-100 text-slate-600"
      }`}
    >
      {TONE_ICONS[toast.tone]}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium leading-snug">{toast.title}</p>
      {toast.subtitle && (
        <p className="mt-0.5 text-xs leading-snug text-gray-500">{toast.subtitle}</p>
      )}
    </div>
    <button
      onClick={() => onDismiss(toast.id)}
      className="ml-1 shrink-0 rounded-md p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
      aria-label="关闭通知"
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M3 3l8 8M11 3l-8 8" />
      </svg>
    </button>
  </div>
);

export const ToastContainer: FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col-reverse gap-2"
      aria-label="通知"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};