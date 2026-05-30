import { useMemo } from "react";
import { BookOpen, Clock, Plus, Star } from "lucide-react";
import type { VaultItem } from "../../../shared/types";
import { cn } from "../../lib/utils";
import { typeIcon, formatDate } from "./vaultUtils";

// ── Date grouping ─────────────────────────────────────────────────────────────

type DateGroup = "today" | "yesterday" | "this-week" | "older";

function getDateGroup(dateStr: string): DateGroup {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = new Date(dateStr);
  const itemDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((today.getTime() - itemDay.getTime()) / 86_400_000);
  if (diff === 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff <= 7) return "this-week";
  return "older";
}

const DATE_GROUP_LABELS: Record<DateGroup, string> = {
  today: "今天",
  yesterday: "昨天",
  "this-week": "本周",
  older: "更早",
};

// ── Shared item row ───────────────────────────────────────────────────────────

function HomeItemRow({
  item,
  isFavorited,
  onSelect,
  onToggleFavorite,
}: {
  item: VaultItem;
  isFavorited: boolean;
  onSelect: (item: VaultItem) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => { if (e.key === "Enter") onSelect(item); }}
      className="group flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-zinc-100"
    >
      <span className="shrink-0 text-zinc-400">{typeIcon(item.type, 13)}</span>
      <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-zinc-800">
        {item.title}
      </span>
      <span className="shrink-0 text-[10px] text-zinc-400">
        {formatDate(item.updatedAt)}
      </span>
      <button
        type="button"
        aria-label={isFavorited ? "取消收藏" : "收藏"}
        onClick={(e) => onToggleFavorite(item.id, e)}
        className={cn(
          "shrink-0 flex h-5 w-5 items-center justify-center rounded bg-transparent border-none p-0 cursor-pointer transition-opacity",
          isFavorited
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100"
        )}
      >
        <Star
          size={12}
          className={
            isFavorited
              ? "fill-amber-400 text-amber-400"
              : "text-zinc-400 hover:text-amber-400"
          }
        />
      </button>
    </div>
  );
}

// ── Section header ────────────────────────────────────────────────────────────

function SectionHeader({
  icon,
  label,
  count,
}: {
  icon: React.ReactNode;
  label: string;
  count?: number;
}) {
  return (
    <div className="mb-1.5 flex items-center gap-1.5">
      <span className="text-zinc-400">{icon}</span>
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
        {label}
      </h3>
      {count !== undefined && count > 0 && (
        <span className="ml-auto text-[10px] text-zinc-400">{count}</span>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function KnowledgeHomePanel({
  items,
  favoritedIds,
  recentlyViewedIds,
  onSelectItem,
  onToggleFavorite,
}: {
  items: VaultItem[];
  favoritedIds: Set<string>;
  recentlyViewedIds: string[];
  onSelectItem: (item: VaultItem) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
}) {
  // ── Derived sections ──────────────────────────────────────────────────────

  const favorites = useMemo(
    () => items.filter((i) => favoritedIds.has(i.id)),
    [items, favoritedIds]
  );

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => items.find((i) => i.id === id))
        .filter((i): i is VaultItem => !!i)
        .slice(0, 6),
    [items, recentlyViewedIds]
  );

  const recentlyAddedGroups = useMemo(() => {
    const sorted = [...items]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20);

    const groups: Record<DateGroup, VaultItem[]> = {
      today: [],
      yesterday: [],
      "this-week": [],
      older: [],
    };
    for (const item of sorted) {
      groups[getDateGroup(item.createdAt)].push(item);
    }
    return groups;
  }, [items]);

  const hasRecentlyAdded = Object.values(recentlyAddedGroups).some((g) => g.length > 0);

  // ── Empty database ────────────────────────────────────────────────────────

  if (items.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <BookOpen size={40} className="mb-4 text-zinc-200" />
        <p className="text-sm font-semibold text-zinc-500">暂无知识内容</p>
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
          点击右上角「添加知识」开始建立你的知识库
        </p>
      </div>
    );
  }

  // ── Dashboard ─────────────────────────────────────────────────────────────

  return (
    <div className="h-full overflow-y-auto">
      <div className="space-y-6 px-5 py-5">

        {/* 收藏内容 */}
        <section>
          <SectionHeader
            icon={<Star size={12} />}
            label="收藏内容"
            count={favorites.length}
          />
          {favorites.length === 0 ? (
            <p className="px-2.5 text-[11px] text-zinc-400">
              暂无收藏。点击条目右侧的 ☆ 收藏常用知识。
            </p>
          ) : (
            <div className="space-y-0.5">
              {favorites.map((item) => (
                <HomeItemRow
                  key={item.id}
                  item={item}
                  isFavorited
                  onSelect={onSelectItem}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          )}
        </section>

        {/* 最近查看 */}
        {recentlyViewed.length > 0 && (
          <section>
            <SectionHeader icon={<Clock size={12} />} label="最近查看" />
            <div className="space-y-0.5">
              {recentlyViewed.map((item) => (
                <HomeItemRow
                  key={item.id}
                  item={item}
                  isFavorited={favoritedIds.has(item.id)}
                  onSelect={onSelectItem}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          </section>
        )}

        {/* 最近添加 */}
        {hasRecentlyAdded && (
          <section>
            <SectionHeader icon={<Plus size={12} />} label="最近添加" />
            <div className="space-y-3">
              {(["today", "yesterday", "this-week", "older"] as DateGroup[]).map((group) => {
                const groupItems = recentlyAddedGroups[group];
                if (groupItems.length === 0) return null;
                return (
                  <div key={group}>
                    <p className="mb-0.5 px-2.5 text-[10px] font-medium text-zinc-400">
                      {DATE_GROUP_LABELS[group]}
                    </p>
                    <div className="space-y-0.5">
                      {groupItems.map((item) => (
                        <HomeItemRow
                          key={item.id}
                          item={item}
                          isFavorited={favoritedIds.has(item.id)}
                          onSelect={onSelectItem}
                          onToggleFavorite={onToggleFavorite}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
