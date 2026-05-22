import {
  BookOpen,
  Bot,
  FolderKanban,
  Lightbulb,
  Plus,
  Settings,
} from "lucide-react";
import type { Workspace } from "../../../shared/types";
import { cn } from "../../lib/utils";

export interface AppSidebarProps {
  loading: boolean;
  filteredWorkspaces: Workspace[];
  editingId: number | null;
  mode: "list" | "create" | "edit" | "settings" | "vault" | "skills";
  isWorkspaceView: boolean;
  onStartCreate: () => void;
  onSelectWorkspace: (workspace: Workspace) => void;
  onGoHome: () => void;
  onOpenVault: () => void;
  onOpenSkills: () => void;
  onOpenAiWorkspace: () => void;
  onOpenSettings: () => void;
}

// ── Sidebar helpers ───────────────────────────────────────────────────────────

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

function WorkspaceNavItem({
  workspace,
  active,
  onClick,
}: {
  workspace: Workspace;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-md px-3 py-1.5 text-left transition-colors",
        active
          ? "bg-[var(--sidebar-active-bg)]"
          : "hover:bg-[var(--color-hover)]"
      )}
    >
      <div className="truncate text-sm font-medium text-[var(--color-text-primary)]">
        {workspace.name}
      </div>
      <div className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">
        {workspace.projectFolder || workspace.description || "—"}
      </div>
    </button>
  );
}

// ── AppSidebar ────────────────────────────────────────────────────────────────

export function AppSidebar({
  loading,
  filteredWorkspaces,
  editingId,
  mode,
  isWorkspaceView,
  onStartCreate,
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
      {/* Top area: centered Woden */}
      <div className="flex items-center justify-center h-12 px-4">
        <p className="text-base font-semibold text-[var(--color-text-primary)]">
          Woden
        </p>
      </div>

      {/* New workspace button */}
      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={onStartCreate}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] px-3 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-hover)] transition-colors h-8"
        >
          <Plus size={16} />
          新建工作空间
        </button>
      </div>

      {/* Workspace list */}
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-2">
        {loading ? (
          <p className="px-1 py-2 text-xs text-[var(--color-text-muted)]">加载中…</p>
        ) : filteredWorkspaces.length === 0 ? null : (
          <div className="grid gap-0.5">
            {filteredWorkspaces.map((ws) => (
              <WorkspaceNavItem
                key={ws.id}
                workspace={ws}
                active={ws.id === editingId && (mode === "edit" || mode === "create")}
                onClick={() => onSelectWorkspace(ws)}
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