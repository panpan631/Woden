import { FileText, Globe, StickyNote } from "lucide-react";
import type { VaultItem } from "../../../shared/types";

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diffDay = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (diffDay < 1) return "今天";
  if (diffDay < 2) return "昨天";
  if (diffDay < 7) return `${diffDay} 天前`;
  return d.toLocaleDateString("zh-CN");
}

export function typeIcon(type: VaultItem["type"], size = 14) {
  switch (type) {
    case "file": return <FileText size={size} />;
    case "url": return <Globe size={size} />;
    case "note": return <StickyNote size={size} />;
    default: return undefined;
  }
}

export function typeLabel(type: VaultItem["type"]): string {
  switch (type) {
    case "file": return "文件";
    case "url": return "链接";
    case "note": return "笔记";
    default: return "";
  }
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "…";
}
