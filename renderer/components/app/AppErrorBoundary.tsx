import React, { type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showDetails: boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────

/**
 * AppErrorBoundary
 *
 * Global React Error Boundary that catches render-time exceptions in the
 * component tree and displays a full-window fallback instead of a blank screen.
 *
 * Features:
 *  - Concise error title and user-friendly message
 *  - Technical detail toggle for debugging
 *  - Reload button to recover the app
 *  - Logs errors to console.error
 *
 * No IPC, no external dependencies.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log the full error detail for debugging
    console.error("[AppErrorBoundary] Render error caught:", error);
    console.error("[AppErrorBoundary] Component stack:", errorInfo.componentStack);

    // Store info for optional display
    this.setState({ errorInfo, showDetails: false });
  }

  handleReload = (): void => {
    // Reload the entire renderer window
    window.location.reload();
  };

  handleToggleDetails = (): void => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  render(): ReactNode {
    if (this.state.hasError) {
      const { error, errorInfo, showDetails } = this.state;
      const errorMessage =
        error?.message ?? "An unexpected error occurred in the application.";
      const errorStack = error?.stack ?? "";
      const componentStack = errorInfo?.componentStack ?? "";

      return (
        <main className="flex h-screen flex-col items-center justify-center bg-[var(--content-bg)] px-8 text-[var(--text-primary)]">
          <div className="flex max-w-lg flex-col items-center gap-5 text-center">
            {/* Error icon */}
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
              <AlertTriangle size={28} className="text-red-500" />
            </div>

            {/* Title */}
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              应用遇到错误
            </h1>

            {/* User-friendly message */}
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              很抱歉，Woden 渲染界面时遇到了一个意外错误。
              <br />
              请尝试重新加载应用。如果问题持续出现，您可能需要重启 Woden。
            </p>

            {/* Error summary */}
            <p className="max-w-md rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 break-all">
              {errorMessage}
            </p>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity"
              >
                <RefreshCw size={16} />
                重新加载
              </button>

              <button
                type="button"
                onClick={this.handleToggleDetails}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-transparent px-4 py-2.5 text-sm text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] transition-colors"
              >
                {showDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                技术详情
              </button>
            </div>

            {/* Technical details (togglable) */}
            {showDetails && (
              <div className="mt-3 w-full max-w-md space-y-3 text-left">
                {errorStack && (
                  <details className="rounded-md border border-[var(--border)] bg-[var(--surface-bg)]">
                    <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-[var(--text-secondary)]">
                      Error Stack
                    </summary>
                    <pre className="max-h-48 overflow-auto border-t border-[var(--border)] p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-all text-[var(--text-primary)]">
                      {errorStack}
                    </pre>
                  </details>
                )}
                {componentStack && (
                  <details className="rounded-md border border-[var(--border)] bg-[var(--surface-bg)]">
                    <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-[var(--text-secondary)]">
                      Component Stack
                    </summary>
                    <pre className="max-h-48 overflow-auto border-t border-[var(--border)] p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-all text-[var(--text-primary)]">
                      {componentStack}
                    </pre>
                  </details>
                )}
              </div>
            )}
          </div>
        </main>
      );
    }

    // No error — render children normally
    return this.props.children;
  }
}