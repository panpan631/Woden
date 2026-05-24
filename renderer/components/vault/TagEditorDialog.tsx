import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { TagInput, normalizeTags } from "./TagInput";
import { Loader2 } from "lucide-react";

/**
 * TagEditorDialog — modal dialog for editing tags on a vault item.
 * Provides a TagInput and Save/Cancel buttons.
 *
 * Async-aware save:
 * - If onSave returns a Promise, the dialog awaits it before closing.
 * - On failure: dialog stays open, error message shown, edited tags preserved.
 * - On success: dialog closes.
 */
export function TagEditorDialog({
  open,
  tags,
  onSave,
  onClose
}: {
  open: boolean;
  tags: string[];
  onSave: (tags: string[]) => Promise<void> | void;
  onClose: () => void;
}) {
  const [localTags, setLocalTags] = useState(tags);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset local tags whenever the dialog opens or the source tags change
  useEffect(() => {
    if (open) {
      setLocalTags(tags);
      setSaving(false);
      setError(null);
    }
  }, [tags, open]);

  if (!open) return null;

  async function handleSave() {
    const normalized = normalizeTags(localTags);
    setSaving(true);
    setError(null);
    try {
      const result = onSave(normalized);
      // Support both sync and async callbacks
      if (result instanceof Promise) {
        await result;
      }
      // Save succeeded — close dialog
      onClose();
    } catch (err) {
      // Save failed — keep dialog open, show error
      console.error("Tag save failed:", err);
      setError(typeof err === "string" ? err : (err instanceof Error ? err.message : "保存标签失败，请重试。"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 backdrop-blur-sm">
      <div
        className="w-[340px] rounded-xl border border-zinc-200 bg-white p-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="编辑标签"
      >
        <h3 className="mb-2 text-sm font-semibold text-zinc-900">编辑标签</h3>
        <p className="mb-3 text-[10px] text-zinc-400">标签用于给知识库内容打上多个检索标记，方便搜索、筛选和 AI 引用。输入标签后按 Enter 创建，可添加多个标签。</p>
        <TagInput tags={localTags} onChange={(t) => setLocalTags(t)} />
        {error && (
          <p className="mt-2 text-[11px] text-red-500">{error}</p>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>取消</Button>
          <Button variant="primary" size="sm" onClick={() => void handleSave()} disabled={saving}>
            {saving ? <Loader2 size={12} className="animate-spin" /> : null}
            {saving ? "保存中…" : "保存"}
          </Button>
        </div>
      </div>
    </div>
  );
}