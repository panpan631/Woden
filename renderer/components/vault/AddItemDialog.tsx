import { FileText, FolderPlus, Globe, StickyNote } from "lucide-react";
import { Button } from "../ui/button";

/**
 * AddItemDialog — redesigned for Knowledge Base V2.
 *
 * Knowledge Section:
 *   - Create Note
 *   - Save Web Page
 * Import Sources:
 *   - Import File
 *   - Import Folder
 */
export function AddItemDialog({
  open,
  onClose,
  onAddFile,
  onAddFolder,
  onAddUrl,
  onAddNote,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 backdrop-blur-sm">
      <div
        className="w-[300px] rounded-xl border border-zinc-200 bg-white p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="添加知识"
      >
        <h3 className="mb-1 text-sm font-semibold text-zinc-900">添加知识</h3>
        <p className="mb-4 text-[11px] text-zinc-400">保存你的思考成果，AI 将长期记忆并重复使用</p>

        {/* ── Knowledge Section ── */}
        <div className="mb-3">
          <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">知识</p>
          <div className="grid gap-1.5">
            <Button variant="secondary" className="justify-start" onClick={() => { onAddNote(); }}>
              <StickyNote size={14} /> 创建笔记
            </Button>
            <Button variant="secondary" className="justify-start" onClick={onAddUrl}>
              <Globe size={14} /> 保存网页
            </Button>
          </div>
        </div>

        {/* ── Import Section ── */}
        <div>
          <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">导入来源</p>
          <div className="grid gap-1.5">
            <Button variant="secondary" className="justify-start" onClick={onAddFile}>
              <FileText size={14} /> 导入文件
            </Button>
            <Button variant="secondary" className="justify-start" onClick={onAddFolder}>
              <FolderPlus size={14} /> 导入文件夹
            </Button>
          </div>
        </div>

        <div className="mt-3 px-1 text-xs text-zinc-400 leading-relaxed select-none border-t border-zinc-100 pt-3">
          <div>支持：txt、md、pdf、docx、pptx、网页链接、笔记</div>
          <div>导入的文件将自动提取文字内容</div>
        </div>
        <Button variant="ghost" className="mt-2 w-full" onClick={onClose}>
          取消
        </Button>
      </div>
    </div>
  );
}