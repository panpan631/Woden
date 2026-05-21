import type { Workspace } from "../../../shared/types";

interface AppEditFooterProps {
  mode: "create" | "edit";
  workspace: Workspace | null;
}

export function AppEditFooter({ mode, workspace }: AppEditFooterProps) {
  if (mode !== "edit" || !workspace) return null;
  return (
    <div className="shrink-0 border-t px-8 py-2.5 text-xs" style={{ backgroundColor: "var(--content-bg)", borderColor: "var(--content-border)", color: "var(--text-secondary)" }}>
      创建于 {new Date(workspace.createdAt).toLocaleString("zh-CN")} · 最后更新{" "}
      {new Date(workspace.updatedAt).toLocaleString("zh-CN")}
    </div>
  );
}