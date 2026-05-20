import type * as React from "react";
import { cn } from "../../lib/utils";

export function Field({
  label,
  hint,
  children,
  className
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("grid gap-1.5", className)}>
      <span className="text-sm font-medium text-[var(--text-primary)]">
        {label}
        {hint && <span className="ml-2 text-xs font-normal text-[#6b7280] no-underline">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
