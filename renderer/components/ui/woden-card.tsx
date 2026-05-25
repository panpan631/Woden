/**
 * WodenCard — consistent card container for Woden UI.
 *
 * Provides a reusable card with:
 * - Subtle border + background
 * - Optional title/subtitle/icon
 * - Optional right affordance slot
 * - Optional hover effect
 * - Optional compact mode
 *
 * Renderer-only — no IPC, no execution.
 */

import type { ReactNode, ElementType } from "react";
import { cn } from "../../lib/utils";

interface WodenCardProps {
  children?: ReactNode;
  /** Card title (rendered as a heading). */
  title?: string;
  /** Subtitle or meta line. */
  subtitle?: string;
  /** Icon component or element rendered to the left. */
  icon?: ReactNode;
  /** Right affordance (e.g. chevron, badge). */
  right?: ReactNode;
  /** Whether the card is interactive (shows hover effect). */
  interactive?: boolean;
  /** Compact mode with smaller padding. */
  compact?: boolean;
  /** Click handler (only when interactive). */
  onClick?: () => void;
  className?: string;
  /** HTML element to render as. Defaults to div. */
  as?: ElementType;
}

export function WodenCard({
  children,
  title,
  subtitle,
  icon,
  right,
  interactive = false,
  compact = false,
  onClick,
  className,
  as: Component = "div",
}: WodenCardProps) {
  return (
    <Component
      className={cn(
        "rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] transition-shadow",
        compact ? "p-3" : "p-4",
        interactive && "cursor-pointer hover:shadow-[var(--color-card-hover-shadow)]",
        className,
      )}
      onClick={interactive ? onClick : undefined}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
    >
      {(title || icon || right) && (
        <div className={cn("flex items-center gap-3", children ? "mb-3" : "")}>
          {icon && (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--sidebar-active)] text-[var(--text-secondary)]">
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            {title && (
              <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                {title}
              </div>
            )}
            {subtitle && (
              <div className="truncate text-[11px] text-[var(--text-secondary)]">
                {subtitle}
              </div>
            )}
          </div>
          {right && <div className="shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </Component>
  );
}