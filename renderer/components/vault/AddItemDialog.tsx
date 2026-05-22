import { FileText, FolderPlus, Link, StickyNote } from "lucide-react";
import { Button } from "../ui/button";

/**
 * AddItemDialog — modal dialog with options to add a file, folder, URL, or note.
 */
export function AddItemDialog({
  open,
  onClose,
  onAddFile,
  onAddFolder,
  onAddUrl,
  onAddNote
}: {
  open: boolean;
  onClose: () => void;
  onAddFile: () => void;
  onAddFolder: () => void;
  onAddUrl: () => void;
  onAddNote: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-[280px] rounded-xl border border-zinc-200 bg-white p-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="添加到知识库"
      >
        <h3 className="mb-3 text-sm font-semibold text-zinc-900">添加到知识库</h3>
        <div className="grid gap-2">
          <Button variant="secondary" className="justify-start" onClick={onAddFile}>
            <FileText size={14} /> 添加文件
          </Button>
          <Button variant="secondary" className="justify-start" onClick={onAddFolder}>
            <FolderPlus size={14} /> 添加文件夹
          </Button>
          <Button variant="secondary" className="justify-start" onClick={onAddUrl}>
            <Link size={14} /> 添加链接
          </Button>
          <Button variant="secondary" className="justify-start" onClick={onAddNote}>
            <StickyNote size={14} /> 添加笔记
          </Button>
        </div>
        <div className="mt-3 px-1 text-xs text-zinc-400 leading-relaxed select-none">
          <div>支持格式：txt、md、pdf、docx、pptx、网页链接、笔记</div>
          <div>部分支持：xlsx、图片（预览开发中）</div>
          <div>暂不支持：cad、视频、音频</div>
        </div>
        <Button variant="ghost" className="mt-3 w-full" onClick={onClose}>
          取消
        </Button>
      </div>
    </div>
  );
}