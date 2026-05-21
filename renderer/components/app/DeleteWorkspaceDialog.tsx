import * as Dialog from "@radix-ui/react-dialog";
import { RefreshCw } from "lucide-react";
import type { Workspace } from "../../../shared/types";
import { Button } from "../ui/button";

interface DeleteWorkspaceDialogProps {
  workspace: Workspace | null;
  deletingWorkspaceId: number | null;
  onOpenChange: (open: boolean) => void;
  onConfirmDelete: () => void;
}

export function DeleteWorkspaceDialog({
  workspace,
  deletingWorkspaceId,
  onOpenChange,
  onConfirmDelete,
}: DeleteWorkspaceDialogProps) {
  return (
    <Dialog.Root
      open={workspace !== null}
      onOpenChange={onOpenChange}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-zinc-950/35 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-white p-5 shadow-lg outline-none" style={{ borderColor: "var(--content-border)" }}>
          <Dialog.Title className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            删除工作空间
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-6" style={{ color: "var(--text-secondary)" }}>
            删除此工作空间将同时删除：
          </Dialog.Description>
          <ul className="mt-3 grid gap-2 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: "var(--content-border)", backgroundColor: "var(--input-bg)", color: "var(--sidebar-text)" }}>
            <li>工作空间配置</li>
            <li>AI 聊天记录</li>
            <li>本地工具配置</li>
          </ul>
          <p className="mt-3 text-sm" style={{ color: "var(--text-secondary)" }}>
            是否继续删除「{workspace?.name ?? ""}」？此操作不可恢复。
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button>取消</Button>
            </Dialog.Close>
            <Button
              onClick={onConfirmDelete}
              disabled={deletingWorkspaceId !== null}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deletingWorkspaceId !== null && (
                <RefreshCw size={14} className="animate-spin" />
              )}
              删除
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}