import { ArrowLeft, ClipboardCopy, Download, Save } from "lucide-react";
import type { FrameworkMode } from "./skillPromptBuilder";
import { modeNames } from "./skillPromptBuilder";
import { Button } from "../ui/button";

interface SkillFormHeaderProps {
  mode: FrameworkMode;
  projectName: string;
  editingName: boolean;
  saved: boolean;
  copied: boolean;
  notice?: string | null;
  onBackToList: () => void;
  onModeChange: (mode: FrameworkMode) => void;
  onEditName: (value: boolean) => void;
  onNameChange: (value: string) => void;
  onSaveName: () => void;
  onCopyPrompt: () => void;
  onSavePrompt: () => void;
  onSave: () => void;
}

export function SkillFormHeader({
  mode,
  projectName,
  editingName,
  saved,
  copied,
  notice,
  onBackToList,
  onModeChange,
  onEditName,
  onNameChange,
  onSaveName,
  onCopyPrompt,
  onSavePrompt,
  onSave,
}: SkillFormHeaderProps) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-[var(--content-border)] bg-[var(--content-bg)] px-6 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBackToList} className="gap-1.5">
          <ArrowLeft size={14} />
          返回
        </Button>
        <span className="rounded-full bg-[var(--sidebar-active)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
          当前：{modeNames[mode]}
        </span>
        {editingName ? (
          <input
            className="h-8 min-w-64 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm outline-none"
            defaultValue={projectName}
            onChange={(event) => onNameChange(event.target.value)}
            onBlur={onSaveName}
            onKeyDown={(event) => { if (event.key === "Enter") onSaveName(); }}
            autoFocus
          />
        ) : (
          <button
            className="truncate text-sm font-semibold text-[var(--text-primary)]"
            onClick={() => onEditName(true)}
          >
            {projectName}
          </button>
        )}
        <div className="flex rounded-lg border border-[var(--content-border)] bg-[var(--input-bg)] p-0.5">
          {(["build", "analyze"] as FrameworkMode[]).map((item) => (
            <button
              key={item}
              className={`rounded-md px-2 py-1 text-xs ${
                mode === item
                  ? "bg-[var(--content-bg)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)]"
              }`}
              onClick={() => onModeChange(item)}
            >
              {modeNames[item]}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={onCopyPrompt}>
          <ClipboardCopy size={13} />{copied ? "已复制" : "📋 导出 Prompt"}
        </Button>
        <Button size="sm" onClick={onSavePrompt}>
          <Download size={13} />保存 Prompt
        </Button>
        <Button size="sm" onClick={onSave}>
          <Save size={13} />{saved ? "已保存" : "保存"}
        </Button>
      </div>
      {notice && <p className="text-xs text-[var(--text-secondary)]">{notice}</p>}
    </div>
  );
}