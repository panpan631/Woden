import {
  BookOpen,
  Bot,
  Brain,
  Cpu,
  FileUp,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
  Settings,
} from "lucide-react";
import type { Workspace } from "../../../shared/types";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { cn } from "../../lib/utils";
export interface AppSidebarProps {
  loading: boolean;
  query: string;
  importingJson: boolean;
  filteredWorkspaces: Workspace[];
  editingId: number | null;
  mode: "list" | "create" | "edit" | "settings" | "vault" | "skills" | "aiProviders";
  isWorkspaceView: boolean;
  onQueryChange: (value: string) => void;
  onStartCreate: () => void;
  onImportWorkspace: () => void;
  onSelectWorkspace: (workspace: Workspace) => void;
  onGoHome: () => void;
  onOpenVault: () => void;
  onOpenSkills: () => void;
  onOpenAiWorkspace: () => void;
  onOpenAiProviders: () => void;
  onOpenSettings: () => void;
}

// ── Sidebar helpers ───────────────────────────────────────────────────────────

function SidebarActionBtn({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      variant="secondary"
      size="sm"
      className={cn("w-full justify-start", className)}
      {...props}
    >
      {children}
    </Button>
  );
}

function SidebarNavItem({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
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
          ? "bg-[var(--sidebar-active)] text-[var(--text-primary)] font-medium"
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
  query,
  importingJson,
  filteredWorkspaces,
  editingId,
  mode,
  isWorkspaceView,
  onQueryChange,
  onStartCreate,
  onImportWorkspace,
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
      <div className="flex items-center gap-3 px-4 py-4" style={{ borderBottomColor: "var(--sidebar-border)", borderBottomWidth: 1 }}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1a1a1a] text-white">
          <FolderKanban size={16} />
        </div>
        <div>
          <p className="text-base font-bold leading-tight" style={{ color: "var(--text-primary)" }}>Woden</p>
          <p className="text-xs" style={{ color: "var(--sidebar-text-secondary)" }}>本地项目启动器</p>
        </div>
      </div>

      {/* Top actions */}
      <div className="grid gap-1.5 px-3 py-3">
        <SidebarActionBtn onClick={onStartCreate}>
          <Plus size={13} />
          新建工作空间
        </SidebarActionBtn>
        <SidebarActionBtn
          onClick={onImportWorkspace}
          disabled={importingJson}
        >
          {importingJson
            ? <RefreshCw size={13} className="animate-spin" />
            : <FileUp size={13} />}
          导入 JSON
        </SidebarActionBtn>

        {/* Search */}
        <div className="relative mt-1">
          <Search
            size={13}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--sidebar-text-secondary)" }}
          />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="搜索工作空间…"
            className="h-8 pl-8 pr-3 text-xs"
            style={{ backgroundColor: "var(--input-bg)", borderColor: "var(--input-border)", color: "var(--sidebar-text)" }}
          />
        </div>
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
      <div className="grid gap-0.5 px-3 py-3" style={{ borderTopColor: "var(--sidebar-border)", borderTopWidth: 1 }}>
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
        <SidebarNavItem
          icon={Cpu}
          label="AI 配置"
          active={mode === "aiProviders"}
          onClick={onOpenAiProviders}
        />
        <SidebarNavItem
          icon={Settings}
          label="设置"
          active={mode === "settings"}
          onClick={onOpenSettings}
        />
      </div>
    </aside>
  );
}