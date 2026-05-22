import {
  BookOpen,
  Bot,
  FolderKanban,
  Lightbulb,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings,
  Trash2,
} from "lucide-react";
import type { Workspace } from "../../../shared/types";
import { cn } from "../../lib/utils";
import { useEffect, useRef, useState } from "react";

export interface AppSidebarProps {
  loading: boolean;
  filteredWorkspaces: Workspace[];
  editingId: number | null;
  selectedWorkspaceId: number | null;
  mode: "list" | "create" | "edit" | "settings" | "vault" | "skills";
  isWorkspaceView: boolean;
  launchingId: number | null;
  onStartCreate: () => void;
  onLaunchWorkspace: (workspace: Workspace) => void;
  onEditWorkspace: (workspace: Workspace) => void;
  onRenameWorkspace: (id: number, newName: string) => void;
  onDeleteWorkspace: (workspace: Workspace) => void;
  onSelectWorkspace: (workspace: Workspace) => void;
  onGoHome: () => void;
  onOpenVault: () => void;
  onOpenSkills: () => void;
  onOpenAiWorkspace: () => void;
  onOpenSettings: () => void;
}

// ── SidebarNavItem ────────────────────────────────────────────────────────────

function SidebarNavItem({
  icon: Icon,
  label,
  active,
  muted,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  muted?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
        "h-9",
        active
          ? "bg-[var(--sidebar-active-bg)] text-[var(--color-text-primary)]"
          : muted
            ? "text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]"
            : "text-[var(--color-text-primary)] hover:bg-[var(--color-hover)]"
      )}
    >
      <Icon size={16} className="shrink-0 text-[var(--color-text-muted)]" />
      {label}
    </button>
  );
}

// ── WorkspaceNavItem ──────────────────────────────────────────────────────────

function WorkspaceNavItem({
  workspace,
  active,
  selected,
  onSelect,
  onRename,
  onDelete,
}: {
  workspace: Workspace;
  active: boolean;
  selected: boolean;
  onSelect: () => void;
  onRename: (newName: string) => Promise<void>;
  onDelete: () => void;
}) {
  const MAX_NAME_LENGTH = 32;
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef("");
  const savingRef = useRef(false);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  function handleRenameClick() {
    setMenuOpen(false);
    setEditing(true);
    setEditValue(workspace.name);
    valueRef.current = workspace.name;
  }

  async function confirmRename() {
    if (savingRef.current) return;

    const raw = valueRef.current;
    const trimmed = raw.trim();

    if (!trimmed || trimmed === workspace.name) {
      setEditing(false);
      return;
    }

    try {
      savingRef.current = true;
      await onRename(trimmed);
    } finally {
      savingRef.current = false;
      setEditing(false);
    }
  }

  function cancelRename() {
    setEditValue(workspace.name);
    valueRef.current = workspace.name;
    setEditing(false);
  }

  return (
    <div
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {editing ? (
        <div className="flex items-center gap-1 px-3 py-1.5">
          <input
            ref={inputRef}
            type="text"
            value={editValue}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => {
              setEditValue(e.target.value);
              valueRef.current = e.target.value;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void confirmRename();
              } else if (e.key === "Escape") {
                cancelRename();
              }
            }}
            onBlur={() => {
              if (!savingRef.current) {
                void confirmRename();
              }
            }}
            className="flex-1 rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-0.5 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent)]"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          className={cn(
            "group flex w-full items-center gap-1 rounded-md px-3 py-1.5 text-left transition-colors",
            active
              ? "bg-[var(--sidebar-active-bg)]"
              : selected
                ? "bg-[var(--color-hover)]"
                : "hover:bg-[var(--color-hover)]"
          )}
        >
          <span className="truncate flex-1 text-sm font-medium text-[var(--color-text-primary)]">
            {workspace.name}
          </span>
          {hovered && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              aria-label="工作空间更多操作"
              className="shrink-0 rounded p-0.5 text-[var(--color-text-muted)] hover:bg-[var(--sidebar-active-bg)] hover:text-[var(--color-text-primary)]"
            >
              <MoreHorizontal size={14} />
            </button>
          )}
        </button>
      )}

      {menuOpen && (
        <div
          ref={menuRef}
          className="absolute right-0 top-full z-[100] mt-1 w-36 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1 shadow-lg"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleRenameClick();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-hover)]"
          >
            <Pencil size={13} className="text-[var(--color-text-muted)]" />
            重命名
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              onDelete();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-50"
          >
            <Trash2 size={13} />
            删除
          </button>
        </div>
      )}
    </div>
  );
}

// ── AppSidebar ────────────────────────────────────────────────────────────────

export function AppSidebar({
  loading,
  filteredWorkspaces,
  editingId,
  selectedWorkspaceId,
  mode,
  isWorkspaceView,
  launchingId,
  onStartCreate,
  onLaunchWorkspace,
  onEditWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  onSelectWorkspace,
  onGoHome,
  onOpenVault,
  onOpenSkills,
  onOpenAiWorkspace,
  onOpenSettings,
}: AppSidebarProps) {
  return (
    <aside
      className="flex w-64 shrink-0 flex-col bg-[var(--color-bg)]"
      style={{ borderRightColor: "var(--color-border)", borderRightWidth: 1 }}
    >
      {/* Header */}
      <div className="flex h-14 items-center justify-center px-4">
        <p className="text-xl font-bold tracking-tight text-[var(--color-text-primary)]">
          Woden
        </p>
      </div>

      {/* New workspace button — ghost full-width, spaced below header */}
      <div className="px-3 pb-3 pt-4">
        <button
          type="button"
          onClick={onStartCreate}
          className="flex w-full items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]"
        >
          <Plus size={16} />
          新建工作空间
        </button>
      </div>

      {/* Workspace list — vertical scroll only, single-line ellipsis */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-2">
        {loading ? (
          <p className="px-1 py-2 text-xs text-[var(--color-text-muted)]">
            加载中…
          </p>
        ) : filteredWorkspaces.length === 0 ? null : (
          <div className="grid gap-0.5">
            {filteredWorkspaces.map((ws) => (
              <WorkspaceNavItem
                key={ws.id}
                workspace={ws}
                active={ws.id === editingId && (mode === "edit" || mode === "create")}
                selected={ws.id === selectedWorkspaceId}
                onSelect={() => onSelectWorkspace(ws)}
                onRename={async (newName) => { onRenameWorkspace(ws.id, newName); }}
                onDelete={() => onDeleteWorkspace(ws)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <div
        className="flex flex-col pb-2"
        style={{ borderTopColor: "var(--color-border)", borderTopWidth: 1 }}
      >
        <div className="grid gap-0.5 px-3 pt-3">
          <SidebarNavItem
            icon={FolderKanban}
            label="工作空间"
            active={isWorkspaceView}
            onClick={onGoHome}
          />
          <SidebarNavItem
            icon={BookOpen}
            label="知识库"
            active={mode === "vault"}
            onClick={onOpenVault}
          />
          <SidebarNavItem
            icon={Lightbulb}
            label="技能中心"
            active={mode === "skills"}
            onClick={onOpenSkills}
          />
          <SidebarNavItem
            icon={Bot}
            label="AI 工作台"
            active={false}
            onClick={onOpenAiWorkspace}
          />
          <SidebarNavItem
            icon={Settings}
            label="设置"
            active={mode === "settings"}
            muted
            onClick={onOpenSettings}
          />
        </div>
      </div>
    </aside>
  );
}