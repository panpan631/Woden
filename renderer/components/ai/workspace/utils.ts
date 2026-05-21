/**
 * generateAutoTitle — create a short title from the first user message content.
 * Pure function; no IPC, no React.
 */
export function generateAutoTitle(content: string): string {
  const cleaned = content.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 40) return cleaned;
  return cleaned.slice(0, 40) + "…";
}

/**
 * getUrlParams — parse workspaceId and label from the URL hash.
 * Pure function; no IPC, no React.
 */
export function getUrlParams(): { workspaceId: number; label: string } {
  const hash = window.location.hash;
  const searchParams = new URLSearchParams(hash.split("?")[1] ?? "");
  return {
    workspaceId: parseInt(searchParams.get("workspaceId") ?? "0", 10),
    label: searchParams.get("label") ?? "AI 助手",
  };
}

/**
 * formatTime — render a relative time string from an ISO date.
 * Pure function; no IPC, no React.
 */
export function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "刚刚";
  if (diffMin < 60) return `${diffMin} 分钟前`;
  if (diffHour < 24) return `${diffHour} 小时前`;
  if (diffDay < 7) return `${diffDay} 天前`;

  return d.toLocaleDateString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}