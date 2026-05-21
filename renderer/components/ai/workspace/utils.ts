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