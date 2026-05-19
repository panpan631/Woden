/**
 * Conversation Formatter — Pure Functions
 *
 * Phase 2-D-4: Conversation Export
 *
 * Formats conversation data into Markdown, Plain Text, and JSON.
 * Pure functions only — no Node.js/Electron imports.
 */

import type { AIConversation, AIConversationMessage } from "../types";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ExportFormat = "md" | "txt" | "json";

// ── Format helpers ────────────────────────────────────────────────────────────

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRole(role: "user" | "assistant" | "system"): string {
  switch (role) {
    case "user":
      return "用户";
    case "assistant":
      return "助手";
    case "system":
      return "系统";
  }
}

function formatUsageLine(msg: AIConversationMessage): string {
  const parts: string[] = [];
  if (msg.totalTokens != null) {
    parts.push(`${msg.totalTokens} tokens`);
  }
  if (msg.estimatedCostUsd != null) {
    parts.push(`$${msg.estimatedCostUsd.toFixed(6)}`);
  }
  if (parts.length === 0) return "";
  return ` (${parts.join(" · ")})`;
}

// ── Markdown ──────────────────────────────────────────────────────────────────

export function formatAsMarkdown(
  conversation: AIConversation,
  messages: AIConversationMessage[]
): string {
  const lines: string[] = [];
  const exportTime = new Date().toISOString();

  // Title
  lines.push(`# ${conversation.title}`);
  lines.push("");

  // Metadata
  lines.push(`**模型**: ${conversation.model}`);
  lines.push(`**导出时间**: ${formatTimestamp(exportTime)}`);
  lines.push("");

  // Separator
  lines.push("---");
  lines.push("");

  if (messages.length === 0) {
    lines.push("*（对话为空）*");
    lines.push("");
    return lines.join("\n");
  }

  // Messages
  for (const msg of messages) {
    const role = formatRole(msg.role);
    const time = formatTimestamp(msg.createdAt);
    const usage = formatUsageLine(msg);

    lines.push(`### ${role} — ${time}${usage}`);
    lines.push("");
    lines.push(msg.content);
    lines.push("");
  }

  return lines.join("\n");
}

// ── Plain Text ────────────────────────────────────────────────────────────────

export function formatAsPlainText(
  conversation: AIConversation,
  messages: AIConversationMessage[]
): string {
  const lines: string[] = [];
  const exportTime = new Date().toISOString();

  // Title
  lines.push(`对话：${conversation.title}`);
  lines.push("");

  // Metadata
  lines.push(`模型：${conversation.model}`);
  lines.push(`导出时间：${formatTimestamp(exportTime)}`);
  lines.push("");

  // Separator
  lines.push("=".repeat(40));
  lines.push("");

  if (messages.length === 0) {
    lines.push("（对话为空）");
    lines.push("");
    return lines.join("\n");
  }

  // Messages
  for (const msg of messages) {
    const role = formatRole(msg.role);
    const time = formatTimestamp(msg.createdAt);
    const usage = formatUsageLine(msg);

    lines.push(`【${role}】${time}${usage}`);
    lines.push("");
    lines.push(msg.content);
    lines.push("");
    lines.push("".repeat(30));
    lines.push("");
  }

  return lines.join("\n");
}

// ── JSON ──────────────────────────────────────────────────────────────────────

export function formatAsJson(
  conversation: AIConversation,
  messages: AIConversationMessage[]
): string {
  const exportTime = new Date().toISOString();

  const data = {
    title: conversation.title,
    model: conversation.model,
    exportedAt: exportTime,
    messages: messages.map((msg) => ({
      role: msg.role,
      content: msg.content,
      createdAt: msg.createdAt,
      promptTokens: msg.promptTokens ?? null,
      completionTokens: msg.completionTokens ?? null,
      totalTokens: msg.totalTokens ?? null,
      estimatedCostUsd: msg.estimatedCostUsd ?? null,
    })),
  };

  return JSON.stringify(data, null, 2);
}
