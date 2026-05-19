/**
 * Assembles the structured system prompt that is injected before every AI
 * conversation in a workspace.  Pure function — no network, no Node.js APIs.
 */

import type { Workspace, WorkspaceToolType } from "../types";
import { classifyUrl } from "./enrichUrls";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Safe basename without requiring Node's `path` module. */
function basename(filePath: string): string {
  return filePath.replace(/\\/g, "/").split("/").pop() ?? filePath;
}

const TOOL_TYPE_LABELS: Record<WorkspaceToolType, string> = {
  app:     "打开程序",
  file:    "打开文件",
  folder:  "打开文件夹",
  url:     "打开网站",
  script:  "运行脚本",
  command: "执行命令",
};

// ── Prompt sections ───────────────────────────────────────────────────────────

function projectSection(workspace: Workspace): string {
  const lines: string[] = [];

  lines.push(`**名称：** ${workspace.name}`);

  if (workspace.description) {
    lines.push(`**描述：** ${workspace.description}`);
  }

  if (workspace.projectFolder) {
    lines.push(
      `**项目路径：** ${workspace.projectFolder}` +
      `（工作区本地根目录；工具默认在此目录下执行）`
    );
  }

  return lines.join("\n");
}

function urlsSection(urls: string[]): string {
  if (urls.length === 0) return "";
  const lines = urls.map((url) => {
    const info = classifyUrl(url);
    if (info) {
      return `- ${url}\n  → ${info.service}（${info.category}）：${info.description}`;
    }
    return `- ${url}`;
  });
  return `**关联链接（${urls.length} 个）：**\n${lines.join("\n")}`;
}

function filesSection(files: string[]): string {
  if (files.length === 0) return "";
  const lines = files.map((f) => `- ${basename(f)}（${f}）`);
  return `**关联文件（${files.length} 个）：**\n${lines.join("\n")}`;
}

function toolsSection(workspace: Workspace): string {
  if (workspace.tools.length === 0) return "";
  const lines = workspace.tools.map((t) => {
    const typeLabel = TOOL_TYPE_LABELS[t.type] ?? t.type;
    const targetStr = t.target ? `目标：${t.target}` : "";
    return `- ${t.name}（${typeLabel}${targetStr ? `；${targetStr}` : ""}）`;
  });
  return `**本地工具（${workspace.tools.length} 个）：**\n${lines.join("\n")}`;
}

function aiContextSection(aiContext: string): string {
  if (!aiContext.trim()) return "";
  return `**项目背景 / AI 上下文：**\n${aiContext.trim()}`;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Build the full system prompt for an AI conversation in the given workspace.
 *
 * The prompt is structured so the model knows:
 *   - Which workspace it is assisting
 *   - Project path and its purpose
 *   - All associated links (with service classification)
 *   - All associated files
 *   - Available local tools
 *   - Any developer-written AI context notes
 */
export function buildWorkspacePrompt(workspace: Workspace): string {
  const sections = [
    `你是工作空间「${workspace.name}」的 AI 助手。以下是该工作空间的完整信息，请结合这些信息回答用户的问题。`,
    projectSection(workspace),
    urlsSection(workspace.urls),
    filesSection(workspace.files),
    toolsSection(workspace),
    aiContextSection(workspace.aiContext),
    "如果用户的问题与此工作空间无关，你也可以作为通用 AI 助手回答。请给出简洁、可执行的建议。",
  ].filter(Boolean);

  return sections.join("\n\n");
}
