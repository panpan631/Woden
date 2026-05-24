import type * as React from "react";
import { cn } from "../../lib/utils";

type BadgeVariant = "default" | "file" | "url" | "note";

const variants: Record<BadgeVariant, string> = {
  default: "border-zinc-200 bg-zinc-50 text-zinc-500",
  file: "border-zinc-300 bg-white text-zinc-600",
  url: "border-zinc-300 bg-white text-zinc-600",
  note: "border-zinc-300 bg-white text-zinc-600",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}