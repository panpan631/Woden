import { typeIcon, typeLabel, formatDate } from "./vaultUtils";
import type { VaultItem } from "../../../shared/types";

/**
 * VaultSearchResults — renders search results with highlighted snippets and match count.
 * Each result shows title, type badge, snippet, and updated date.
 */
export function VaultSearchResults({
  results,
  query,
  selectedId,
  onSelect,
  totalCount
}: {
  results: VaultItem[];
  query: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  totalCount: number;
}) {
  if (results.length === 0) return null;

  return (
    <div>
      <p className="mb-2 text-[10px] text-zinc-400">
        搜索结果：共 {totalCount} 条匹配
      </p>
      <ul className="space-y-1">
        {results.map((item) => (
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
                <p className="text-[10px] text-zinc-400">
                  {typeLabel(item.type)} · {formatDate(item.updatedAt)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
