import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { TagInput, normalizeTags } from "./TagInput";

/**
 * TagEditorDialog — modal dialog for editing tags on a vault item.
 * Provides a TagInput and Save/Cancel buttons.
 */
export function TagEditorDialog({
  open,
  tags,
  onSave,
  onClose
}: {
  open: boolean;
  tags: string[];
  onSave: (tags: string[]) => void;
  onClose: () => void;
}) {
  const [localTags, setLocalTags] = useState(tags);

  useEffect(() => {
    setLocalTags(tags);
  }, [tags, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-[340px] rounded-xl border border-zinc-200 bg-white p-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="编辑标签"
      >
        <h3 className="mb-2 text-sm font-semibold text-zinc-900">编辑标签</h3>
        <p className="mb-3 text-[10px] text-zinc-400">以逗号分隔输入多个标签，系统会自动去重和规范化。</p>
        <TagInput tags={localTags} onChange={(t) => setLocalTags(t)} />
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>取消</Button>
          <Button variant="primary" size="sm" onClick={() => { onSave(normalizeTags(localTags)); onClose(); }}>保存</Button>
        </div>
      </div>
    </div>
  );
}
