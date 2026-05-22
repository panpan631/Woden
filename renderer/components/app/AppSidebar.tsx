import {
  BookOpen,
  Bot,
  Brain,
  Cpu,
  FolderKanban,
  Plus,
  Settings,
} from "lucide-react";
import type { Workspace } from "../../../shared/types";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";

export interface AppSidebarProps {
  loading: boolean;
  filteredWorkspaces: Workspace[];
  editingId: number | null;
  mode: "list" | "create" | "edit" | "settings" | "vault" | "skills" | "aiProviders";
  isWorkspaceView: boolean;
  onStartCreate: () => void;
  onSelectWorkspace: (workspace: Workspace) => void;
  onGoHome: () => void;
  onOpenVault: () => void;
  onOpenSkills: () => void;
  onOpenAiWorkspace: () => void;
  onOpenAiProviders: () => void;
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
    <Button
      onClick={onClick}
      variant="ghost"
      size="sm"
      className={cn(
        "w-full justify-start gap-2.5",
        active
          ? "bg-zinc-100 text-[var(--text-primary)] font-medium"
          : muted
            ? "text-[var(--sidebar-text-secondary)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)]"
            : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)]"
      )}
    >
      <Icon size={15} style={{ color: "var(--sidebar-text-secondary)" }} />
      {label}
    </Button>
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
        "w-full rounded-lg px-2.5 py-2 text-left transition-colors",
        active
          ? "bg-[var(--sidebar-active)]"
          : "hover:bg-[var(--sidebar-hover)]"
      )}
    >
      <div className="truncate text-xs font-semibold text-[var(--sidebar-text)] leading-tight">
        {workspace.name}
      </div>
      <div className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)] leading-tight">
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
  onOpenAiProviders,
  onOpenSettings,
}: AppSidebarProps) {
  return (
    <aside
      className="flex w-64 shrink-0 flex-col bg-[var(--sidebar-bg)]"
      style={{ borderRightColor: "var(--sidebar-border)", borderRightWidth: 1 }}
    >
      {/* Brand */}
      <div className="flex items-center px-4 py-4" style={{ borderBottomColor: "var(--sidebar-border)", borderBottomWidth: 1 }}>
        <p className="text-base font-bold leading-tight" style={{ color: "var(--text-primary)" }}>Woden</p>
      </div>

      {/* Workspace list */}
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-2">
        {loading ? (
          <p className="px-1 py-2 text-xs" style={{ color: "var(--text-secondary)" }}>加载中…</p>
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
      <div className="flex flex-col" style={{ borderTopColor: "var(--sidebar-border)", borderTopWidth: 1 }}>
        {/* Group 1 – main */}
        <div className="grid gap-0.5 px-3 pt-3 pb-1">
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
            icon={Brain}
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
        </div>

        {/* Divider */}
        <div className="mx-3 border-t border-[var(--sidebar-border)] opacity-60" />

        {/* Group 2 – system */}
        <div className="grid gap-0.5 px-3 pt-1 pb-1">
          <SidebarNavItem
            icon={Cpu}
            label="AI 配置"
            active={mode === "aiProviders"}
            muted
            onClick={onOpenAiProviders}
          />
          <SidebarNavItem
            icon={Settings}
            label="设置"
            active={mode === "settings"}
            muted
            onClick={onOpenSettings}
          />
        </div>

        {/* New workspace text button */}
        <button
          type="button"
          onClick={onStartCreate}
          className="flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--sidebar-text-secondary)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)] rounded-md transition-colors w-full justify-start mb-2"
        >
          <Plus size={13} />
          新建工作空间
        </button>
      </div>
    </aside>
  );
}