import type { ReactNode } from "react";
import { FileText, Globe, StickyNote } from "lucide-react";

export function typeIcon(type: string, size: number = 14): ReactNode {
  switch (type) {
    case "file":
      return <FileText size={size} />;
    case "url":
      return <Globe size={size} />;
    case "note":
      return <StickyNote size={size} />;
    default:
      return <FileText size={size} />;
  }
}

export function typeLabel(type: string): string {
  switch (type) {
    case "file":
      return "文件";
    case "url":
      return "链接";
    case "note":
      return "笔记";
    default:
      return type;
  }
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  return `${month}/${day}`;
}

export function truncate(text: string, max: number): string {
  if (!text || text.length <= max) return text;
  return text.slice(0, max) + "…";
}