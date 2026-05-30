/**
 * Visual tool builder — lets users configure workspace tools without typing
 * raw commands. Supports all WorkspaceToolType values with type-specific
 * pickers, real-time target validation, and a "Test Open" button.
 */

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  AppWindow,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  FileText,
  Folder,
  Globe,
  Loader2,
  PlayCircle,
  Plus,
  Search,
  Terminal,
  X
} from "lucide-react";
import { Checkbox } from "./ui/checkbox";
import type {
  ToolTargetValidationResult,
  WorkspaceTool,
  WorkspaceToolType
} from "../../shared/types";
import { Button } from "./ui/button";
import { Field } from "./ui/field";
import { Input } from "./ui/input";
import { cn } from "../lib/utils";
import { InstalledAppsDialog } from "./InstalledAppsDialog";
import { moveTool } from "../workspaceForm";

// ── Type configuration ────────────────────────────────────────────────────────

type BrowseMode = "program" | "script" | "file" | "folder";

interface TypeConfig {
  label: string;
  desc: string;
  icon: React.ElementType;
  placeholder: string;
  targetLabel: string;
  helperText?: string;
  browseMode?: BrowseMode;
  supportsTest: boolean;
}

const TYPE_CONFIG: Record<WorkspaceToolType, TypeConfig> = {
  command: {
    label: "命令",
    desc: "执行 Shell 命令（高级）",
    icon: Code2,
    placeholder: "npm run dev",
    targetLabel: "命令",
    supportsTest: false
  },
  script: {
    label: "脚本",
    desc: "运行脚本文件",
    icon: Terminal,
    placeholder: "C:\\scripts\\build.bat",
    targetLabel: "脚本路径",
    helperText: "选择脚本文件，例如 .bat、.cmd、.ps1、.py、.js。",
    browseMode: "script",
    supportsTest: true
  },
  url: {
    label: "网址",
    desc: "在浏览器中打开",
    icon: Globe,
    placeholder: "https://github.com/...",
    targetLabel: "URL",
    supportsTest: true
  },
  app: {
    label: "程序",
    desc: "打开应用程序",
    icon: AppWindow,
    placeholder: "应用路径或快捷方式",
    targetLabel: "程序路径",
    helperText: "可以选择 .exe 程序，也可以选择桌面快捷方式 .lnk。",
    browseMode: "program",
    supportsTest: true
  },
  file: {
    label: "文件",
    desc: "用默认程序打开",
    icon: FileText,
    placeholder: "C:\\Notes.md 或项目文件",
    targetLabel: "文件路径",
    browseMode: "file",
    supportsTest: true
  },
  folder: {
    label: "文件夹",
    desc: "在资源管理器打开",
    icon: Folder,
    placeholder: "C:\\Projects\\MyApp",
    targetLabel: "文件夹路径",
    browseMode: "folder",
    supportsTest: true
  }
};

const ORDERED_TYPES: WorkspaceToolType[] = [
  "command", "script", "url", "app", "file", "folder"
];

// ── ToolTypeButton ────────────────────────────────────────────────────────────

function ToolTypeButton({
  type,
  selected,
  onClick
}: {
  type: WorkspaceToolType;
  selected: boolean;
  onClick: () => void;
}) {
  const cfg  = TYPE_CONFIG[type];
  const Icon = cfg.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1.5 rounded-xl border px-3 py-2.5 text-center transition-all",
        selected
          ? "border-[#111827] bg-[#f3f4f6] text-[#111827] shadow-sm"
          : "border-[#e5e7eb] bg-white text-[#374151] hover:border-[#d1d5db] hover:bg-[#f9fafb]"
      )}
    >
      <Icon size={16} />
      <span className="text-[11px] font-semibold leading-tight">{cfg.label}</span>
    </button>
  );
}

// ── ToolIcon (used in tool list and card pills) ───────────────────────────────

export function ToolIcon({
  type,
  size = 13,
  className
}: {
  type: WorkspaceToolType;
  size?: number;
  className?: string;
}) {
  const Icon = TYPE_CONFIG[type]?.icon ?? Code2;
  return <Icon size={size} className={className} />;
}

// ── ValidationStatus ──────────────────────────────────────────────────────────

function ValidationStatus({
  validating,
  result,
  testResult,
  isCommand
}: {
  validating: boolean;
  result: ToolTargetValidationResult | null;
  testResult: { success: boolean; message: string } | null;
  isCommand: boolean;
}) {
  if (validating) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
        <Loader2 size={12} className="animate-spin" />
        验证中…
      </div>
    );
  }

  return (
    <div className="grid gap-1">
      {isCommand && (
        <div className="flex items-center gap-1.5 text-xs text-zinc-400">
          <AlertCircle size={12} />
          高级命令，无法完全预检查，添加后可在卡片中运行。
        </div>
      )}

      {result && (
        <>
          {result.detectionInfo && !result.errorMessage && !result.warningMessage && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-700">
              <CheckCircle2 size={12} className="shrink-0" />
              {result.detectionInfo}
              {result.resolvedPath && (
                <span className="ml-1 font-mono text-emerald-600 truncate max-w-[240px]"
                  title={result.resolvedPath}>
                  → {result.resolvedPath.split(/[/\\]/).pop()}
                </span>
              )}
            </div>
          )}
          {result.detectionInfo && result.warningMessage && (
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <CheckCircle2 size={12} className="shrink-0 text-zinc-400" />
              {result.detectionInfo}
            </div>
          )}
          {result.warningMessage && (
            <div className="flex items-center gap-1.5 text-xs text-amber-700">
              <AlertTriangle size={12} className="shrink-0" />
              {result.warningMessage}
            </div>
          )}
          {result.errorMessage && (
            <div className="flex items-center gap-1.5 text-xs text-red-700">
              <AlertCircle size={12} className="shrink-0" />
              {result.errorMessage}
            </div>
          )}
        </>
      )}

      {testResult && (
        <div
          className={cn(
            "flex items-center gap-1.5 text-xs",
            testResult.success ? "text-emerald-700" : "text-red-700"
          )}
        >
          {testResult.success
            ? <CheckCircle2 size={12} className="shrink-0" />
            : <AlertCircle size={12} className="shrink-0" />}
          {testResult.message}
        </div>
      )}
    </div>
  );
}

// ── ToolBuilder ───────────────────────────────────────────────────────────────

interface Props {
  tools: WorkspaceTool[];
  onToolsChange: (next: WorkspaceTool[]) => void;
}

export function ToolBuilder({ tools, onToolsChange }: Props) {
  const [draftType,    setDraftType]    = useState<WorkspaceToolType>("command");
  const [draftName,    setDraftName]    = useState("");
  const [draftTarget,  setDraftTarget]  = useState("");
  const [validating,   setValidating]   = useState(false);
  const [validResult,  setValidResult]  = useState<ToolTargetValidationResult | null>(null);
  const [browsing,     setBrowsing]     = useState(false);
  const [testingOpen,  setTestingOpen]  = useState(false);
  const [testResult,   setTestResult]   = useState<{ success: boolean; message: string } | null>(null);
  const [searchOpen,   setSearchOpen]   = useState(false);

  const cfg = TYPE_CONFIG[draftType];

  const draftNameRef = useRef(draftName);
  useEffect(() => { draftNameRef.current = draftName; }, [draftName]);

  useEffect(() => {
    setTestResult(null);
    const target = draftTarget.trim();
    if (!target) {
      setValidResult(null);
      setValidating(false);
      return;
    }
    if (draftType === "command") {
      setValidating(false);
      setValidResult(null);
      return;
    }
    setValidating(true);
    let cancelled = false;
    const timer = setTimeout(() => {
      window.workspace
        .validateToolTarget(draftType, target)
        .then((result) => {
          if (cancelled) return;
          setValidResult(result);
          if (result.suggestedName && !draftNameRef.current.trim()) {
            setDraftName(result.suggestedName);
          }
        })
        .catch(() => {
          if (cancelled) return;
          setValidResult({
            canAdd: true,
            warningMessage: "无法验证目标，请手动确认路径正确。"
          });
        })
        .finally(() => {
          if (!cancelled) setValidating(false);
        });
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setValidating(false);
    };
  }, [draftTarget, draftType]);

  function handleTypeChange(type: WorkspaceToolType) {
    setDraftType(type);
    setDraftTarget("");
    setValidResult(null);
    setTestResult(null);
  }

  async function browse() {
    setBrowsing(true);
    try {
      let picked: string | null = null;
      switch (cfg.browseMode) {
        case "program":
          picked = await window.workspace.pickProgram();
          break;
        case "script":
          picked = await window.workspace.pickScript();
          break;
        case "file":
          picked = await window.workspace.pickFile();
          break;
        case "folder":
          picked = await window.workspace.pickFolder();
          break;
        default:
          break;
      }
      if (picked) setDraftTarget(picked);
    } finally {
      setBrowsing(false);
    }
  }

  async function handleTestOpen() {
    const target = draftTarget.trim();
    if (!target) return;
    if (draftType === "script") {
      if (!window.confirm("测试脚本会实际执行该脚本，是否继续？")) return;
    }
    setTestingOpen(true);
    setTestResult(null);
    try {
      const result = await window.workspace.testToolOpen(draftType, target);
      setTestResult(result);
    } catch (err) {
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : "测试失败，请检查目标路径。"
      });
    } finally {
      setTestingOpen(false);
    }
  }

  function addTool() {
    const name   = draftName.trim();
    let   target = draftTarget.trim();
    if (!name || !target) return;
    if (draftType === "url" && !/^https?:\/\//i.test(target)) {
      target = `https://${target}`;
    }
    const order = tools.length;
    const tool: WorkspaceTool = {
      id:        `tool_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      type:      draftType,
      target,
      order,
      autoStart: draftAutoRun || undefined,
      launchDelaySeconds: draftAutoRun ? draftDelay : undefined,
      createdAt: new Date().toISOString()
    };
    onToolsChange([...tools, tool]);
    setDraftName("");
    setDraftTarget("");
    setValidResult(null);
    setTestResult(null);
    setDraftAutoRun(false);
    setDraftDelay(0);
  }

  const [draftAutoRun, setDraftAutoRun] = useState(false);
  const [draftDelay, setDraftDelay] = useState(0);

  function removeTool(id: string) {
    onToolsChange(tools.filter((t) => t.id !== id));
  }

  function toggleAutoStart(id: string) {
    onToolsChange(
      tools.map((t) => (t.id === id ? { ...t, autoStart: !t.autoStart } : t))
    );
  }

  function moveToolUp(index: number) {
    onToolsChange(moveTool(tools, index, "up"));
  }

  function moveToolDown(index: number) {
    onToolsChange(moveTool(tools, index, "down"));
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); addTool(); }
  }

  const canAdd =
    draftName.trim().length > 0 &&
    draftTarget.trim().length > 0 &&
    !validating &&
    (validResult === null || validResult.canAdd);

  const showStatusArea =
    draftTarget.trim().length > 0 || draftType === "command";

  const showTestButton =
    cfg.supportsTest &&
    draftTarget.trim().length > 0;

  return (
    <div className="grid gap-5">

      {/* ── Type selector ── */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-400">
          工具类型
        </p>
        <div className="grid grid-cols-6 gap-2">
          {ORDERED_TYPES.map((type) => (
            <ToolTypeButton
              key={type}
              type={type}
              selected={draftType === type}
              onClick={() => handleTypeChange(type)}
            />
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-400">{cfg.desc}</p>
      </div>

      {/* ── Form inputs ── */}
      <div className="grid gap-2">
        <div className="grid grid-cols-[1fr_2fr] gap-2 items-end">
          <Field label="工具名称">
            <Input
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="如：启动服务"
            />
          </Field>

          <Field label={cfg.targetLabel} hint={cfg.helperText}>
            <div className="flex gap-2">
              <Input
                value={draftTarget}
                onChange={(e) => setDraftTarget(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={cfg.placeholder}
                className={cn(
                  "flex-1",
                  (draftType === "command" || draftType === "script") && "font-mono text-xs"
                )}
              />
              {cfg.browseMode && (
                <Button
                  onClick={() => void browse()}
                  disabled={browsing}
                  className="shrink-0"
                >
                  {browsing
                    ? <Loader2 size={13} className="animate-spin" />
                    : <Folder size={13} />}
                  浏览
                </Button>
              )}
              {draftType === "app" && (
                <Button
                  onClick={() => setSearchOpen(true)}
                  className="shrink-0"
                >
                  <Search size={13} />
                  搜索已安装程序
                </Button>
              )}
              <Button
                variant="primary"
                onClick={addTool}
                disabled={!canAdd}
                className="shrink-0"
                title={!canAdd && validResult?.errorMessage ? validResult.errorMessage : undefined}
              >
                <Plus size={13} />
                添加
              </Button>
            </div>
          </Field>
        </div>

        {/* ── Validation status + test button ── */}
        {showStatusArea && (
          <div className="flex items-start justify-between gap-3 min-h-[20px]">
            <div className="flex-1">
              <ValidationStatus
                validating={validating}
                result={validResult}
                testResult={testResult}
                isCommand={draftType === "command"}
              />
            </div>
            {showTestButton && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleTestOpen()}
                disabled={testingOpen || validating}
                className="h-6 shrink-0 gap-1 text-[11px]"
              >
                {testingOpen
                  ? <Loader2 size={10} className="animate-spin" />
                  : <PlayCircle size={10} />}
                测试打开
              </Button>
            )}
          </div>
        )}
      </div>

      {/* ── Tool list ── */}
      {tools.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-200 bg-zinc-50 py-10">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100">
            <Code2 size={18} className="text-zinc-400" />
          </div>
          <p className="text-xs text-zinc-400">
            暂无工具 — 选择类型并填写名称和目标，点击「添加」
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
          {tools.map((tool, i) => {
            const toolCfg = TYPE_CONFIG[tool.type] ?? TYPE_CONFIG.command;
            const Icon    = toolCfg.icon;
            const isFirst = i === 0;
            const isLast  = i === tools.length - 1;
            return (
              <li key={tool.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
                  <Icon size={13} className="text-zinc-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-zinc-800">{tool.name}</p>
                    <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                      {toolCfg.label}
                    </span>
                    <label
                      className="ml-auto flex cursor-pointer items-center gap-1.5 shrink-0"
                      title="打开工作空间时自动运行"
                    >
                      <Checkbox
                        checked={tool.autoStart ?? false}
                        onChange={() => toggleAutoStart(tool.id)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="text-[10px] text-zinc-400">自动运行</span>
                    </label>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-zinc-500" title={tool.target}>
                    {tool.target}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {/* Edit button — populates the input form with this tool's values */}
                  <Button
                    variant="icon"
                    size="icon"
                    onClick={() => {
                      setDraftType(tool.type);
                      setDraftName(tool.name);
                      setDraftTarget(tool.target);
                      setDraftAutoRun(tool.autoStart ?? false);
                      setDraftDelay(tool.launchDelaySeconds ?? 0);
                      setValidResult(null);
                      setTestResult(null);
                    }}
                    className="h-7 w-7 text-zinc-400 hover:text-blue-600"
                    title="编辑工具"
                  >
                    <FileText size={12} />
                  </Button>
                  <Button
                    variant="icon"
                    size="icon"
                    onClick={() => moveToolUp(i)}
                    disabled={isFirst}
                    className="h-7 w-7 text-zinc-400 hover:text-zinc-700 disabled:opacity-25 disabled:cursor-not-allowed"
                    title="上移"
                  >
                    <ArrowUp size={12} />
                  </Button>
                  <Button
                    variant="icon"
                    size="icon"
                    onClick={() => moveToolDown(i)}
                    disabled={isLast}
                    className="h-7 w-7 text-zinc-400 hover:text-zinc-700 disabled:opacity-25 disabled:cursor-not-allowed"
                    title="下移"
                  >
                    <ArrowDown size={12} />
                  </Button>
                  <Button
                    variant="icon"
                    size="icon"
                    onClick={() => removeTool(tool.id)}
                    className="h-7 w-7 text-zinc-400 hover:text-red-600"
                    title="删除工具"
                  >
                    <X size={13} />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* ── Installed Apps Search Dialog ── */}
      <InstalledAppsDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={(name, path) => {
          setDraftName(name);
          setDraftTarget(path);
        }}
      />
    </div>
  );
}