/**
 * AI Conversation IPC Handlers
 *
 * Phase 2-D-1: Conversation Persistence
 * Registers ipcMain handlers for:
 * - conversation:create / list / get / updateTitle / delete / getLastActive / touch
 * - conversation:addMessage / listMessages / deleteMessages
 *
 * Uses AIConversationRepository for SQLite persistence.
 */

import { ipcMain, dialog } from "electron";
import path from "node:path";
import { app } from "electron";
import { AIConversationRepository } from "../../database/aiConversationRepository";
import { ConversationExporter } from "../services/conversationExporter";
import type { ExportFormat } from "../../shared/ai/conversationFormatter";

// ── Singleton ─────────────────────────────────────────────────────────────────

let repository: AIConversationRepository | null = null;
let exporter: ConversationExporter | null = null;

async function getRepository(): Promise<AIConversationRepository> {
  if (!repository) {
    const dbDir = app?.getPath?.("userData") ?? path.join(process.cwd(), ".data");
    const dbPath = path.join(dbDir, "ai-conversations.db");
    repository = await AIConversationRepository.open(dbPath);
  }
  return repository;
}

async function getExporter(): Promise<ConversationExporter> {
  if (!exporter) {
    const repo = await getRepository();
    exporter = new ConversationExporter(repo);
  }
  return exporter;
}

// ── Register handlers ─────────────────────────────────────────────────────────

export function registerAiConversationHandlers(): void {
  // ── Conversation CRUD ───────────────────────────────────────────────────────

  ipcMain.handle(
    "conversation:list",
    async (_event, workspaceId: number | null): Promise<ReturnType<AIConversationRepository["listConversations"]>> => {
      const repo = await getRepository();
      return repo.listConversations(workspaceId);
    }
  );

  ipcMain.handle(
    "conversation:get",
    async (_event, id: string): Promise<ReturnType<AIConversationRepository["getConversation"]>> => {
      const repo = await getRepository();
      return repo.getConversation(id);
    }
  );

  ipcMain.handle(
    "conversation:create",
    async (
      _event,
      workspaceId: number | null,
      title?: string,
      model?: string
    ): Promise<ReturnType<AIConversationRepository["createConversation"]>> => {
      const repo = await getRepository();
      return repo.createConversation(workspaceId, title, model);
    }
  );

  ipcMain.handle(
    "conversation:updateTitle",
    async (
      _event,
      id: string,
      title: string
    ): Promise<ReturnType<AIConversationRepository["updateConversationTitle"]>> => {
      const repo = await getRepository();
      return repo.updateConversationTitle(id, title);
    }
  );

  ipcMain.handle(
    "conversation:updateModel",
    async (
      _event,
      id: string,
      model: string
    ): Promise<ReturnType<AIConversationRepository["updateConversationModel"]>> => {
      const repo = await getRepository();
      return repo.updateConversationModel(id, model);
    }
  );

  ipcMain.handle(
    "conversation:pin",
    async (_event, id: string): Promise<ReturnType<AIConversationRepository["pinConversation"]>> => {
      const repo = await getRepository();
      return repo.pinConversation(id);
    }
  );

  ipcMain.handle(
    "conversation:unpin",
    async (_event, id: string): Promise<ReturnType<AIConversationRepository["unpinConversation"]>> => {
      const repo = await getRepository();
      return repo.unpinConversation(id);
    }
  );

  ipcMain.handle(
    "conversation:delete",
    async (_event, id: string): Promise<void> => {
      const repo = await getRepository();
      return repo.deleteConversation(id);
    }
  );

  // ── Message CRUD ────────────────────────────────────────────────────────────

  ipcMain.handle(
    "conversation:listMessages",
    async (
      _event,
      conversationId: string
    ): Promise<ReturnType<AIConversationRepository["listMessages"]>> => {
      const repo = await getRepository();
      return repo.listMessages(conversationId);
    }
  );

  ipcMain.handle(
    "conversation:addMessage",
    async (
      _event,
      conversationId: string,
      role: "user" | "assistant" | "system",
      content: string,
      usage?: {
        promptTokens?: number | null;
        completionTokens?: number | null;
        totalTokens?: number | null;
        estimatedCostUsd?: number | null;
      }
    ): Promise<ReturnType<AIConversationRepository["addMessage"]>> => {
      const repo = await getRepository();
      return repo.addMessage(conversationId, role, content, usage);
    }
  );

  ipcMain.handle(
    "conversation:deleteMessage",
    async (_event, messageId: string): Promise<void> => {
      const repo = await getRepository();
      return repo.deleteMessage(messageId);
    }
  );

  ipcMain.handle(
    "conversation:deleteMessages",
    async (_event, conversationId: string): Promise<void> => {
      const repo = await getRepository();
      return repo.deleteMessages(conversationId);
    }
  );

  // ── Search (Phase AI-Chat-Enhanced Sprint 2) ─────────────────────────────────

  ipcMain.handle(
    "conversation:search",
    async (
      _event,
      workspaceId: number | null,
      query: string
    ): Promise<ReturnType<AIConversationRepository["searchConversationSummaries"]>> => {
      const repo = await getRepository();
      return repo.searchConversationSummaries(workspaceId, query);
    }
  );

  // ── Last active ─────────────────────────────────────────────────────────────

  ipcMain.handle(
    "conversation:getLastActive",
    async (
      _event,
      workspaceId: number | null
    ): Promise<ReturnType<AIConversationRepository["getLastActiveConversation"]>> => {
      const repo = await getRepository();
      return repo.getLastActiveConversation(workspaceId);
    }
  );

  ipcMain.handle(
    "conversation:touch",
    async (_event, id: string): Promise<void> => {
      const repo = await getRepository();
      return repo.touchConversation(id);
    }
  );

  // ── Usage (Phase 2-D-2) ────────────────────────────────────────────────────

  ipcMain.handle(
    "conversation:getUsageSummary",
    async (
      _event,
      conversationId: string
    ): Promise<ReturnType<AIConversationRepository["getConversationUsage"]>> => {
      const repo = await getRepository();
      return repo.getConversationUsage(conversationId);
    }
  );

  // ── Bookmark / Pin (Phase AI-Chat-Enhanced Sprint 3) ─────────────────────

  ipcMain.handle("conversation:bookmarkMessage", async (_event, messageId: string) => {
    const repo = await getRepository();
    repo.bookmarkMessage(messageId);
  });

  ipcMain.handle("conversation:unbookmarkMessage", async (_event, messageId: string) => {
    const repo = await getRepository();
    repo.unbookmarkMessage(messageId);
  });

  ipcMain.handle("conversation:pinMessage", async (_event, messageId: string) => {
    const repo = await getRepository();
    repo.pinMessage(messageId);
  });

  ipcMain.handle("conversation:unpinMessage", async (_event, messageId: string) => {
    const repo = await getRepository();
    repo.unpinMessage(messageId);
  });

  ipcMain.handle("conversation:getBookmarkedMessages", async (_event, conversationId: string) => {
    const repo = await getRepository();
    return repo.getBookmarkedMessages(conversationId);
  });

  ipcMain.handle("conversation:getPinnedMessages", async (_event, conversationId: string) => {
    const repo = await getRepository();
    return repo.getPinnedMessages(conversationId);
  });

  // ── Export (Phase 2-D-4) ──────────────────────────────────────────────────

  ipcMain.handle(
    "conversation:export",
    async (
      _event,
      conversationId: string,
      format: ExportFormat
    ): Promise<{ success: boolean; filePath?: string; error?: string }> => {
      try {
        // ── File extension map ──
        const extensionMap: Record<ExportFormat, string> = {
          md: "Markdown 文件 (*.md);;*.md",
          txt: "文本文件 (*.txt);;*.txt",
          json: "JSON 文件 (*.json);;*.json",
        };

        const filterNameMap: Record<ExportFormat, string> = {
          md: "导出对话为 Markdown",
          txt: "导出对话为 纯文本",
          json: "导出对话为 JSON",
        };

        // ── Show save dialog ──
        const result = await dialog.showSaveDialog({
          title: filterNameMap[format] ?? "导出对话",
          filters: [
            {
              name: filterNameMap[format] ?? "导出文件",
              extensions: [format],
            },
          ],
          defaultPath: `conversation-${conversationId.slice(0, 8)}.${format}`,
        });

        if (result.canceled || !result.filePath) {
          return { success: false, error: "用户取消了导出" };
        }

        // ── Perform export ──
        const exp = await getExporter();
        return exp.exportConversation(conversationId, format, result.filePath);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "导出对话时发生未知错误";
        return { success: false, error: message };
      }
    }
  );
}