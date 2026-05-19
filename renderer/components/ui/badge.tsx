import type * as React from "react";
import { cn } from "../../lib/utils";

type BadgeVariant = "default" | "blue" | "emerald" | "amber" | "red" | "violet";

const variants: Record<BadgeVariant, string> = {
  default: "border-zinc-200 bg-zinc-100 text-zinc-600",
  blue: "border-blue-100 bg-blue-50 text-blue-700",
  emerald: "border-emerald-100 bg-emerald-50 text-emerald-700",
  amber: "border-amber-100 bg-amber-50 text-amber-700",
  red: "border-red-100 bg-red-50 text-red-700",
  violet: "border-violet-100 bg-violet-50 text-violet-700"
};

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
