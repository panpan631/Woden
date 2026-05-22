import { motion } from "framer-motion";
import { FolderKanban, Plus, RefreshCw } from "lucide-react";
import type { Workspace } from "../../../shared/types";
import { WorkspaceCard } from "../WorkspaceCard";
import { Button } from "../ui/button";
import { useEffect, useRef } from "react";

export interface WorkspaceListViewProps {
  workspaces: Workspace[];
  filteredWorkspaces: Workspace[];
  query: string;
  selectedWorkspaceId: number | null;
  launchingId: number | null;
  runningTool: string | null;
  onRefresh: () => void;
  onStartCreate: () => void;
  onLaunch: (workspace: Workspace) => void;
  onEdit: (workspace: Workspace) => void;
  onAiChat?: (workspace: Workspace) => void;
  onExport: (workspace: Workspace) => void;
  onDuplicate: (workspace: Workspace) => void;
  onRunTool: (workspace: Workspace, toolId: string) => void;
}

export function WorkspaceListView({
  workspaces,
  filteredWorkspaces,
  query,
  selectedWorkspaceId,
  launchingId,
  runningTool,
  onRefresh,
  onStartCreate,
  onLaunch,
  onEdit,
  onAiChat,
  onExport,
  onDuplicate,
  onRunTool,
}: WorkspaceListViewProps) {
  const selectedCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedWorkspaceId !== null && selectedCardRef.current) {
      selectedCardRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [selectedWorkspaceId]);
  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Page header */}
      <div className="flex shrink-0 items-center justify-between border-b px-8 py-4" style={{ backgroundColor: "var(--content-bg)", borderColor: "var(--content-border)" }}>
        <div>
          <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>工作空间</h2>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {workspaces.length > 0
              ? `共 ${workspaces.length} 个${query ? ` · 筛选后 ${filteredWorkspaces.length} 个` : ""}`
              : "点击「新建工作空间」开始"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onRefresh}
          className="text-[var(--text-secondary)]"
        >
          <RefreshCw size={13} />
          刷新
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-8 py-6" style={{ backgroundColor: "var(--content-bg)" }}>
        {filteredWorkspaces.length === 0 ? (
          /* Empty state */
          <div className="flex h-full min-h-[280px] items-center justify-center">
            <div className="max-w-xs text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--sidebar-active)]">
                <FolderKanban size={24} className="text-[var(--text-secondary)]" />
              </div>
              <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                {query ? "无匹配结果" : "还没有工作空间"}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {query
                  ? "换个关键词试试，或清空搜索框查看全部"
                  : "为每个项目创建一个工作空间，一键启动文件夹、链接、命令和 AI 助手。"}
              </p>
              {!query && (
                <Button
                  onClick={onStartCreate}
                  variant="primary"
                  size="sm"
                  className="mt-4"
                >
                  <Plus size={13} />
                  新建工作空间
                </Button>
              )}
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15 }}
            className="grid gap-3 items-start"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))"
            }}
          >
            {filteredWorkspaces.map((ws) => (
              <div
                key={ws.id}
                ref={ws.id === selectedWorkspaceId ? selectedCardRef : undefined}
              >
                <WorkspaceCard
                  workspace={ws}
                  launching={launchingId === ws.id}
                  runningTool={runningTool}
                  onLaunch={() => onLaunch(ws)}
                  onEdit={() => onEdit(ws)}
                  onAiChat={onAiChat ? () => onAiChat(ws) : undefined}
                  onExport={() => onExport(ws)}
                  onDuplicate={() => onDuplicate(ws)}
                  onRunTool={(id) => onRunTool(ws, id)}
                />
              </div>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
}