/**
 * Knowledge Vault Reference Picker
 *
 * A lightweight dropdown that lets users explicitly select which
 * Knowledge Vault items to include as context in the AI conversation.
 *
 * Rules:
 * - Max 5 selected items
 * - Fetches vault items via window.workspace.vaultList()
 * - Shows title, type, updatedAt
 * - Selected items are passed up for prompt injection
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import type { VaultItem, VaultItemType } from "../../../../shared/coreTypes";

const MAX_SELECTION = 5;

function typeLabel(type: VaultItemType): string {
  switch (type) {
    case "file":
      return "文件";
    case "url":
      return "链接";
    case "note":
      return "笔记";
    default:
      return type;
  }
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function excerpt(text: string | undefined, maxLen = 80): string {
  if (!text) return "";
  const cleaned = text.replace(/\s+/g, " ").trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) + "…" : cleaned;
}

export interface VaultReferencePickerProps {
  /** Currently selected vault item IDs */
  selectedIds: string[];
  /** Called when selection changes */
  onSelectionChange: (ids: string[]) => void;
  /** Whether the picker is open (controlled externally) */
  open: boolean;
  /** Called to toggle open state */
  onOpenChange: (open: boolean) => void;
}

export const VaultReferencePicker: React.FC<VaultReferencePickerProps> = ({
  selectedIds,
  onSelectionChange,
  open,
  onOpenChange,
}) => {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch vault items when picker opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const all = await window.workspace.vaultList();
        if (!cancelled) {
          // Show most recently updated first, limit to 20
          const sorted = [...all]
            .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
            .slice(0, 20);
          setItems(sorted);
        }
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open, onOpenChange]);

  const isSelected = useCallback(
    (id: string) => selectedIds.includes(id),
    [selectedIds]
  );

  const handleToggle = useCallback(
    (id: string) => {
      if (selectedIds.includes(id)) {
        onSelectionChange(selectedIds.filter((sid) => sid !== id));
      } else {
        if (selectedIds.length >= MAX_SELECTION) return; // prevent overflow
        onSelectionChange([...selectedIds, id]);
      }
    },
    [selectedIds, onSelectionChange]
  );

  const handleClearAll = useCallback(() => {
    onSelectionChange([]);
  }, [onSelectionChange]);

  return (
    <div className="vault-reference-picker" ref={containerRef}>
      {/* Trigger button */}
      <button
        type="button"
        className="vault-ref-trigger"
        onClick={() => onOpenChange(!open)}
        title="知识库引用"
      >
        <span className="vault-ref-icon">📚</span>
        {selectedIds.length > 0 ? (
          <span className="vault-ref-count">已引用 {selectedIds.length} 项</span>
        ) : (
          <span className="vault-ref-label">知识库引用</span>
        )}
        <span className="vault-ref-chevron">{open ? "▲" : "▼"}</span>
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="vault-ref-dropdown">
          {/* Header */}
          <div className="vault-ref-dropdown-header">
            <span>选择知识库条目</span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                className="vault-ref-clear-all"
                onClick={handleClearAll}
              >
                清除全部
              </button>
            )}
          </div>

          {/* Count / limit indicator */}
          <div className="vault-ref-dropdown-subheader">
            最多选择 {MAX_SELECTION} 项 · 已选 {selectedIds.length}
          </div>

          {/* Item list */}
          <div className="vault-ref-list">
            {loading && (
              <div className="vault-ref-empty">加载中…</div>
            )}
            {!loading && items.length === 0 && (
              <div className="vault-ref-empty">知识库暂无可引用内容</div>
            )}
            {!loading &&
              items.map((item) => {
                const sel = isSelected(item.id);
                const atMax = !sel && selectedIds.length >= MAX_SELECTION;
                return (
                  <label
                    key={item.id}
                    className={`vault-ref-item ${sel ? "vault-ref-item--selected" : ""} ${
                      atMax ? "vault-ref-item--disabled" : ""
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={sel}
                      disabled={atMax}
                      onChange={() => handleToggle(item.id)}
                      className="vault-ref-checkbox"
                    />
                    <div className="vault-ref-item-body">
                      <div className="vault-ref-item-title">{item.title || "未命名"}</div>
                      <div className="vault-ref-item-meta">
                        <span className="vault-ref-item-type">{typeLabel(item.type)}</span>
                        {item.updatedAt && (
                          <span className="vault-ref-item-date">
                            {formatDate(item.updatedAt)}
                          </span>
                        )}
                      </div>
                      {item.extractedText && (
                        <div className="vault-ref-item-excerpt">
                          {excerpt(item.extractedText)}
                        </div>
                      )}
                    </div>
                  </label>
                );
              })}
          </div>

          {/* Hint */}
          <div className="vault-ref-dropdown-footer">
            所选条目将作为对话背景参考
          </div>
        </div>
      )}

      <style>{`
        .vault-reference-picker {
          position: relative;
          display: inline-flex;
          align-items: center;
        }

        .vault-ref-trigger {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 4px 10px;
          border: 1px solid var(--border-color, #d0d5dd);
          border-radius: 6px;
          background: var(--bg-secondary, #f9fafb);
          color: var(--text-primary, #111827);
          font-size: 13px;
          cursor: pointer;
          white-space: nowrap;
          transition: border-color 0.15s, background 0.15s;
          line-height: 1.4;
        }
        .vault-ref-trigger:hover {
          border-color: var(--accent-color, #6366f1);
          background: var(--bg-hover, #f3f4f6);
        }

        .vault-ref-icon {
          font-size: 15px;
        }

        .vault-ref-label {
          color: var(--text-secondary, #6b7280);
        }

        .vault-ref-count {
          color: var(--accent-color, #6366f1);
          font-weight: 500;
        }

        .vault-ref-chevron {
          font-size: 10px;
          margin-left: 2px;
          color: var(--text-tertiary, #9ca3af);
        }

        .vault-ref-dropdown {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          width: 320px;
          max-height: 420px;
          background: var(--bg-primary, #ffffff);
          border: 1px solid var(--border-color, #d0d5dd);
          border-radius: 8px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
          z-index: 1000;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .vault-ref-dropdown-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 12px 6px;
          font-size: 13px;
          font-weight: 600;
          color: var(--text-primary, #111827);
          border-bottom: 1px solid var(--border-color, #e5e7eb);
        }

        .vault-ref-clear-all {
          font-size: 12px;
          color: var(--accent-color, #6366f1);
          background: none;
          border: none;
          cursor: pointer;
          padding: 2px 6px;
          border-radius: 4px;
        }
        .vault-ref-clear-all:hover {
          background: var(--bg-hover, #f3f4f6);
        }

        .vault-ref-dropdown-subheader {
          padding: 4px 12px 6px;
          font-size: 11px;
          color: var(--text-tertiary, #9ca3af);
          border-bottom: 1px solid var(--border-color, #e5e7eb);
        }

        .vault-ref-dropdown-footer {
          padding: 6px 12px;
          font-size: 11px;
          color: var(--text-tertiary, #9ca3af);
          border-top: 1px solid var(--border-color, #e5e7eb);
          text-align: center;
        }

        .vault-ref-list {
          flex: 1;
          overflow-y: auto;
          padding: 4px 0;
        }

        .vault-ref-empty {
          padding: 24px 12px;
          text-align: center;
          font-size: 13px;
          color: var(--text-tertiary, #9ca3af);
        }

        .vault-ref-item {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          padding: 8px 12px;
          cursor: pointer;
          transition: background 0.1s;
          border-left: 3px solid transparent;
        }
        .vault-ref-item:hover {
          background: var(--bg-hover, #f9fafb);
        }
        .vault-ref-item--selected {
          background: var(--accent-bg, #eef2ff);
          border-left-color: var(--accent-color, #6366f1);
        }
        .vault-ref-item--disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .vault-ref-item--disabled:hover {
          background: transparent;
        }

        .vault-ref-checkbox {
          margin-top: 2px;
          flex-shrink: 0;
          accent-color: var(--accent-color, #6366f1);
        }

        .vault-ref-item-body {
          flex: 1;
          min-width: 0;
        }

        .vault-ref-item-title {
          font-size: 13px;
          font-weight: 500;
          color: var(--text-primary, #111827);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .vault-ref-item-meta {
          display: flex;
          gap: 8px;
          margin-top: 2px;
          font-size: 11px;
          color: var(--text-tertiary, #9ca3af);
        }

        .vault-ref-item-type {
          background: var(--bg-tertiary, #f3f4f6);
          padding: 0 4px;
          border-radius: 3px;
        }

        .vault-ref-item-excerpt {
          margin-top: 3px;
          font-size: 11px;
          color: var(--text-secondary, #6b7280);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      `}</style>
    </div>
  );
};

export default VaultReferencePicker;
