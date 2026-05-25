/**
 * SkillBulkActionBar — bulk action bar shown when skills are selected.
 *
 * Actions:
 * - Pin
 * - Change category
 * - Duplicate
 * - Delete request
 * - Clear selection
 *
 * All actions are UI-only placeholders — no IPC, no database, no execution.
 * "Delete request" wording is used, never "Delete".
 */

import React from "react";
import {
  Pin,
  FolderKanban,
  Copy,
  Trash2,
  X,
} from "lucide-react";

interface SkillBulkActionBarProps {
  /** Number of currently selected items */
  selectedCount: number;
  onPin?: () => void;
  onChangeCategory?: () => void;
  onDuplicate?: () => void;
  onDeleteRequest?: () => void;
  onClearSelection?: () => void;
}

export function SkillBulkActionBar({
  selectedCount,
  onPin,
  onChangeCategory,
  onDuplicate,
  onDeleteRequest,
  onClearSelection,
}: SkillBulkActionBarProps) {
  if (selectedCount === 0) return null;

  const actions: {
    id: string;
    label: string;
    icon: React.ReactNode;
    onClick?: () => void;
    danger?: boolean;
  }[] = [
    {
      id: "pin",
      label: "Pin",
      icon: <Pin size={13} />,
      onClick: onPin,
    },
    {
      id: "change-category",
      label: "Change category",
      icon: <FolderKanban size={13} />,
      onClick: onChangeCategory,
    },
    {
      id: "duplicate",
      label: "Duplicate",
      icon: <Copy size={13} />,
      onClick: onDuplicate,
    },
    {
      id: "delete-request",
      label: "Delete request",
      icon: <Trash2 size={13} />,
      onClick: onDeleteRequest,
      danger: true,
    },
  ];

  return (
    <div className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-2.5 shadow-sm">
      <span className="shrink-0 text-xs font-medium text-[var(--text-primary)]">
        {selectedCount} selected
      </span>

      <div className="h-4 w-px bg-[var(--color-border)]" />

      {actions.map((action) => (
        <button
          key={action.id}
          onClick={action.onClick}
          className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors
            ${action.danger
              ? "text-[var(--text-danger,#e74c3c)] hover:bg-[var(--color-danger-bg,#ffebee)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)] hover:text-[var(--text-primary)]"
            }`}
        >
          {action.icon}
          <span>{action.label}</span>
        </button>
      ))}

      <div className="ml-auto">
        <button
          onClick={onClearSelection}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--sidebar-active)] hover:text-[var(--text-primary)] transition-colors"
        >
          <X size={13} />
          <span>Clear selection</span>
        </button>
      </div>
    </div>
  );
}