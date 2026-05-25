import React, { useEffect, useRef } from "react";
import { Copy, Edit3, Info, Tag, Trash2 } from "lucide-react";

interface SkillCardActionMenuProps {
  onRename: () => void;
  onRecategorize: () => void;
  onDuplicate: () => void;
  onViewDetails: () => void;
  onDeleteRequest: () => void;
  onClose: () => void;
}

const menuItems = [
  { label: "重命名", icon: Edit3, action: "onRename" as const },
  { label: "修改分类", icon: Tag, action: "onRecategorize" as const },
  { label: "复制", icon: Copy, action: "onDuplicate" as const },
  { label: "查看详情", icon: Info, action: "onViewDetails" as const },
] as const;

export function SkillCardActionMenu({
  onRename,
  onRecategorize,
  onDuplicate,
  onViewDetails,
  onDeleteRequest,
  onClose,
}: SkillCardActionMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }

    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full z-50 mt-1 w-40 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1 shadow-lg"
      role="menu"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const handler = {
            onRename,
            onRecategorize,
            onDuplicate,
            onViewDetails,
          }[item.action];

          return (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation();
                handler();
                onClose();
              }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-sm text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-hover)]"
            >
              <Icon size={13} className="shrink-0 text-[var(--color-text-muted)]" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="my-1 border-t border-[var(--color-border)]" />

      <div className="px-1">
        <button
          type="button"
          role="menuitem"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteRequest();
            onClose();
          }}
          className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-50"
        >
          <Trash2 size={13} className="shrink-0" />
          删除请求
        </button>
      </div>
    </div>
  );
}
