import {
  BookOpen,
  Bot,
  FolderKanban,
  Lightbulb,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Settings,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Workspace } from "../../../shared/types";
import { cn } from "../../lib/utils";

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
  onRenameWorkspace: (id: number, newName: string) => Promise<void>;
  onTogglePinned: (workspace: Workspace) => Promise<void> | void;
  onDeleteWorkspace: (workspace: Workspace) => void;
  onSelectWorkspace: (workspace: Workspace) => void;
  onGoHome: () => void;
  onOpenVault: () => void;
  onOpenSkills: () => void;
  onOpenAiWorkspace: () => void;
  onOpenSettings: () => void;
}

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
        "flex h-9 w-full items-center gap-2 rounded-md px-1.5 text-sm font-medium transition-colors",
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

function WorkspaceNavItem({
  workspace,
  active,
  selected,
  onSelect,
  onRename,
  onTogglePinned,
  onDelete,
}: {
  workspace: Workspace;
  active: boolean;
  selected: boolean;
  onSelect: () => void;
  onRename: (newName: string) => Promise<void>;
  onTogglePinned: () => Promise<void> | void;
  onDelete: () => void;
}) {
  const maxNameLength = 32;
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef("");
  const originalNameRef = useRef(workspace.name);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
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
    originalNameRef.current = workspace.name;
  }

  async function confirmRename() {
    if (savingRef.current) return;

    const trimmed = valueRef.current.trim();
    if (!trimmed || trimmed === originalNameRef.current) {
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
    setEditValue(originalNameRef.current);
    valueRef.current = originalNameRef.current;
    setEditing(false);
  }

  return (
    <div
      className="relative w-full min-w-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {editing ? (
        <div className="w-full min-w-0 rounded-md bg-[var(--color-hover)] px-3 py-1.5">
          <input
            ref={inputRef}
            type="text"
            value={editValue}
            maxLength={maxNameLength}
            onChange={(event) => {
              setEditValue(event.target.value);
              valueRef.current = event.target.value;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void confirmRename();
              } else if (event.key === "Escape") {
                cancelRename();
              }
            }}
            onBlur={() => {
              if (!savingRef.current) {
                void confirmRename();
              }
            }}
            className="block w-full min-w-0 rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-0.5 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent)]"
          />
        </div>
      ) : (
        <div
          className={cn(
            "w-full min-w-0 rounded-md transition-colors",
            active
              ? "bg-[var(--sidebar-active-bg)]"
              : selected
                ? "bg-[var(--color-hover)]"
                : "hover:bg-[var(--color-hover)]"
          )}
        >
          <div className="flex w-full min-w-0 items-center px-1.5 py-1.5">
            <button
              type="button"
              onClick={onSelect}
              className="flex w-full min-w-0 items-center justify-between text-left"
            >
              <span className="flex min-w-0 flex-1 items-center overflow-hidden">
                <span className="block w-full truncate whitespace-nowrap overflow-hidden text-ellipsis text-sm font-medium text-[var(--color-text-primary)]">
                  {workspace.name}
                </span>
                {workspace.pinned ? (
                  <Pin
                    size={12}
                    className="ml-1 shrink-0 text-[var(--color-text-muted)]"
                    aria-label="已置顶"
                  />
                ) : null}
              </span>
            </button>
            <div className="ml-2 shrink-0">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setMenuOpen((prev) => !prev);
                }}
                aria-label="工作空间更多操作"
                className={cn(
                  "rounded p-0.5 text-[var(--color-text-muted)] transition-opacity hover:bg-[var(--sidebar-active-bg)] hover:text-[var(--color-text-primary)]",
                  hovered || menuOpen ? "opacity-100" : "pointer-events-none opacity-0"
                )}
              >
                <MoreHorizontal size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {menuOpen ? (
        <div
          ref={menuRef}
          className="absolute right-0 top-full z-[100] mt-1 w-36 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1 shadow-lg"
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setMenuOpen(false);
              void onTogglePinned();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-hover)]"
          >
            <Pin size={13} className="text-[var(--color-text-muted)]" />
            {workspace.pinned ? "取消置顶" : "置顶"}
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleRenameClick();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-hover)]"
          >
            <Pencil size={13} className="text-[var(--color-text-muted)]" />
            重命名
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setMenuOpen(false);
              onDelete();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-50"
          >
            <Trash2 size={13} />
            删除
          </button>
        </div>
      ) : null}
    </div>
  );
}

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
  onTogglePinned,
  onDeleteWorkspace,
  onSelectWorkspace,
  onGoHome,
  onOpenVault,
  onOpenSkills,
  onOpenAiWorkspace,
  onOpenSettings,
}: AppSidebarProps) {
  // Fixed sidebar width — resizing has been disabled
  const SIDEBAR_FIXED_WIDTH = 200;

  return (
    <aside
      className="flex shrink-0 flex-col bg-[var(--color-bg)]"
      style={{
        width: SIDEBAR_FIXED_WIDTH,
        borderRightColor: "var(--color-border)",
        borderRightWidth: 1,
      }}
    >
      <div className="flex h-14 items-center justify-center px-1.5">
        <p className="text-xl font-bold tracking-tight text-[var(--color-text-primary)]">
          Woden
        </p>
      </div>

      <div className="px-1.5 pb-3 pt-4">
        <button
          type="button"
          onClick={onStartCreate}
          className="flex w-full items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]"
        >
          <Plus size={16} />
          新建工作空间
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-1.5 pb-2">
        {loading ? (
          <p className="px-1 py-2 text-xs text-[var(--color-text-muted)]">
            加载中…
          </p>
        ) : filteredWorkspaces.length === 0 ? null : (
          <div className="grid gap-0.5">
            {filteredWorkspaces.map((workspace) => (
              <WorkspaceNavItem
                key={workspace.id}
                workspace={workspace}
                active={workspace.id === editingId && (mode === "edit" || mode === "create")}
                selected={workspace.id === selectedWorkspaceId}
                onSelect={() => onSelectWorkspace(workspace)}
                onRename={(newName) => onRenameWorkspace(workspace.id, newName)}
                onTogglePinned={() => onTogglePinned(workspace)}
                onDelete={() => onDeleteWorkspace(workspace)}
              />
            ))}
          </div>
        )}
      </div>

      <div
        className="flex flex-col pb-2"
        style={{ borderTopColor: "var(--color-border)", borderTopWidth: 1 }}
      >
        <div className="grid gap-0.5 px-1.5 pt-3">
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