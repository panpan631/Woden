/**
 * WodenSection — consistent content section for Woden pages.
 *
 * Provides:
 * - Optional section title with subtitle
 * - Optional right action slot
 * - Consistent spacing and borders
 *
 * Renderer-only — no IPC, no execution.
 */

import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface WodenSectionProps {
  /** Section title. */
  title?: string;
  /** Optional subtitle / description. */
  subtitle?: string;
  /** Optional action element rendered on the right of the header. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Whether to show a border around the section. */
  bordered?: boolean;
}

export function WodenSection({
  title,
  subtitle,
  action,
  children,
  className,
  bordered = false,
}: WodenSectionProps) {
  return (
    <section
      className={cn(
        "space-y-3",
        bordered && "rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4",
        className,
      )}
    >
      {(title || action) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h3 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          {action && (
            <div className="shrink-0">{action}</div>
          )}
        </div>
      )}
      <div>{children}</div>
    </section>
  );
}