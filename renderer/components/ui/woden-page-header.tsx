/**
 * WodenPageHeader — consistent page header for all Woden pages.
 *
 * Provides:
 * - Icon + title + subtitle layout
 * - Optional back navigation
 * - Optional action buttons (rendered on the right)
 *
 * Renderer-only — no IPC, no execution.
 */

import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "./button";

interface WodenPageHeaderProps {
  /** Icon element (e.g. a Lucide icon component). */
  icon?: ReactNode;
  /** Page title. */
  title: string;
  /** Optional subtitle / meta line. */
  subtitle?: string;
  /** Optional back navigation handler. */
  onBack?: () => void;
  /** Optional action buttons rendered on the right side. */
  actions?: ReactNode;
  className?: string;
}

export function WodenPageHeader({
  icon,
  title,
  subtitle,
  onBack,
  actions,
  className,
}: WodenPageHeaderProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-4",
        className,
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        {onBack && (
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 shrink-0">
            <ArrowLeft size={14} />
            Back
          </Button>
        )}
        {icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--sidebar-active)] text-[var(--text-secondary)]">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
            {title}
          </h2>
          {subtitle && (
            <p className="truncate text-[11px] text-[var(--text-secondary)]">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}