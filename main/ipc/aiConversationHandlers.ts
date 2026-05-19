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

import { ipcMain } from "electron";
import path from "node:path";
import { app } from "electron";
import { AIConversationRepository } from "../../database/aiConversationRepository";

// ── Singleton ─────────────────────────────────────────────────────────────────

let repository: AIConversationRepository | null = null;

async function getRepository(): Promise<AIConversationRepository> {
  if (!repository) {
    const dbDir = app?.getPath?.("userData") ?? path.join(process.cwd(), ".data");
    const dbPath = path.join(dbDir, "ai-conversations.db");
    repository = await AIConversationRepository.open(dbPath);
  }
  return repository;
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
    "conversation:deleteMessages",
    async (_event, conversationId: string): Promise<void> => {
      const repo = await getRepository();
      return repo.deleteMessages(conversationId);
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
}
