import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

type BadgeVariant = "info" | "success" | "warning" | "danger" | "neutral";

const variantStyles: Record<BadgeVariant, string> = {
  info: "border-sky-200 bg-sky-50 text-sky-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  danger: "border-red-200 bg-red-50 text-red-700",
  neutral: "border-zinc-200 bg-zinc-50 text-zinc-600",
};

interface WodenBadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
  dot?: boolean;
}

export function WodenBadge({
  children,
  variant = "neutral",
  className,
  dot,
}: WodenBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        variantStyles[variant],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

const categoryVariants: Record<string, BadgeVariant> = {
  "查看 / 分析": "info",
  "转换 / 导出": "success",
  "编辑 / 整理": "warning",
  "删除请求": "danger",
  "通用工具": "neutral",
};

interface WodenCategoryBadgeProps {
  category: string;
  className?: string;
}

export function WodenCategoryBadge({ category, className }: WodenCategoryBadgeProps) {
  const variant = categoryVariants[category] ?? "neutral";
  return (
    <WodenBadge variant={variant} className={className}>
      {category}
    </WodenBadge>
  );
}
