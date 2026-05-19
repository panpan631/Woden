import { Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { typeIcon, formatDate } from "./vaultUtils";
import type { VaultItem } from "../../../shared/types";

/**
 * VaultItemList — renders a list of vault items with selection, delete, and type info.
 */
export function VaultItemList({
  items,
  selectedId,
  onSelect,
  onDelete
}: {
  items: VaultItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (items.length === 0) return null;

  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li
          key={item.id}
          className={`group flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors ${
            selectedId === item.id ? "bg-zinc-100" : "hover:bg-zinc-50"
          }`}
          onClick={() => onSelect(item.id)}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 text-zinc-400">{typeIcon(item.type)}</span>
            <div className="min-w-0">
              <p className="truncate text-zinc-900">{item.title}</p>
              <p className="text-[10px] text-zinc-400">{formatDate(item.updatedAt)}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 opacity-0 group-hover:opacity-100"
            onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
            aria-label={`删除 ${item.title}`}
          >
            <Trash2 size={12} className="text-red-400" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
