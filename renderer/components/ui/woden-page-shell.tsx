/**
 * WodenPageShell — consistent page-level container for all Woden pages.
 *
 * Provides a unified layout shell with:
 * - Full-height flex column
 * - Optional header slot
 * - Scrollable content area
 * - Optional bottom action bar slot
 *
 * Renderer-only — no IPC, no execution.
 */

import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface WodenPageShellProps {
  /** Header content (typically WodenPageHeader). */
  header?: ReactNode;
  /** Main scrollable content. */
  children: ReactNode;
  /** Optional fixed bottom action bar. */
  actionBar?: ReactNode;
  className?: string;
}

export function WodenPageShell({
  header,
  children,
  actionBar,
  className,
}: WodenPageShellProps) {
  return (
    <div className={cn("flex h-full flex-col", className)}>
      {header && (
        <div className="shrink-0">{header}</div>
      )}
      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
      {actionBar && (
        <div className="shrink-0 border-t border-[var(--color-border)] bg-[var(--color-bg)]">
          {actionBar}
        </div>
      )}
    </div>
  );
}