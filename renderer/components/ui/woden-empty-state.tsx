/**
 * WodenEmptyState — consistent empty state placeholder for Woden UI.
 *
 * Provides:
 * - Optional icon
 * - Title + description
 * - Optional action button
 *
 * Renderer-only — no IPC, no execution.
 */

import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface WodenEmptyStateProps {
  /** Optional icon element (e.g. a Lucide icon). */
  icon?: ReactNode;
  /** Empty state title. */
  title: string;
  /** Description paragraph(s). */
  description?: string | ReactNode;
  /** Optional action button or element. */
  action?: ReactNode;
  className?: string;
  small?: boolean;
}

export function WodenEmptyState({
  icon,
  title,
  description,
  action,
  className,
  small = false,
}: WodenEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        small ? "py-8" : "py-16",
        className,
      )}
    >
      {icon && (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-hover)] text-[var(--color-text-muted)]">
          {icon}
        </div>
      )}
      <div>
        <p className="text-sm font-medium text-[var(--text-primary)]">{title}</p>
        {description && (
          <p className="mt-1 text-[11px] text-[var(--text-secondary)] max-w-sm">
            {description}
          </p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}