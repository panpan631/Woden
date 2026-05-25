import React from "react";
import { Edit3, Trash2, X } from "lucide-react";

interface CategoryManagementPanelProps {
  categories: string[];
  onClose: () => void;
}

export function CategoryManagementPanel({ categories, onClose }: CategoryManagementPanelProps) {
  const userCategories = categories.filter((c) => c !== "全部");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">管理分类</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X size={15} />
          </button>
        </div>

        {userCategories.length === 0 ? (
          <p className="py-6 text-center text-sm text-zinc-400">暂无自定义分类</p>
        ) : (
          <ul className="space-y-1">
            {userCategories.map((category) => (
              <li
                key={category}
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50"
              >
                <span>{category}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      /* UI-only placeholder: 重命名 */
                    }}
                    className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
                    title="重命名"
                  >
                    <Edit3 size={12} />
                    重命名
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      /* UI-only placeholder: 删除请求 */
                    }}
                    className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs text-red-500 transition-colors hover:bg-red-50 hover:text-red-600"
                    title="删除请求"
                  >
                    <Trash2 size={12} />
                    删除请求
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 border-t border-zinc-100 pt-3 text-center text-xs text-zinc-400">
          分类管理为 UI 占位功能，暂无持久化操作
        </div>
      </div>
    </div>
  );
}