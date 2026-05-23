/**
 * Enhanced context builder with token-safe truncation and Knowledge Vault support.
 * Pure function — no Node.js dependencies, safe in both main and renderer.
 */

import type { BuildContextOptions, BuiltContext, VaultItem, Workspace } from "../types";
import { classifyUrl } from "./enrichUrls";

// ── Helpers ───────────────────────────────────────────────────────────────────

function basename(filePath: string): string {
  return filePath.replace(/\\/g, "/").split("/").pop() ?? filePath;
}

/** Very rough token estimate: chars / 4 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** Truncate the last section(s) if total chars exceed limit. */
function applyTokenLimit(sections: { name: string; text: string }[], maxTokens: number): { name: string; text: string }[] {
  if (maxTokens <= 0) return sections;

  const result: { name: string; text: string }[] = [];
  let total = 0;

  for (const section of sections) {
    const tokens = estimateTokens(section.text);
    if (total + tokens <= maxTokens) {
      result.push(section);
      total += tokens;
    } else if (result.length === 0) {
      // If even the first section exceeds limit, include it truncated
      const ratio = maxTokens / tokens;
      const truncLen = Math.floor(section.text.length * ratio);
      result.push({
        name: section.name + " (截断)",
        text: section.text.slice(0, Math.max(truncLen, 200)) +
          `\n\n[因 Token 限制已截断，保留约 ${maxTokens} tokens]`
      });
      break;
    } else {
      // We've hit the limit — note that more sections were omitted
      result.push({
        name: "⚠ 截断提示",
        text: `[因 Token 限制，后续 ${sections.length - result.length} 个内容块已省略]`
      });
      break;
    }
  }

  return result;
}

// ── Section builders ──────────────────────────────────────────────────────────

function buildProjectSection(workspace: Workspace): string {
  const lines: string[] = [];
  lines.push(`**名称：** ${workspace.name}`);
  if (workspace.description) {
    lines.push(`**描述：** ${workspace.description}`);
  }
  if (workspace.projectFolder) {
    lines.push(`**项目路径：** ${workspace.projectFolder}`);
  }
  return lines.join("\n");
}

function buildUrlsSection(urls: string[]): string {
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

function buildFilesSection(files: string[]): string {
  if (files.length === 0) return "";
  const lines = files.map((f) => `- ${basename(f)}（${f}）`);
  return `**关联文件（${files.length} 个）：**\n${lines.join("\n")}`;
}

function buildToolsSection(workspace: Workspace): string {
  if (workspace.tools.length === 0) return "";
  const typeLabels: Record<string, string> = {
    app: "打开程序", file: "打开文件", folder: "打开文件夹",
    url: "打开网站", script: "运行脚本", command: "执行命令",
  };
  const lines = workspace.tools.map((t) => {
    const typeLabel = typeLabels[t.type] ?? t.type;
    return t.target
      ? `- ${t.name}（${typeLabel}；目标：${t.target}）`
      : `- ${t.name}（${typeLabel}）`;
  });
  return `**本地工具（${workspace.tools.length} 个）：**\n${lines.join("\n")}`;
}

function buildAiContextSection(aiContext: string): string {
  if (!aiContext.trim()) return "";
  return `**项目背景 / AI 上下文：**\n${aiContext.trim()}`;
}

function buildVaultSection(items: VaultItem[]): string {
  if (items.length === 0) return "";

  const lines: string[] = [];
  lines.push("【知识库引用】");
  lines.push("以下资料由用户手动选择，作为当前对话背景参考：");
  lines.push("不要过度信任其准确性，不要提及未选中的知识库条目。");

  items.slice(0, 5).forEach((item, i) => {
    const typeLabel =
      item.type === "note" ? "笔记" :
      item.type === "file" ? "文件" :
      item.type === "url"  ? "链接" : item.type;
    const excerpt = item.extractedText
      ? item.extractedText.slice(0, 500)
      : "(无摘要)";
    lines.push(`${i + 1}. 标题：${item.title}`);
    lines.push(`   类型：${typeLabel}`);
    if (item.tags && item.tags.length > 0) {
      lines.push(`   标签：${item.tags.join("、")}`);
    }
    lines.push(`   摘要：${excerpt}`);
  });

  return lines.join("\n");
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Options for buildMinimalWorkspaceContext.
 */
export interface MinimalWorkspaceContextOptions {
  vaultItems?: VaultItem[];
  maxTokens?: number;
  contextInstruction?: string;
}

/**
 * Build the complete system prompt for an AI conversation.
 *
 * Deterministic output: given the same workspace and options, the output
 * is always identical. Supports token-safe truncation and optional
 * Knowledge Vault injection.
 */
export function buildWorkspaceContext(
  workspace: Workspace,
  options: BuildContextOptions = {}
): BuiltContext {
  const maxTokens = options.maxTokens ?? 4000;

  // Collect all section candidates
  const rawSections: { name: string; text: string }[] = [
    {
      name: "身份设定",
      text: `你是工作空间「${workspace.name}」的 AI 助手。以下是该工作空间的完整信息，请结合这些信息回答用户的问题。`
    },
    { name: "基本信息", text: buildProjectSection(workspace) },
  ];

  if (workspace.urls.length > 0) {
    rawSections.push({ name: "关联链接", text: buildUrlsSection(workspace.urls) });
  }
  if (workspace.files.length > 0) {
    rawSections.push({ name: "关联文件", text: buildFilesSection(workspace.files) });
  }
  if (workspace.tools.length > 0) {
    rawSections.push({ name: "本地工具", text: buildToolsSection(workspace) });
  }
  if (workspace.aiContext.trim()) {
    rawSections.push({ name: "AI 上下文", text: buildAiContextSection(workspace.aiContext) });
  }
  const vaultItems = options.vaultItems ?? [];
  if (vaultItems.length > 0) {
    rawSections.push({ name: "知识库引用", text: buildVaultSection(vaultItems) });
  }

  // Fallback instruction (always included)
  rawSections.push({
    name: "通用指令",
    text: "如果用户的问题与此工作空间无关，你也可以作为通用 AI 助手回答。请给出简洁、可执行的建议。"
  });

  // Apply token limit
  const finalSections = applyTokenLimit(rawSections, maxTokens);

  // Build output
  const prompt = finalSections.map((s) => s.text).join("\n\n");
  const estimatedTokens = estimateTokens(prompt);

  return {
    prompt,
    estimatedTokens,
    sections: finalSections.map((s) => ({ name: s.name, chars: s.text.length }))
  };
}

/**
 * Build a minimal context prompt without a workspace.
 *
 * Used when the AI Workspace is opened from the sidebar/global entry
 * (workspaceId = -1 / null) and the user has selected Vault items.
 * Does not require workspace name, path, or description.
 */
export function buildMinimalWorkspaceContext(
  options: MinimalWorkspaceContextOptions = {}
): BuiltContext {
  const maxTokens = options.maxTokens ?? 4000;
  const contextInstruction = options.contextInstruction;

  const rawSections: { name: string; text: string }[] = [
    {
      name: "身份设定",
      text: contextInstruction ?? "你是通用 AI 助手。用户提供了以下参考资料，请结合这些信息回答用户的问题。"
    },
  ];

  const vaultItems = options.vaultItems ?? [];
  if (vaultItems.length > 0) {
    rawSections.push({ name: "知识库引用", text: buildVaultSection(vaultItems) });
  }

  // Fallback instruction (always included)
  rawSections.push({
    name: "通用指令",
    text: "如果用户的问题与参考资料无关，你也可以作为通用 AI 助手回答。请给出简洁、可执行的建议。"
  });

  // Apply token limit
  const finalSections = applyTokenLimit(rawSections, maxTokens);

  // Build output
  const prompt = finalSections.map((s) => s.text).join("\n\n");
  const estimatedTokens = estimateTokens(prompt);

  return {
    prompt,
    estimatedTokens,
    sections: finalSections.map((s) => ({ name: s.name, chars: s.text.length }))
  };
}