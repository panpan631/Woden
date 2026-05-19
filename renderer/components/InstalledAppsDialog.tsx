/**
 * InstalledAppsDialog — search installed applications by keyword.
 *
 * Opens as a modal overlay. User types a keyword and gets real-time filtered
 * results from the Electron main process cache. Selecting a result fires the
 * onSelect callback with the app's name and path.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, Search, X } from "lucide-react";
import type { InstalledApp } from "../../shared/types";
import { Button } from "./ui/button";

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (name: string, path: string) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function InstalledAppsDialog({ open, onClose, onSelect }: Props) {
  const [keyword,    setKeyword]    = useState("");
  const [results,    setResults]    = useState<InstalledApp[]>([]);
  const [loading,    setLoading]    = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  // ── Search — debounced ─────────────────────────────────────────────────────

  const doSearch = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const apps = await window.workspace.searchInstalledApps(q);
      setResults(apps);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;

    // Load full list on open
    doSearch("");

    const timer = setTimeout(() => searchRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, [open, doSearch]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => doSearch(keyword), 250);
    return () => clearTimeout(timer);
  }, [keyword, open, doSearch]);

  // ── Refresh ────────────────────────────────────────────────────────────────

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const apps = await window.workspace.refreshInstalledAppsCache();
      setResults(apps);
    } catch {
      setResults([]);
    } finally {
      setRefreshing(false);
    }
  }

  // ── Select ─────────────────────────────────────────────────────────────────

  function handleSelect(app: InstalledApp) {
    onSelect(app.name, app.path);
    onClose();
  }

  // ── Keyboard ───────────────────────────────────────────────────────────────

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" />

      {/* Dialog */}
      <div
        className="relative w-full max-w-xl rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-zinc-800">搜索已安装的程序</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Search input ── */}
        <div className="px-5 py-3">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
              ref={searchRef}
              value={keyword}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setKeyword(e.target.value)}
              placeholder="输入关键词搜索，如 solid、excel、chrome…"
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* ── Toolbar ── */}
        <div className="flex items-center justify-between px-5 pb-2">
          <p className="text-xs text-zinc-400">
            {loading
              ? "搜索中…"
              : results.length > 0
                ? `找到 ${results.length} 个程序`
                : "未找到匹配的程序"}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="h-7 gap-1 text-[11px]"
          >
            <RefreshCw size={11} className={refreshing ? "animate-spin" : ""} />
            刷新缓存
          </Button>
        </div>

        {/* ── Results list ── */}
        <div className="max-h-[50vh] overflow-y-auto px-5 pb-4">
          {loading && results.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-zinc-400">
              <Loader2 size={18} className="animate-spin" />
            </div>
          ) : results.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-zinc-400">
              <Search size={24} className="mb-2 opacity-40" />
              <p className="text-xs">
                {keyword
                  ? "没有找到匹配的程序，尝试其他关键词或刷新缓存。"
                  : "暂未扫描到已安装的程序。点击「刷新缓存」重新扫描。"}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-50">
              {results.map((app, idx) => (
                <li
                  key={`${app.path}-${idx}`}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-zinc-50"
                  onClick={() => handleSelect(app)}
                >
                  {/* Icon placeholder */}
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-xs font-bold uppercase text-zinc-500">
                    {app.name.charAt(0)}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-800">
                      {app.name}
                    </p>
                    <p
                      className="truncate font-mono text-[11px] text-zinc-400"
                      title={app.path}
                    >
                      {app.path}
                    </p>
                  </div>

                  {/* Select button */}
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0 h-7 text-[11px]"
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                      handleSelect(app);
                    }}
                  >
                    选择
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
