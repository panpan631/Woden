import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Maximize2, Minimize2, StickyNote, X } from "lucide-react";
import { Button } from "../ui/button";

const DEFAULT_WIDTH = "85vw";
const DEFAULT_MAX_WIDTH = "1280px";
const DEFAULT_HEIGHT = "85vh";
const MAXIMIZED_WIDTH = "96vw";
const MAXIMIZED_MAX_WIDTH = "none";
const MAXIMIZED_HEIGHT = "92vh";

export function ExpandedNoteEditor({
  open,
  title: initialTitle,
  content: initialContent,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  content: string;
  onSave: (title: string, content: string) => Promise<void> | void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [maximized, setMaximized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    if (open) {
      setTitle(initialTitle);
      setContent(initialContent);
      setMaximized(false);
      setValidationMsg(null);
    }
  }, [initialContent, initialTitle, open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => titleRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (open) {
      savingRef.current = false;
      setSaving(false);
    }
  }, [open]);

  const triggerSave = useCallback(async () => {
    if (savingRef.current) return;

    if (!title.trim() && !content.trim()) {
      setValidationMsg("请输入标题或内容");
      titleRef.current?.focus();
      return;
    }

    setValidationMsg(null);
    savingRef.current = true;
    setSaving(true);

    try {
      await Promise.resolve(onSave(title, content));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [content, onSave, title]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (savingRef.current) return;
        void triggerSave();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, triggerSave]);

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
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-zinc-950/45 pt-6">
      <div
        className="flex flex-col rounded-xl border border-zinc-200 bg-white shadow-xl transition-all duration-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="展开编辑"
        style={{
          width: maximized ? MAXIMIZED_WIDTH : DEFAULT_WIDTH,
          maxWidth: maximized ? MAXIMIZED_MAX_WIDTH : DEFAULT_MAX_WIDTH,
          height: maximized ? MAXIMIZED_HEIGHT : DEFAULT_HEIGHT,
        }}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <StickyNote size={16} className="text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-900">
              {maximized ? "展开编辑（放大）" : "展开编辑"}
            </h3>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMaximized((prev) => !prev)}
              className="text-zinc-400 hover:text-zinc-600"
              title={maximized ? "还原" : "放大"}
            >
              {maximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </Button>
            <Button variant="ghost" size="sm" onClick={handleCancel} className="text-zinc-400 hover:text-zinc-600">
              <X size={15} />
            </Button>
          </div>
        </div>

        <div className="shrink-0 px-5 pb-2 pt-4">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="笔记标题"
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-900 outline-none focus:border-zinc-400"
          />
        </div>

        <div className="min-h-0 flex-1 px-5 pb-2">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="笔记内容（支持 Markdown 格式）"
            className="h-full w-full resize-none rounded-lg border border-zinc-200 px-3 py-2.5 font-mono text-xs leading-relaxed text-zinc-700 outline-none focus:border-zinc-400"
            style={{ minHeight: maximized ? "40vh" : "300px" }}
          />
        </div>

        <div className="h-4 shrink-0 px-5 text-[10px] font-medium leading-tight text-red-500">
          {validationMsg || "\u00A0"}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-zinc-100 px-5 py-3">
          <span className="text-[10px] text-zinc-400">
            按 Ctrl/Cmd + S 快速保存
            {hasChanges && !validationMsg ? <span className="ml-2 text-amber-500">有未保存的更改</span> : null}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleCancel}>
              取消
            </Button>
            <Button variant="primary" size="sm" onClick={() => void triggerSave()} disabled={saving}>
              {saving ? <Loader2 size={12} className="mr-1 animate-spin" /> : null}
              {saving ? "保存中…" : "保存"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
