import React from "react";
import type { SlashCommand } from "./slashCommands";

interface AIWorkspaceSlashMenuProps {
  open: boolean;
  commands: SlashCommand[];
  activeIndex: number;
  onSelect: (id: string) => void;
}

/**
 * Floating slash command menu rendered above the composer textarea.
 * Only visible when open is true.
 */
export const AIWorkspaceSlashMenu: React.FC<AIWorkspaceSlashMenuProps> = ({
  open,
  commands,
  activeIndex,
  onSelect,
}) => {
  if (!open || commands.length === 0) return null;

  return (
    <div
      className="absolute bottom-full left-0 mb-1 w-64 bg-[var(--sidebar-bg)] border border-[var(--border-color)] rounded-lg shadow-lg overflow-hidden z-50"
      role="listbox"
      aria-label="斜杠命令"
    >
      {commands.map((cmd, index) => (
        <button
          key={cmd.id}
          role="option"
          aria-selected={index === activeIndex}
          className={`w-full px-3 py-2 text-left flex items-center gap-2 transition-colors ${
            index === activeIndex
              ? "bg-[var(--accent)]/10 text-[var(--accent)]"
              : "text-[var(--text-primary)] hover:bg-[var(--content-bg)]"
          }`}
          onMouseDown={(e) => {
            e.preventDefault();
            onSelect(cmd.id);
          }}
        >
          <span className="font-medium text-sm whitespace-nowrap">
            {cmd.label}
          </span>
          <span className="text-xs text-[var(--text-secondary)] truncate">
            {cmd.description}
          </span>
        </button>
      ))}
    </div>
  );
};