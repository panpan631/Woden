/**
 * AI Conversation Repository — persists AI conversations and messages
 * using SQLite. Each conversation belongs to a workspace (or global if workspaceId is null).
 *
 * Phase 2-D-1: Conversation Persistence
 * Phase 2-D-2: Token and Cost Tracking (usage columns, aggregate queries)
 */

import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import type { Database, SqlValue } from "sql.js";
import type {
  AIConversation,
  AIConversationMessage,
  ConversationSearchResult,
  ConversationUsageSummary,
} from "../shared/types";

// ── Extracted modules ─────────────────────────────────────────────────────────

import { getSqlRuntime } from "./aiConversationRepositoryRuntime";
import type { ConversationRow, MessageRow } from "./aiConversationRepositoryTypes";
import {
  rowToConversation,
  rowToMessage,
  normalizeWorkspaceId,
} from "./aiConversationRepositoryMappers";
import { queryRows, persistDb } from "./aiConversationRepositoryInternals";
import { initializeSchema, runSafeMigrations } from "./aiConversationRepositorySchema";
import {
  recalculateConversationUsage as recalcUsage,
  getConversationUsage as getUsage,
} from "./aiConversationRepositoryUsage";
import { runMigrations } from "./migrationRunner";
import { getLastActiveConversation as getLastActive } from "./aiConversationRepositoryLastActive";
import { upsertFromBackup as upsertBackup } from "./aiConversationRepositoryBackup";
import {
  addAttachment as addAttachmentFn,
  listAttachments as listAttachmentsFn,
  deleteAttachment as deleteAttachmentFn,
  deleteAttachmentsForMessage as deleteAttachmentsForMsgFn,
  deleteAttachmentsForConversation as deleteAttachmentsForConvFn,
} from "./aiConversationRepositoryAttachments";
import { searchConversationSummaries as searchHelper } from "./aiConversationRepositorySearch";
import {
  bookmarkMessage as bookmarkMsg,
  unbookmarkMessage as unbookmarkMsg,
  pinMessage as pinMsg,
  unpinMessage as unpinMsg,
  getBookmarkedMessages as getBookmarkedMsgs,
  getPinnedMessages as getPinnedMsgs,
} from "./aiConversationRepositoryMessageFlags";
import type { FileAttachmentRow, FileAttachmentInput } from "./aiConversationRepositoryAttachments";

// ── Repository ────────────────────────────────────────────────────────────────

export class AIConversationRepository {
  private db!: Database;
  private dbPath?: string;
  private initialized = false;

  private constructor() {}

  /**
   * Open (or create) the conversation database.
   * @param dbPath  Path to the SQLite file. If omitted, runs in-memory only.
   * @param wasmPath  Override for sql.js WASM file location.
   */
  static async open(
    dbPath?: string,
    wasmPath?: string
  ): Promise<AIConversationRepository> {
    const SQL = await getSqlRuntime(wasmPath);
    let db: Database;

    if (dbPath && existsSync(dbPath)) {
      db = new SQL.Database(await readFile(dbPath));
    } else {
      db = new SQL.Database();
    }

    const repo = new AIConversationRepository();
    repo.db = db;
    repo.dbPath = dbPath;
    repo.initialize();
    repo.runMigrations();
    runMigrations(db);
    await repo.persist();
    repo.initialized = true;
    return repo;
  }

  // ── Schema ──────────────────────────────────────────────────────────────────

  private initialize(): void {
    initializeSchema(this.db);
  }

  private runMigrations(): void {
    runSafeMigrations(this.db, this.query.bind(this));
  }

  // ── Conversation CRUD ───────────────────────────────────────────────────────

  /**
   * List all conversations for a specific workspace (or global if null).
   */
  async listConversations(
    workspaceId: number | null
  ): Promise<AIConversation[]> {
    const normalizedWsId = normalizeWorkspaceId(workspaceId);
    let rows: ConversationRow[];
    if (normalizedWsId === null) {
      rows = this.query<ConversationRow>(
        `SELECT * FROM ai_conversations
         WHERE workspaceId IS NULL
         ORDER BY isPinned DESC, lastOpenedAt DESC`,
        []
      );
    } else {
      rows = this.query<ConversationRow>(
        `SELECT * FROM ai_conversations
         WHERE workspaceId = ?
         ORDER BY isPinned DESC, lastOpenedAt DESC`,
        [normalizedWsId]
      );
    }
    return rows.map(rowToConversation);
  }

  /**
   * List ALL conversations across all workspaces, including global ones.
   */
  async listAllConversations(): Promise<AIConversation[]> {
    const rows = this.query<ConversationRow>(
      `SELECT * FROM ai_conversations
       ORDER BY isPinned DESC, lastOpenedAt DESC`,
      []
    );
    return rows.map(rowToConversation);
  }

  /**
   * Get a single conversation by ID.
   */
  async getConversation(id: string): Promise<AIConversation | null> {
    const rows = this.query<ConversationRow>(
      "SELECT * FROM ai_conversations WHERE id = ?",
      [id]
    );
    return rows.length > 0 ? rowToConversation(rows[0]) : null;
  }

  /**
   * Create a new conversation.
   */
  async createConversation(
    workspaceId: number | null,
    title?: string,
    model?: string
  ): Promise<AIConversation> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const normalizedWsId = normalizeWorkspaceId(workspaceId);

    this.db.run(
      `INSERT INTO ai_conversations
        (id, workspaceId, title, model, createdAt, updatedAt, lastOpenedAt,
         isPinned, totalPromptTokens, totalCompletionTokens, totalTokens, totalCostUsd)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0)`,
      [
        id,
        normalizedWsId,
        title ?? "新对话",
        model ?? "deepseek-chat",
        now,
        now,
        now,
      ]
    );

    await this.persist();
    const created = await this.getConversation(id);
    if (!created) throw new Error("Conversation was not created");
    return created;
  }

  /**
   * Update a conversation's title.
   */
  async updateConversationTitle(
    id: string,
    title: string
  ): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);

    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET title = ?, updatedAt = ? WHERE id = ?",
      [title, now, id]
    );
    await this.persist();

    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after update`);
    return updated;
  }

  /**
   * Update a conversation's model.
   */
  async updateConversationModel(
    id: string,
    model: string
  ): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);

    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET model = ?, updatedAt = ? WHERE id = ?",
      [model, now, id]
    );
    await this.persist();

    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after update`);
    return updated;
  }

  async pinConversation(id: string): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);
    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET isPinned = 1, updatedAt = ? WHERE id = ?",
      [now, id]
    );
    await this.persist();
    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after pin`);
    return updated;
  }

  async unpinConversation(id: string): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);
    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET isPinned = 0, updatedAt = ? WHERE id = ?",
      [now, id]
    );
    await this.persist();
    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after unpin`);
    return updated;
  }

  /**
   * Delete a conversation and all its messages.
   */
  async deleteConversation(id: string): Promise<void> {
    this.db.run("DELETE FROM ai_conversation_messages WHERE conversationId = ?", [id]);
    this.db.run("DELETE FROM ai_conversations WHERE id = ?", [id]);
    await this.persist();
  }

  // ── Message CRUD ────────────────────────────────────────────────────────────

  /**
   * List all messages in a conversation, ordered by creation time.
   */
  async listMessages(conversationId: string): Promise<AIConversationMessage[]> {
    const rows = this.query<MessageRow>(
      "SELECT * FROM ai_conversation_messages WHERE conversationId = ? ORDER BY createdAt ASC",
      [conversationId]
    );
    return rows.map(rowToMessage);
  }

  /**
   * Add a message to a conversation.
   */
  async addMessage(
    conversationId: string,
    role: "user" | "assistant" | "system",
    content: string,
    usage?: {
      promptTokens?: number | null;
      completionTokens?: number | null;
      totalTokens?: number | null;
      estimatedCostUsd?: number | null;
    }
  ): Promise<AIConversationMessage> {
    const conv = await this.getConversation(conversationId);
    if (!conv) throw new Error(`Conversation ${conversationId} not found`);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    this.db.run(
      `INSERT INTO ai_conversation_messages
        (id, conversationId, role, content, createdAt,
         promptTokens, completionTokens, totalTokens, estimatedCostUsd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        conversationId,
        role,
        content,
        now,
        usage?.promptTokens ?? null,
        usage?.completionTokens ?? null,
        usage?.totalTokens ?? null,
        usage?.estimatedCostUsd ?? null,
      ]
    );

    // Bump conversation timestamps
    this.db.run(
      "UPDATE ai_conversations SET updatedAt = ?, lastOpenedAt = ? WHERE id = ?",
      [now, now, conversationId]
    );

    // Recalculate aggregate usage
    await this.recalculateConversationUsage(conversationId);

    await this.persist();

    return {
      id,
      conversationId,
      role,
      content,
      createdAt: now,
      promptTokens: usage?.promptTokens ?? null,
      completionTokens: usage?.completionTokens ?? null,
      totalTokens: usage?.totalTokens ?? null,
      estimatedCostUsd: usage?.estimatedCostUsd ?? null,
    };
  }

  /**
   * Delete all messages in a conversation.
   */
  async deleteMessages(conversationId: string): Promise<void> {
    this.db.run(
      "DELETE FROM ai_conversation_messages WHERE conversationId = ?",
      [conversationId]
    );

    // Reset aggregate usage to zero
    this.db.run(
      `UPDATE ai_conversations SET
        totalPromptTokens = 0,
        totalCompletionTokens = 0,
        totalTokens = 0,
        totalCostUsd = 0
       WHERE id = ?`,
      [conversationId]
    );

    await this.persist();
  }

  async deleteMessage(messageId: string): Promise<void> {
    const rows = this.query<{ conversationId: string }>(
      "SELECT conversationId FROM ai_conversation_messages WHERE id = ?",
      [messageId],
    );
    if (rows.length === 0) return;
    const conversationId = rows[0].conversationId;
    this.db.run("DELETE FROM ai_conversation_messages WHERE id = ?", [messageId]);
    await this.recalculateConversationUsage(conversationId);
    await this.persist();
  }

  // ── Usage aggregation (Phase 2-D-2) ─────────────────────────────────────────

  /**
   * Recalculate aggregate usage for a conversation from its messages.
   */
  async recalculateConversationUsage(conversationId: string): Promise<void> {
    recalcUsage(this.db, conversationId);
  }

  /**
   * Get aggregate usage summary for a conversation.
   */
  async getConversationUsage(
    conversationId: string
  ): Promise<ConversationUsageSummary> {
    return getUsage(this.db, this.query.bind(this), conversationId);
  }

  // ── Last active ─────────────────────────────────────────────────────────────

  /**
   * Get the most recently opened conversation for a workspace.
   */
  async getLastActiveConversation(
    workspaceId: number | null
  ): Promise<AIConversation | null> {
    return getLastActive(this.db, this.query.bind(this), workspaceId);
  }

  /**
   * Update the lastOpenedAt timestamp (touch) for a conversation.
   */
  async touchConversation(id: string): Promise<void> {
    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET lastOpenedAt = ?, updatedAt = ? WHERE id = ?",
      [now, now, id]
    );
    await this.persist();
  }

  // ── Backup Restore (Phase 2-D-6) ────────────────────────────────────────────

  /**
   * Upsert a full conversation with all its messages from a backup.
   */
  async upsertFromBackup(conv: {
    conversation: { id: string; workspaceId: number | null; title: string; model: string; createdAt: string; updatedAt: string; lastOpenedAt: string; isPinned?: boolean | number | null; totalPromptTokens: number | null; totalCompletionTokens: number | null; totalTokens: number | null; totalCostUsd: number | null };
    messages: { id: string; conversationId: string; role: string; content: string; createdAt: string; promptTokens: number | null; completionTokens: number | null; totalTokens: number | null; estimatedCostUsd: number | null }[];
  }): Promise<void> {
    await upsertBackup(this.db, () => this.persist(), conv);
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  /**
   * Persist changes to disk, then close the database.
   */
  async close(): Promise<void> {
    await this.persist();
    this.db.close();
  }

  // ── Message Bookmarks & Pins (Phase AI-Chat-Enhanced Sprint 3) ─────────────

  bookmarkMessage(messageId: string): void {
    bookmarkMsg(this.db, () => this.persist(), messageId);
  }

  unbookmarkMessage(messageId: string): void {
    unbookmarkMsg(this.db, () => this.persist(), messageId);
  }

  pinMessage(messageId: string): void {
    pinMsg(this.db, () => this.persist(), messageId);
  }

  unpinMessage(messageId: string): void {
    unpinMsg(this.db, () => this.persist(), messageId);
  }

  getBookmarkedMessages(conversationId: string): AIConversationMessage[] {
    return getBookmarkedMsgs(this.db, conversationId);
  }

  getPinnedMessages(conversationId: string): AIConversationMessage[] {
    return getPinnedMsgs(this.db, conversationId);
  }

  // ── Search (Phase AI-Chat-Enhanced Sprint 2) ────────────────────────────────

  /**
   * Search conversations by title and message content.
   * Delegates to the feature-local search helper module.
   */
  searchConversationSummaries(
    workspaceId: number | null,
    query: string
  ): ConversationSearchResult[] {
    return searchHelper(this.db, workspaceId, query);
  }

  // ── Attachments (Phase AI-Chat-Enhanced Sprint 1) ───────────────────────────

  addAttachment(attachment: FileAttachmentInput): FileAttachmentRow {
    return addAttachmentFn(this.db, attachment);
  }

  listAttachments(conversationId: string, messageId?: string | null): FileAttachmentRow[] {
    return listAttachmentsFn(this.db, this.query.bind(this), conversationId, messageId ?? null);
  }

  deleteAttachment(id: string): void {
    deleteAttachmentFn(this.db, id);
  }

  deleteAttachmentsForMessage(messageId: string): void {
    deleteAttachmentsForMsgFn(this.db, messageId);
  }

  deleteAttachmentsForConversation(conversationId: string): void {
    deleteAttachmentsForConvFn(this.db, conversationId);
  }

  // ── Internal ────────────────────────────────────────────────────────────────

  private query<T extends object>(
    sql: string,
    params: SqlValue[] = []
  ): T[] {
    return queryRows<T>(this.db, sql, params);
  }

  private async persist(): Promise<void> {
    await persistDb(this.db, this.dbPath);
  }
}