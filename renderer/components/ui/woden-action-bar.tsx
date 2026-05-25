/**
 * WodenActionBar — consistent action bar for Woden pages.
 *
 * Renders a horizontal bar with left-aligned and right-aligned action groups.
 *
 * Renderer-only — no IPC, no execution.
 */

import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface WodenActionBarProps {
  /** Left-aligned actions. */
  left?: ReactNode;
  /** Right-aligned actions. */
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** Whether the bar has a top border. */
  bordered?: boolean;
}

export function WodenActionBar({
  left,
  right,
  children,
  className,
  bordered = true,
}: WodenActionBarProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-6 py-3",
        bordered && "border-t border-[var(--color-border)]",
        className,
      )}
    >
      <div className="flex items-center gap-2">{left}</div>
      {children}
      <div className="flex items-center gap-2">{right}</div>
    </div>
  );
}