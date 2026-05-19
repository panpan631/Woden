/**
 * Collapsible panel shown in the AI chat that surfaces exactly what context
 * the AI receives — workspace data, enriched URLs, files, and tools.
 */

import { useState } from "react";
import {
  AppWindow,
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  FileText,
  Folder,
  Globe,
  Terminal
} from "lucide-react";
import type { Workspace, WorkspaceToolType } from "../../shared/types";
import { classifyUrl } from "../../shared/ai/enrichUrls";
import { Button } from "./ui/button";

// ── Small helpers ─────────────────────────────────────────────────────────────

function basename(p: string) {
  return p.replace(/\\/g, "/").split("/").pop() ?? p;
}

const TOOL_TYPE_ICONS: Record<WorkspaceToolType, React.ElementType> = {
  app:     AppWindow,
  file:    FileText,
  folder:  Folder,
  url:     Globe,
  script:  Terminal,
  command: Code2
};

const TOOL_TYPE_LABELS: Record<WorkspaceToolType, string> = {
  app:     "程序",
  file:    "文件",
  folder:  "文件夹",
  url:     "网址",
  script:  "脚本",
  command: "命令"
};

// ── Section ───────────────────────────────────────────────────────────────────

function Section({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
        {label}
      </p>
      {children}
    </div>
  );
}

// ── WorkspaceContextPanel ─────────────────────────────────────────────────────

interface Props {
  workspace: Workspace;
}

export function WorkspaceContextPanel({ workspace }: Props) {
  const [open, setOpen] = useState(false);

  const hasUrls    = workspace.urls.length > 0;
  const hasFiles   = workspace.files.length > 0;
  const hasTools   = workspace.tools.length > 0;
  const hasContext = workspace.aiContext.trim().length > 0;
  const hasPath    = workspace.projectFolder.trim().length > 0;

  const sectionCount = [hasUrls, hasFiles, hasTools, hasContext, hasPath].filter(Boolean).length;

  return (
    <div className="border-b border-zinc-200 bg-zinc-50">
      {/* Toggle bar */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-2 text-left transition hover:bg-zinc-100"
      >
        <Eye size={13} className="shrink-0 text-zinc-400" />
        <span className="flex-1 text-xs text-zinc-500">
          AI 可见上下文
          {sectionCount > 0 && (
            <span className="ml-1.5 rounded-full bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
              {sectionCount} 项
            </span>
          )}
        </span>
        {open
          ? <ChevronUp size={13} className="shrink-0 text-zinc-400" />
          : <ChevronDown size={13} className="shrink-0 text-zinc-400" />}
      </button>

      {/* Panel content */}
      {open && (
        <div className="grid gap-4 px-4 pb-4 pt-2">

          {/* Project info */}
          <Section label="工作空间">
            <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 leading-relaxed">
              <p><span className="font-medium">名称：</span>{workspace.name}</p>
              {workspace.description && (
                <p><span className="font-medium">描述：</span>{workspace.description}</p>
              )}
              {hasPath && (
                <p className="mt-0.5">
                  <span className="font-medium">路径：</span>
                  <span className="font-mono text-zinc-500">{workspace.projectFolder}</span>
                </p>
              )}
            </div>
          </Section>

          {/* URLs */}
          {hasUrls && (
            <Section label={`链接（${workspace.urls.length}）`}>
              <ul className="grid gap-1">
                {workspace.urls.map((url) => {
                  const info = classifyUrl(url);
                  return (
                    <li
                      key={url}
                      className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs"
                    >
                      <Globe size={11} className="shrink-0 text-zinc-400" />
                      <span className="min-w-0 flex-1 truncate text-zinc-600" title={url}>
                        {url}
                      </span>
                      {info && (
                        <span className="shrink-0 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-600">
                          {info.service}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          {/* Files */}
          {hasFiles && (
            <Section label={`文件（${workspace.files.length}）`}>
              <ul className="grid gap-1">
                {workspace.files.map((f) => (
                  <li
                    key={f}
                    className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs"
                  >
                    <FileText size={11} className="shrink-0 text-zinc-400" />
                    <span className="min-w-0 flex-1 truncate font-medium text-zinc-700">
                      {basename(f)}
                    </span>
                    <span
                      className="shrink-0 max-w-[160px] truncate font-mono text-zinc-400"
                      title={f}
                    >
                      {f}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Tools */}
          {hasTools && (
            <Section label={`本地工具（${workspace.tools.length}）`}>
              <ul className="grid gap-1">
                {workspace.tools.map((tool) => {
                  const Icon  = TOOL_TYPE_ICONS[tool.type] ?? Code2;
                  const label = TOOL_TYPE_LABELS[tool.type] ?? tool.type;
                  return (
                    <li
                      key={tool.id}
                      className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs"
                    >
                      <Icon size={11} className="shrink-0 text-zinc-400" />
                      <span className="font-medium text-zinc-700">{tool.name}</span>
                      <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500">
                        {label}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-mono text-zinc-400" title={tool.target}>
                        {tool.target}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          {/* AI Context notes */}
          {hasContext && (
            <Section label="AI 上下文备注">
              <div className="max-h-32 overflow-y-auto rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600 leading-relaxed whitespace-pre-wrap">
                {workspace.aiContext.trim()}
              </div>
            </Section>
          )}

          {/* Empty state */}
          {sectionCount === 0 && (
            <p className="text-xs text-zinc-400">
              此工作空间没有配置项目路径、链接、文件、工具或 AI 备注。AI 将以通用模式回答。
            </p>
          )}
        </div>
      )}
    </div>
  );
}
