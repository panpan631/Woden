/**
 * Phase Vault-Skill: Vault Context Selector
 *
 * Allows user to select one or more Knowledge Vault notes
 * to inject as context into a Skill execution prompt.
 */
import { useCallback, useEffect, useState } from "react";
import { X, BookOpen } from "lucide-react";
import type { VaultItem } from "../../../shared/types";
import { Button } from "../ui/button";

export interface VaultContextSelectorProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

export function VaultContextSelector({ selectedIds, onSelectionChange }: VaultContextSelectorProps) {
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSelector, setShowSelector] = useState(false);

  useEffect(() => {
    void loadVaultItems();
  }, []);

  async function loadVaultItems() {
    setLoading(true);
    setError(null);
    try {
      const items = await window.workspace.vaultList();
      setVaultItems(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "无法加载知识库");
    } finally {
      setLoading(false);
    }
  }

  const toggleItem = useCallback(
    (id: string) => {
      const next = selectedIds.includes(id)
        ? selectedIds.filter((sid) => sid !== id)
        : [...selectedIds, id];
      onSelectionChange(next);
    },
    [selectedIds, onSelectionChange],
  );

  const clearAll = useCallback(() => {
    onSelectionChange([]);
  }, [onSelectionChange]);

  const selectedItems = vaultItems.filter((v) => selectedIds.includes(v.id));

  return (
    <div className="space-y-3">
      {/* Header / Toggle */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setShowSelector(!showSelector)}
          className="flex items-center gap-2 text-xs font-medium transition-colors"
          style={{ color: "var(--text-secondary)" }}
        >
          <BookOpen size={14} />
          知识库上下文
          {selectedIds.length > 0 && (
            <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] text-white">
              {selectedIds.length}
            </span>
          )}
        </button>
        {selectedIds.length > 0 && (
          <button
            onClick={clearAll}
            className="text-[11px] transition-colors hover:text-red-600"
            style={{ color: "var(--text-secondary)" }}
          >
            清除选择
          </button>
        )}
      </div>

      {/* Selected items preview (always visible) */}
      {selectedItems.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedItems.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--sidebar-active)] px-2.5 py-1 text-[11px]"
              style={{ color: "var(--text-primary)" }}
            >
              {item.title}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleItem(item.id);
                }}
                className="ml-0.5 rounded-full p-0.5 transition-colors hover:bg-red-100"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Selector panel (togglable) */}
      {showSelector && (
        <div
          className="rounded-lg border p-3"
          style={{ borderColor: "var(--content-border)", backgroundColor: "var(--input-bg)" }}
        >
          {loading && (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>加载中...</p>
          )}
          {error && (
            <p className="text-xs text-red-600">加载失败: {error}</p>
          )}
          {!loading && !error && vaultItems.length === 0 && (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              知识库中暂无笔记。先在知识库页面创建笔记。
            </p>
          )}
          {!loading && !error && vaultItems.length > 0 && (
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {vaultItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 transition-colors ${
                      isSelected ? "bg-[var(--sidebar-active)]" : "hover:bg-[var(--sidebar-hover)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleItem(item.id)}
                      className="mt-0.5 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-medium" style={{ color: "var(--text-primary)" }}>
                        {item.title}
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--text-secondary)" }}>
                        {item.type}
                        {item.tags.length > 0 && <> · {item.tags.join(", ")}</>}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}