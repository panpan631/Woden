import { useCallback, useEffect, useRef, useState, memo } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ChevronDown,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  X,
  Trash2,
  ChevronUp,
  ChevronDown as ChevronDownIcon,
  File,
  Folder,
  Globe,
  Terminal,
  Code,
  ExternalLink,
} from "lucide-react";
import { emptyFormState, type WorkspaceFormState } from "../../workspaceForm";
import type { WorkspaceToolType } from "../../../shared/types";
import { Step4 } from "../../WorkspaceFormPage";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Field } from "../ui/field";
import { Checkbox } from "../ui/checkbox";
import { cn } from "../../lib/utils";
import { InstalledAppsDialog } from "../InstalledAppsDialog";

interface WorkspaceFormDialogProps {
  open: boolean;
  mode: "create" | "edit";
  /** Initial form state — only used to populate the dialog on open. */
  initialValue: WorkspaceFormState;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the final (submitted) form state. No per-keystroke calls. */
  onSubmit: (finalState: WorkspaceFormState) => void;
}

function deepEqual(a: WorkspaceFormState, b: WorkspaceFormState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ── Tool type labels ──────────────────────────────────────────────────────────

const TOOL_TYPE_LABELS: Record<string, string> = {
  command: "命令",
  script: "脚本",
  url: "网址",
  app: "应用",
  file: "文件",
  folder: "文件夹",
};

function getToolIcon(type: string) {
  switch (type) {
    case "command": return <Terminal size={14} />;
    case "script": return <Code size={14} />;
    case "url": return <Globe size={14} />;
    case "app": return <ExternalLink size={14} />;
    case "file": return <File size={14} />;
    case "folder": return <Folder size={14} />;
    default: return <Terminal size={14} />;
  }
}

/** Types that support native file/folder/program browsing. */
const BROWSE_TYPES = new Set(["file", "folder", "app", "script"]);

/**
 * Open the appropriate picker based on tool type.
 * Returns the selected path (or null if cancelled).
 */
async function browseTarget(type: string): Promise<string | null> {
  switch (type) {
    case "file":
      return window.workspace.pickFile();
    case "folder":
      return window.workspace.pickFolder();
    case "app":
      return window.workspace.pickProgram();
    case "script":
      return window.workspace.pickScript();
    default:
      return null;
  }
}

/**
 * What browse/search actions to show for the add-tool section.
 */
function getAddToolActions(type: string): { browse: boolean; searchApps: boolean } {
  switch (type) {
    case "app":
      return { browse: true, searchApps: true };
    case "file":
      return { browse: true, searchApps: false };
    case "folder":
      return { browse: true, searchApps: false };
    case "script":
      return { browse: true, searchApps: false };
    default:
      return { browse: false, searchApps: false };
  }
}

// ── Tool row (right column) — memoized ────────────────────────────────────────

interface ToolRowProps {
  tool: { id: string; type: string; name: string; target: string; autoStart?: boolean; launchDelaySeconds?: number; order?: number };
  index: number;
  total: number;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleAutoRun: () => void;
  onDelayChange: (seconds: number) => void;
  /** Called when user picks a new target via browse. */
  onBrowseReplace: (newTarget: string) => void;
}

const ToolRow = memo(function ToolRow({
  tool,
  index,
  total,
  onRemove,
  onMoveUp,
  onMoveDown,
  onToggleAutoRun,
  onDelayChange,
  onBrowseReplace,
}: ToolRowProps) {
  const delayValue = tool.launchDelaySeconds ?? 0;
  const canBrowse = BROWSE_TYPES.has(tool.type);

  return (
    <div
      className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-xs"
      data-testid="tool-item"
    >
      {/* Move controls + icon */}
      <div className="flex shrink-0 items-center gap-1">
        <div className="flex shrink-0 flex-col items-center gap-px">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            className="rounded p-px text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30"
            title="上移"
          >
            <ChevronUp size={10} />
          </button>
          <span className="text-[9px] text-zinc-400 leading-none">{index + 1}</span>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === total - 1}
            className="rounded p-px text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30"
            title="下移"
          >
            <ChevronDownIcon size={10} />
          </button>
        </div>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-500">
          {getToolIcon(tool.type)}
        </span>
      </div>

      {/* LEFT AREA: Tool Name + Tool Path */}
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-zinc-800 truncate">{tool.name}</span>
          <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
            {TOOL_TYPE_LABELS[tool.type] || tool.type}
          </span>
        </div>
        <p
          className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[11px] text-zinc-400"
          title={tool.target}
        >
          {tool.target}
        </p>
      </div>

      {/* RIGHT AREA: Browse + Auto Start + Delay + Delete */}
      <div className="flex shrink-0 items-center gap-2">
        {/* Browse button (existing tool — replace target path) */}
        {canBrowse && (
          <button
            type="button"
            onClick={async () => {
              const picked = await browseTarget(tool.type);
              if (picked) onBrowseReplace(picked);
            }}
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            title={`浏览${TOOL_TYPE_LABELS[tool.type] || tool.type}…`}
          >
            <FolderOpen size={13} />
          </button>
        )}

        {/* Auto-run checkbox */}
        <label
          className="flex cursor-pointer items-center gap-1 text-[11px] text-zinc-500"
          title="打开工作空间时自动运行"
        >
          <Checkbox
            checked={!!tool.autoStart}
            onChange={onToggleAutoRun}
            className="h-3 w-3"
          />
          自动运行
        </label>

        {/* Delay input */}
        <div className="flex items-center gap-1 text-[11px] text-zinc-500">
          <span>等待</span>
          <input
            type="number"
            min={0}
            step={1}
            value={delayValue}
            disabled={!tool.autoStart}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              onDelayChange(isNaN(v) || v < 0 ? 0 : Math.floor(v));
            }}
            className={cn(
              "h-6 w-14 rounded-md border px-1 text-center text-[11px] outline-none",
              tool.autoStart
                ? "border-zinc-200 bg-white text-zinc-700 focus:border-zinc-400"
                : "border-zinc-100 bg-zinc-50 text-zinc-300"
            )}
            title="点击启动工作空间后，等待指定秒数再启动该工具。"
          />
          <span>秒</span>
        </div>

        {/* Delete */}
        <button
          type="button"
          onClick={onRemove}
          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600"
          title="删除工具"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
});

// ── Tools section (right column) ──────────────────────────────────────────────

function ToolsSection({
  tools,
  onToolsChange,
}: {
  tools: WorkspaceFormState["tools"];
  onToolsChange: (tools: WorkspaceFormState["tools"]) => void;
}) {
  const [newType, setNewType] = useState<WorkspaceToolType>("command");
  const [newName, setNewName] = useState("");
  const [newTarget, setNewTarget] = useState("");
  const [newAutoRun, setNewAutoRun] = useState(false);
  const [newDelay, setNewDelay] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);

  function addTool() {
    if (!newName.trim() || !newTarget.trim()) return;
    const tool = {
      id: `tool_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: newType,
      name: newName.trim(),
      target: newTarget.trim(),
      order: tools.length,
      autoStart: newAutoRun || undefined,
      launchDelaySeconds: newAutoRun ? newDelay : undefined,
      createdAt: new Date().toISOString(),
    };
    onToolsChange([...tools, tool]);
    setNewName("");
    setNewTarget("");
    setNewAutoRun(false);
    setNewDelay(0);
  }

  function removeTool(index: number) {
    const next = tools.filter((_, i) => i !== index);
    onToolsChange(next);
  }

  function moveTool(index: number, direction: "up" | "down") {
    const target = index + (direction === "up" ? -1 : 1);
    if (target < 0 || target >= tools.length) return;
    const copy = [...tools];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onToolsChange(copy.map((t, i) => ({ ...t, order: i })));
  }

  function updateTool(index: number, field: string, value: unknown) {
    const next = tools.map((t, i) =>
      i === index ? { ...t, [field]: value } : t
    );
    onToolsChange(next);
  }

  function replaceToolTarget(index: number, newTarget: string) {
    const next = tools.map((t, i) =>
      i === index ? { ...t, target: newTarget } : t
    );
    onToolsChange(next);
  }

  const hasTools = tools.length > 0;
  const addActions = getAddToolActions(newType);

  return (
    <div className="flex min-h-0 flex-1 flex-col p-4">
      {/* ── Primary heading — tools are the main content ── */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="h-4 w-1 rounded-full bg-zinc-800" />
        <h2 className="text-sm font-bold text-zinc-800">工具</h2>
        <span className="text-xs text-zinc-400">
          {hasTools ? `共 ${tools.length} 个` : ""}
        </span>
      </div>
      <p className="text-xs text-zinc-500 mt-1 shrink-0">
        启动工作空间时，勾选自动运行的工具会按顺序和等待秒数启动。
      </p>

      {/* ── Scrollable tool list area ── */}
      {hasTools ? (
        <div className="min-h-0 flex-1 overflow-y-auto mt-2 space-y-1.5 scrollable-tools">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5 sticky top-0 bg-white z-10 pb-1">
            现有工具
          </h3>
          {tools.map((tool, index) => (
            <ToolRow
              key={tool.id}
              tool={tool}
              index={index}
              total={tools.length}
              onRemove={() => removeTool(index)}
              onMoveUp={() => moveTool(index, "up")}
              onMoveDown={() => moveTool(index, "down")}
              onToggleAutoRun={() =>
                updateTool(index, "autoStart", !tool.autoStart)
              }
              onDelayChange={(seconds) =>
                updateTool(index, "launchDelaySeconds", seconds)
              }
              onBrowseReplace={(newTarget) => replaceToolTarget(index, newTarget)}
            />
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-zinc-50 mt-2 mb-3">
          <Terminal size={20} className="text-zinc-300" />
          <p className="mt-2 text-xs text-zinc-400">
            暂无工具 — 在下方面填写并点击「添加」
          </p>
        </div>
      )}

      {/* ── 添加新工具 (always visible at bottom) ── */}
      <div className="shrink-0 pt-2 border-t border-zinc-100">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
          添加新工具
        </h3>
        <div className="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-200 bg-zinc-50 p-3">
          {/* Row 1: Type | Tool Name | Auto Start | Add */}
          <div className="flex items-center gap-2">
            <select
              value={newType}
              onChange={(e) => {
                setNewType(e.target.value);
                if (!BROWSE_TYPES.has(e.target.value)) {
                  // Clear target when switching to a non-browsable type
                  setNewTarget("");
                }
              }}
              className="h-8 rounded-md border border-zinc-200 bg-white px-2 text-xs text-zinc-700 outline-none focus:border-zinc-400"
            >
              <option value="command">命令</option>
              <option value="script">脚本</option>
              <option value="url">网址</option>
              <option value="app">应用</option>
              <option value="file">文件</option>
              <option value="folder">文件夹</option>
            </select>
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="工具名称"
              className="h-8 flex-1 min-w-0 text-xs"
            />
            <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[11px] text-zinc-500">
              <Checkbox
                checked={newAutoRun}
                onChange={(e) => setNewAutoRun(e.target.checked)}
                className="h-3.5 w-3.5"
              />
              自动运行
            </label>
            {newAutoRun && (
              <div className="flex shrink-0 items-center gap-1 text-[11px] text-zinc-500">
                <span>等待</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={newDelay}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    setNewDelay(isNaN(v) || v < 0 ? 0 : Math.floor(v));
                  }}
                  className="h-7 w-14 rounded-md border border-zinc-200 bg-white px-1 text-center text-xs outline-none focus:border-zinc-400"
                />
                <span>秒</span>
              </div>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={addTool}
              disabled={!newName.trim() || !newTarget.trim()}
              className="shrink-0 h-8"
            >
              <Plus size={13} />
              添加
            </Button>
          </div>

          {/* Row 2: Path/URL/Command input + contextual actions */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Input
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                placeholder={
                  newType === "command" ? "shell 命令" :
                  newType === "url" ? "https://…" :
                  newType === "app" ? "可执行文件路径 (.exe)" :
                  newType === "script" ? "脚本文件路径 (.bat/.ps1/.py)" :
                  newType === "folder" ? "文件夹路径" :
                  "文件路径"
                }
                className="h-8 w-full text-xs"
              />
            </div>

            {/* Browse button — shown for file/folder/app/script types */}
            {addActions.browse && (
              <button
                type="button"
                onClick={async () => {
                  const picked = await browseTarget(newType);
                  if (picked) setNewTarget(picked);
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
                title={`浏览${TOOL_TYPE_LABELS[newType] || newType}…`}
              >
                <FolderOpen size={14} />
              </button>
            )}

            {/* Search Installed Apps — only for 'app' type */}
            {addActions.searchApps && (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex h-8 shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
                title="搜索已安装程序"
              >
                <Search size={13} />
                搜索已安装程序
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Installed Apps Search Dialog ── */}
      <InstalledAppsDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={(name, path) => {
          setNewName(name);
          setNewTarget(path);
        }}
      />
    </div>
  );
}

// ── Left column: workspace settings ──────────────────────────────────────────

const LeftColumn = memo(function LeftColumn({
  value,
  onChange,
  nameError,
  setNameError,
}: {
  value: WorkspaceFormState;
  onChange: (next: WorkspaceFormState) => void;
  nameError: boolean;
  setNameError: (v: boolean) => void;
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  function set<K extends keyof WorkspaceFormState>(field: K, val: WorkspaceFormState[K]) {
    onChange({ ...value, [field]: val });
  }

  async function pickFolder() {
    const picked = await window.workspace.pickFolder();
    if (picked) set("projectFolder", picked);
  }

  const hasProjectFolder = value.projectFolder.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* ── Section label — subtle hint that these are secondary settings ── */}
      <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-300">
        工作空间设置
      </div>

      {/* ── Workspace Name ── */}
      <div>
        <Field
          label={
            <>
              工作空间名称{" "}
              <span className="font-normal text-red-500">*</span>
            </>
          }
        >
          <Input
            value={value.name}
            onChange={(e) => {
              set("name", e.target.value);
              if (nameError && e.target.value.trim()) setNameError(false);
            }}
            placeholder="例如：客户门户、后台管理、API 服务…"
            autoFocus
            className={cn("h-9", nameError ? "border-red-400 ring-1 ring-red-400" : "")}
          />
        </Field>
        {nameError && (
          <p className="mt-1 text-xs text-red-600">名称不能为空，请填写后继续</p>
        )}
      </div>

      {/* ── Project Root ── */}
      <Field
        label="项目根目录（可选）"
        hint="作为命令和脚本的默认运行目录，也可用于一键打开项目文件夹。"
      >
        <div className="flex gap-2">
          <Input
            value={value.projectFolder}
            onChange={(e) => set("projectFolder", e.target.value)}
            placeholder="C:\Projects\MyApp"
            className="flex-1 h-9 font-mono text-xs"
          />
          <Button className="h-9 shrink-0" onClick={() => void pickFolder()}>
            <FolderOpen size={14} />
            浏览
          </Button>
        </div>
      </Field>

      {/* ── Open folder on launch checkbox ── */}
      {hasProjectFolder && (
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 transition hover:bg-zinc-50">
          <Checkbox
            checked={value.openProjectFolderOnLaunch}
            onChange={(e) => set("openProjectFolderOnLaunch", e.target.checked)}
            className="h-3.5 w-3.5 shrink-0"
          />
          <div>
            <p className="text-xs font-medium text-zinc-700">启动时自动打开项目文件夹</p>
            <p className="mt-px text-[11px] text-zinc-400">
              点击「启动」时在文件资源管理器中打开此路径
            </p>
          </div>
        </label>
      )}

      {/* ── Advanced Settings (collapsed by default) ── */}
      <div className="border-t border-zinc-100 pt-3 mt-1">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex w-full items-center gap-2 py-1.5 text-left group"
        >
          <h3 className="text-xs font-semibold text-zinc-500 group-hover:text-zinc-700 transition-colors">
            高级设置
          </h3>
          <ChevronDown
            size={12}
            className={cn(
              "ml-auto text-zinc-400 transition-transform",
              showAdvanced && "rotate-180"
            )}
          />
        </button>
        {showAdvanced && (
          <div className="mt-3 flex flex-col gap-4">
            {/* ── AI Context ── */}
            <div>
              <button
                type="button"
                onClick={() => {}}
                className="flex w-full items-center gap-2 py-1 text-left"
              >
                <h4 className="text-xs font-semibold text-zinc-600">
                  AI 上下文
                  <span className="ml-1 font-normal text-zinc-400">（可选）</span>
                </h4>
              </button>
              <div className="mt-1">
                <Step4 value={value} onChange={onChange} />
              </div>
            </div>

            {/* ── Description ── */}
            <Field label="描述" hint="简短说明此工作空间的用途">
              <textarea
                value={value.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="关于此工作空间的简短说明…"
                rows={2}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-700 placeholder-zinc-400 outline-none focus:border-zinc-400 resize-none"
              />
            </Field>
          </div>
        )}
      </div>
    </div>
  );
});

// ── Dialog content ────────────────────────────────────────────────────────────

export function WorkspaceFormDialog({
  open,
  mode,
  initialValue,
  saving,
  onOpenChange,
  onSubmit,
}: WorkspaceFormDialogProps) {
  // ── LOCAL form state — does NOT propagate to parent on each keystroke ──
  // Key fix for input lag: form state lives here, not in App.
  const [localState, setLocalState] = useState<WorkspaceFormState>(() =>
    initialValue
      ? JSON.parse(JSON.stringify(initialValue))
      : emptyFormState()
  );
  const [nameError, setNameError] = useState(false);

  const initialRef = useRef<WorkspaceFormState | null>(null);

  // Snapshot initial form state when dialog opens — resync local state
  useEffect(() => {
    if (open) {
      const base = initialValue || emptyFormState();
      const cloned = JSON.parse(JSON.stringify(base));
      setLocalState(cloned);
      initialRef.current = cloned;
      setNameError(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clear name error as user types (local state only)
  useEffect(() => {
    if (nameError && localState.name.trim()) setNameError(false);
  }, [localState.name, nameError]);

  const isDirty = useCallback(() => {
    if (!initialRef.current) return false;
    return !deepEqual(initialRef.current, localState);
  }, [localState]);

  function requestClose() {
    if (isDirty()) {
      const confirmed = window.confirm("当前修改尚未保存，确定关闭吗？");
      if (!confirmed) return;
    }
    onOpenChange(false);
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      if (isDirty()) {
        const confirmed = window.confirm("当前修改尚未保存，确定关闭吗？");
        if (!confirmed) return;
      }
    }
    onOpenChange(open);
  }

  function handleSubmit() {
    if (!localState.name.trim()) {
      setNameError(true);
      return;
    }
    // Pass local state to parent's save handler
    onSubmit(localState);
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange} modal>
      <Dialog.Portal>
        {/* Backdrop */}
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-zinc-950/30" />

        {/* Dialog content - two column layout */}
        <Dialog.Content
          onEscapeKeyDown={(e) => {
            if (isDirty()) {
              e.preventDefault();
              const confirmed = window.confirm("当前修改尚未保存，确定关闭吗？");
              if (confirmed) onOpenChange(false);
            }
          }}
          onInteractOutside={(e) => {
            e.preventDefault();
          }}
          className={cn(
            "fixed left-1/2 top-1/2 z-[10001] -translate-x-1/2 -translate-y-1/2",
            "flex flex-col overflow-hidden",
            "w-[min(1800px,calc(100vw-24px))]",
            "rounded-2xl border border-zinc-200 bg-white shadow-lg",
            "outline-none"
          )}
          style={{ maxHeight: "95vh", height: "95vh" }}
          aria-describedby={undefined}
        >
          {/* ── Header ── */}
          <div className="shrink-0 border-b border-zinc-200 px-5 py-3">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-base font-semibold text-zinc-950">
                {mode === "create"
                  ? "新建工作空间"
                  : `编辑工作空间 · ${localState.name || "—"}`}
              </Dialog.Title>
              <Button
                variant="ghost"
                size="sm"
                onClick={requestClose}
                className="shrink-0"
                aria-label="关闭"
              >
                <X size={14} />
              </Button>
            </div>
          </div>

          {/* ── Two-column body ── */}
          <div className="min-h-0 flex-1 grid grid-cols-[280px_1fr] overflow-hidden">
            {/* Left column: workspace settings — scrolls independently */}
            <div className="border-r border-zinc-100 p-4 overflow-y-auto">
              <LeftColumn
                value={localState}
                onChange={setLocalState}
                nameError={nameError}
                setNameError={setNameError}
              />
            </div>

            {/* Right column: tools (primary) */}
            <div className="flex flex-col overflow-hidden">
              <ToolsSection
                tools={localState.tools}
                onToolsChange={(tools) => setLocalState((prev) => ({ ...prev, tools }))}
              />
            </div>
          </div>

          {/* ── Sticky Footer ── */}
          <div className="shrink-0 border-t border-zinc-200 bg-white px-5 py-3">
            <div className="flex items-center justify-end gap-3">
              <Button variant="ghost" onClick={requestClose}>
                取消
              </Button>
              <Button variant="primary" onClick={handleSubmit} disabled={saving}>
                {saving && <RefreshCw size={14} className="animate-spin" />}
                {mode === "create" ? "创建工作空间" : "保存工作空间"}
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}