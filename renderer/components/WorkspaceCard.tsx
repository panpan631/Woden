/**
 * WorkspaceCard — compact high-density layout using shallow-light design tokens.
 */

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Bot,
  Copy,
  Edit3,
  FileDown,
  MoreHorizontal,
  Play,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { ToolIcon } from "./ToolBuilder";
import type { Workspace } from "../../shared/types";
import { Card } from "./ui/card";
import { cn } from "../lib/utils";
import { useEffect, useMemo } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface WorkspaceCardProps {
  workspace: Workspace;
  launching: boolean;
  runningTool: string | null;
  onLaunch: () => void;
  onEdit: () => void;
  onAiChat?: () => void;
  onExport: () => void;
  onDuplicate: () => void;
  onRunTool: (id: string) => void;
}

// ── Three-dot dropdown ────────────────────────────────────────────────────────

function DropdownMenu({
  onExport,
  onDuplicate,
}: {
  onExport: () => void;
  onDuplicate: () => void;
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
    <div ref={ref} className="relative z-[9999]">
      <button
        type="button"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)] transition-colors"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        aria-label="更多操作"
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-36 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] shadow-lg"
          style={{ zIndex: 9999 }}
        >
          <DropdownItem icon={FileDown} label="导出 JSON" onClick={(e) => { e.stopPropagation(); setOpen(false); onExport(); }} />
          <DropdownItem icon={Copy} label="复制" onClick={(e) => { e.stopPropagation(); setOpen(false); onDuplicate(); }} />
        </div>
      )}
    </div>
  );
}

function DropdownItem({
  icon: Icon,
  label,
  danger,
  onClick,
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
          ? "text-red-600 hover:bg-red-50"
          : "text-[var(--color-text-primary)] hover:bg-[var(--color-hover)]"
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
  onEdit,
  onAiChat,
  onExport,
  onDuplicate,
  onRunTool,
}: WorkspaceCardProps) {
  const sortedTools = useMemo(
    () => [...ws.tools].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [ws.tools]
  );
  const hasTools = sortedTools.length > 0;
  const toolOverflow = hasTools ? Math.max(0, sortedTools.length - 3) : 0;
  const [isExpanded, setIsExpanded] = useState(false);
  const visibleTools = hasTools
    ? isExpanded
      ? sortedTools
      : sortedTools.slice(0, toolOverflow > 0 ? 3 : sortedTools.length)
    : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="h-full"
    >
      <Card
        role="article"
        aria-label={`工作空间：${ws.name}`}
        className={cn(
          "flex flex-col h-full transition-all duration-200 p-4",
          "hover:shadow-md",
          "focus-within:ring-2 focus-within:ring-[var(--color-accent)]/30 focus-within:ring-offset-1",
          "border border-[var(--color-border)]"
        )}
        style={{ borderRadius: 16, backgroundColor: "var(--color-card)" }}
      >
        {/* ══ Header Row: Name | actions ══ */}
        <div className="flex items-center gap-3">
          {/* Name */}
          <div className="min-w-0 flex-1 flex items-center gap-2">
            <h3 className="truncate text-base font-medium text-[var(--color-text-primary)] leading-tight">
              {ws.name}
            </h3>
          </div>

          {/* Action buttons */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onLaunch}
              disabled={launching}
              className={cn(
                "inline-flex shrink-0 items-center gap-1 h-7 rounded-lg px-2 text-xs font-medium transition-colors border",
                "border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-primary)]",
                "hover:bg-[var(--btn-primary-bg)] hover:text-[var(--btn-primary-text)] hover:border-[var(--btn-primary-bg)]",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
              aria-label="启动"
            >
              {launching ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Play size={13} />
              )}
              启动
            </button>
            <button
              type="button"
              onClick={onEdit}
              className={cn(
                "inline-flex shrink-0 items-center gap-1 h-7 rounded-lg px-2 text-xs font-medium transition-colors",
                "text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]"
              )}
              aria-label="编辑"
            >
              <Edit3 size={13} />
              编辑
            </button>
            {onAiChat && (
              <button
                type="button"
                onClick={onAiChat}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 h-7 rounded-lg px-2 text-xs font-medium transition-colors",
                  "text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]"
                )}
                aria-label="AI"
              >
                <Bot size={13} />
                AI
              </button>
            )}
            <DropdownMenu
              onExport={onExport}
              onDuplicate={onDuplicate}
            />
          </div>
        </div>

        {/* ══ Second Row: Description (line‑clamped) ══ */}
        {ws.description && (
          <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed line-clamp-2">
            {ws.description}
          </p>
        )}

        {/* ══ Third Row: Metadata badges — AI, tools, links only ══ */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {sortedTools.length > 0 && (
            <MetaBadge>
              <Wrench size={10} />
              {sortedTools.length} 工具
            </MetaBadge>
          )}
          {ws.urls.length > 0 && (
            <MetaBadge>{ws.urls.length} 链接</MetaBadge>
          )}
        </div>

        {/* ══ Fourth Row: Tool chips ══ */}
        {hasTools && (
          <div className="mt-2 flex flex-wrap items-center gap-1 max-h-[4.5rem] overflow-hidden">
            {launching && (
              <span
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)] animate-pulse"
                style={{ backgroundColor: "var(--color-card)" }}
              >
                <RefreshCw size={10} className="animate-spin shrink-0" />
                正在启动工具…
              </span>
            )}
            {visibleTools.map((tool) => {
              const key = `${ws.id}:${tool.id}`;
              const busy = runningTool === key;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRunTool(tool.id);
                  }}
                  disabled={runningTool !== null}
                  title={`${tool.type}：${tool.target}`}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-0.5",
                    "text-[11px] text-[var(--color-text-primary)] transition-all",
                    "hover:bg-[var(--color-hover)]",
                    "disabled:opacity-50 disabled:cursor-not-allowed",
                    "max-w-[120px]"
                  )}
                >
                  {busy ? (
                    <RefreshCw size={10} className="animate-spin shrink-0" />
                  ) : (
                    <ToolIcon type={tool.type} size={10} />
                  )}
                  <span className="truncate">{tool.name}</span>
                </button>
              );
            })}
            {toolOverflow > 0 && !isExpanded && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsExpanded(true);
                }}
                aria-expanded={false}
                className="inline-flex items-center rounded-lg border border-dashed border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-hover)] cursor-pointer"
                style={{ backgroundColor: "var(--color-card)" }}
              >
                +{toolOverflow} 更多
              </button>
            )}
            {isExpanded && toolOverflow > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsExpanded(false);
                }}
                aria-expanded={true}
                className="inline-flex items-center rounded-lg border border-dashed border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-hover)] cursor-pointer"
                style={{ backgroundColor: "var(--color-card)" }}
              >
                收起
              </button>
            )}
          </div>
        )}

        {/* Spacer to push content to top when card is taller */}
        <div className="flex-1 min-h-0" />
      </Card>
    </motion.div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function MetaBadge({
  children,
  className,
  title,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5",
        "text-[11px] font-medium leading-none",
        className
      )}
      style={{ backgroundColor: "var(--color-card)", color: "var(--color-text-muted)" }}
    >
      {children}
    </span>
  );
}