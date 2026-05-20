/**
 * WorkspaceCard — compact high-density layout (Linear / Raycast / Cursor style).
 *
 * Header row:     Icon | Name + AI badge | Action buttons (启动 / AI / 编辑 / ⋮)
 * Second row:     Description (single-line, ellipsis)
 * Third row:      Compact metadata badges (工具, 路径, 时间)
 * Fourth row:     Tool chips (first 3, then "+N 更多")
 *
 * Export / Copy / Delete moved to three-dot dropdown.
 */

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Bot,
  Clock,
  Copy,
  Edit3,
  FileDown,
  FolderKanban,
  MoreHorizontal,
  Play,
  RefreshCw,
  Trash2,
  Wrench,
  FolderOpen
} from "lucide-react";
import { ToolIcon } from "./ToolBuilder";
import type { Workspace } from "../../shared/types";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { cn } from "../lib/utils";
import { useEffect } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface WorkspaceCardProps {
  workspace: Workspace;
  launching: boolean;
  runningTool: string | null;
  onLaunch: () => void;
  onAiChat: () => void;
  onEdit: () => void;
  onExport: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRunTool: (id: string) => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "刚刚";
  if (diffMin < 60) return `${diffMin} 分钟前`;
  if (diffHour < 24) return `${diffHour} 小时前`;
  if (diffDay < 7) return `${diffDay} 天前`;
  return new Date(date).toLocaleDateString("zh-CN");
}

function truncatePath(p: string): string {
  if (p.length <= 40) return p;
  const parts = p.replace(/\\/g, "/").split("/");
  if (parts.length <= 3) return p;
  return `${parts[0]}/…/${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
}

// ── Three-dot dropdown ────────────────────────────────────────────────────────

function DropdownMenu({
  onExport,
  onDuplicate,
  onDelete
}: {
  onExport: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size="sm"
        className="h-7 w-7 rounded-lg p-0 text-zinc-400 hover:text-zinc-700"
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        aria-label="更多操作"
      >
        <MoreHorizontal size={14} />
      </Button>
      {open && (
        <div
          className={cn(
            "absolute right-0 top-full z-50 mt-1 w-36 overflow-hidden rounded-xl",
            "border border-zinc-200 bg-white shadow-lg",
            "dark:border-[var(--sidebar-border)] dark:bg-[var(--sidebar-bg)] dark:shadow-2xl"
          )}
        >
          <DropdownItem icon={FileDown} label="导出 JSON" onClick={(e) => { e.stopPropagation(); setOpen(false); onExport(); }} />
          <DropdownItem icon={Copy} label="复制" onClick={(e) => { e.stopPropagation(); setOpen(false); onDuplicate(); }} />
          <div className="border-t border-zinc-100 dark:border-[var(--sidebar-border)]" />
          <DropdownItem icon={Trash2} label="删除" danger onClick={(e) => { e.stopPropagation(); setOpen(false); onDelete(); }} />
        </div>
      )}
    </div>
  );
}

function DropdownItem({
  icon: Icon,
  label,
  danger,
  onClick
}: {
  icon: React.ElementType;
  label: string;
  danger?: boolean;
  onClick: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors",
        danger
          ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
          : "text-zinc-700 hover:bg-zinc-50 dark:text-[var(--sidebar-text)] dark:hover:bg-[var(--sidebar-hover)]"
      )}
    >
      <Icon size={13} />
      {label}
    </button>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function WorkspaceCard({
  workspace: ws,
  launching,
  runningTool,
  onLaunch,
  onAiChat,
  onEdit,
  onExport,
  onDuplicate,
  onDelete,
  onRunTool
}: WorkspaceCardProps) {
  const hasTools = ws.tools.length > 0;
  const toolOverflow = hasTools ? Math.max(0, ws.tools.length - 3) : 0;
  const visibleTools = hasTools ? ws.tools.slice(0, toolOverflow > 0 ? 3 : ws.tools.length) : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      <Card
        role="article"
        aria-label={`工作空间：${ws.name}`}
        className={cn(
          "group relative overflow-hidden transition-all duration-200 p-4",
          "hover:shadow-md hover:border-zinc-300",
          "focus-within:ring-2 focus-within:ring-zinc-400 focus-within:ring-offset-1"
        )}
        style={{ borderRadius: 16 }}
      >
        {/* ── Gradient accent bar ── */}
        <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-zinc-300 via-zinc-400 to-zinc-300 opacity-0 transition-opacity group-hover:opacity-100" />

        {/* ══ Header Row: Icon | Name + AI badge | Actions ══ */}
        <div className="flex items-center gap-3">
          {/* Icon 32x32 */}
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-zinc-100 to-zinc-50 ring-1 ring-zinc-200/60">
            <FolderKanban size={16} className="text-zinc-500" />
          </div>

          {/* Name + AI badge */}
          <div className="min-w-0 flex-1 flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-zinc-900 leading-tight">
              {ws.name}
            </h3>
            {ws.aiContext && (
              <span className="shrink-0 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-600 ring-1 ring-blue-200/50">
                AI
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex shrink-0 items-center gap-1">
            <CompactBtn
              variant="primary"
              onClick={onLaunch}
              disabled={launching}
              aria-label="启动"
            >
              {launching
                ? <RefreshCw size={12} className="animate-spin" />
                : <Play size={12} />}
              启动
            </CompactBtn>
            <CompactBtn onClick={onAiChat} aria-label="AI 助手">
              <Bot size={12} />
              AI
            </CompactBtn>
            <CompactBtn variant="ghost" onClick={onEdit} aria-label="编辑">
              <Edit3 size={12} />
              编辑
            </CompactBtn>
            <DropdownMenu
              onExport={onExport}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
            />
          </div>
        </div>

        {/* ══ Second Row: Description ══ */}
        {ws.description && (
          <p className="mt-1.5 truncate text-xs text-zinc-500 leading-relaxed pl-11">
            {ws.description}
          </p>
        )}

        {/* ══ Third Row: Metadata badges ══ */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-11">
          {ws.tools.length > 0 && (
            <MetaBadge>
              <Wrench size={10} />
              {ws.tools.length} 工具
            </MetaBadge>
          )}
          {ws.commands.length > 0 && (
            <MetaBadge>
              {ws.commands.length} 命令
            </MetaBadge>
          )}
          {ws.urls.length > 0 && (
            <MetaBadge>
              {ws.urls.length} 链接
            </MetaBadge>
          )}
          {ws.files.length > 0 && (
            <MetaBadge>
              {ws.files.length} 文件
            </MetaBadge>
          )}
          {ws.projectFolder ? (
            <MetaBadge title={ws.projectFolder} className="max-w-[180px] font-mono">
              <FolderOpen size={10} />
              {truncatePath(ws.projectFolder)}
            </MetaBadge>
          ) : null}
          <MetaBadge className="text-zinc-400">
            <Clock size={10} />
            {formatRelativeTime(ws.updatedAt)}
          </MetaBadge>
        </div>

        {/* ══ Fourth Row: Tool chips ══ */}
        {hasTools && (
          <div className="mt-2 flex flex-wrap items-center gap-1 pl-11">
            {visibleTools.map((tool) => {
              const key = `${ws.id}:${tool.id}`;
              const busy = runningTool === key;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onRunTool(tool.id); }}
                  disabled={!!runningTool}
                  title={`${tool.type}：${tool.target}`}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-0.5",
                    "text-[11px] text-zinc-600 transition-all",
                    "hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700",
                    "disabled:opacity-50 disabled:cursor-not-allowed",
                    "max-w-[120px]"
                  )}
                >
                  {busy
                    ? <RefreshCw size={8} className="animate-spin shrink-0" />
                    : <ToolIcon type={tool.type} size={8} />}
                  <span className="truncate">{tool.name}</span>
                </button>
              );
            })}
            {toolOverflow > 0 && (
              <span className="inline-flex items-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-500 cursor-default">
                +{toolOverflow} 更多
              </span>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function CompactBtn({
  children,
  variant = "secondary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <Button
      variant={variant}
      size="sm"
      className={cn(
        "h-7 gap-1 rounded-lg px-2 text-[11px] font-medium",
        variant === "primary" && "bg-zinc-900 text-white hover:bg-zinc-800",
        variant === "secondary" && "border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900",
        variant === "ghost" && "text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100",
        className
      )}
      {...props}
    >
      {children}
    </Button>
  );
}

function MetaBadge({
  children,
  className,
  title
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-zinc-100 px-1.5 py-0.5",
        "text-[11px] font-medium text-zinc-500 leading-none",
        className
      )}
    >
      {children}
    </span>
  );
}
