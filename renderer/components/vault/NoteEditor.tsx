import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";

/**
 * NoteEditor — dialog for creating or editing a note.
 * Ctrl/Cmd + S to save.
 *
 * Prevents accidental close:
 * - Clicking outside / backdrop does NOT close.
 * - Close only via Cancel (with unsaved-changes confirmation) or Save.
 *
 * mode: "create" — blank form, always calls add flow.
 * mode: "edit"   — pre-fills with existing item data, calls update flow.
 */
export function NoteEditor({
  open,
  mode,
  initialTitle,
  initialContent,
  onSave,
  onClose
}: {
  open: boolean;
  mode: "create" | "edit";
  initialTitle: string;
  initialContent: string;
  onSave: (title: string, content: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const titleRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    setTitle(initialTitle);
    setContent(initialContent);
  }, [initialTitle, initialContent, open]);

  // Ctrl/Cmd + S to save
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (!savingRef.current) {
          savingRef.current = true;
          onSave(title, content);
          setTimeout(() => { savingRef.current = false; }, 500);
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, title, content, onSave]);

  // Track whether user has made changes relative to initial values
  const hasChanges = title !== initialTitle || content !== initialContent;

  function handleCancel() {
    if (hasChanges) {
      const confirmed = window.confirm("有未保存的更改，确定要放弃吗？");
      if (!confirmed) return;
    }
    onClose();
  }

  if (!open) return null;
  return (
    // NOTE: backdrop intentionally has NO onClick handler.
    // Clicking outside must NOT close the editor (only Cancel/Save close it).
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45">
      <div
        className="flex w-[480px] max-h-[80vh] flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={mode === "create" ? "创建笔记" : "编辑笔记"}
      >
        <h3 className="text-sm font-semibold text-zinc-900">
          {mode === "create" ? "创建笔记" : "编辑笔记"}
        </h3>
        <input
          ref={titleRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="笔记标题"
          className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-400"
        />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="笔记内容（支持 Markdown 格式）…"
          rows={12}
          className="w-full min-h-[200px] resize-y rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs text-zinc-700 outline-none focus:border-zinc-400"
        />
        <div className="flex items-center justify-between text-[10px] text-zinc-400">
          <span>按 Ctrl/Cmd + S 快速保存</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={handleCancel}>取消</Button>
            <Button variant="primary" size="sm" onClick={() => onSave(title, content)}>保存</Button>
          </div>
        </div>
      </div>
    </div>
  );
}