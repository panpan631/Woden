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
      <span className="text-sm font-medium text-zinc-800">
        {label}
        {hint && <span className="ml-2 text-xs font-normal text-zinc-400">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
